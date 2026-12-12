"""Finish a raw Cycles atlas for the web: satin knob finish and round cell shadows.

blender -b -P scripts/finish_atlas.py -- raw-render.webp assets/hardware.webp

render_hardware.py calls finish() itself, so this is only needed to re-finish an
existing raw render. Browsers draw the result as-is; no pixel work happens at load.
"""
import sys

import bpy
import numpy as np

CELL = 192
QUALITY = 95


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def cell_coords(height, width):
    """Per-pixel row, column and centered position inside its cell."""
    y, x = np.mgrid[0:height, 0:width]
    row, col = y // CELL, x // CELL
    cx = (x % CELL + .5) / CELL - .5
    cy = (y % CELL + .5) / CELL
    return row, col, cx, cy


def park_miller(count, seed=7):
    values = np.empty(count)
    for i in range(count):
        seed = seed * 16807 % 2147483647
        values[i] = seed
    return values / 2147483647 - .5


def satin_knobs(rgba):
    """The renders read as polished CG. Real knobs are bead-blasted phenolic with
    lathe-turned aluminium caps: compress the speculars, cut fine turning rings
    into the caps and add a little grain."""
    band = rgba[:CELL * 2]
    row, col, cx, cy = cell_coords(*band.shape[:2])
    r = np.hypot(cx, cy - .477)
    rgb = band[..., :3].astype(np.float64)
    lum = (rgb @ [.2126, .7152, .0722]) / 255
    mask = ~((row == 1) & (col > 3)) & (band[..., 3] >= 8)

    cap = np.where(row == 0, 1 - smoothstep(.232, .252, r), 0)
    turned = .6 + (lum - .6) * .58 + .018 * np.sin(r * CELL * 2.6) + .012 * np.sin(r * CELL * 7.3)
    knee = .14
    satin = np.where(lum < knee, lum, knee + (lum - knee) * .38)
    target = cap * np.minimum(turned, .8) + (1 - cap) * satin
    # Grain is drawn in raster order over the processed pixels, as it always was.
    grain = np.zeros(lum.shape)
    grain[mask] = park_miller(int(mask.sum()))
    target += grain * np.where(cap > 0, .028, .018)
    k = np.where(lum > .002, np.maximum(0, target) / np.maximum(lum, 1e-9), 1)
    mix = (cap * .35)[..., None]
    out = rgb * k[..., None] * (1 - mix) + (target * 255)[..., None] * mix
    band[..., :3] = np.where(mask[..., None], np.minimum(255, out), rgb)


def fade_cell_shadows(rgba):
    """Each cell's ground shadow is cropped square by its frame. Fade it radially
    so every part casts a round shadow; enlarged trim caps fade sooner."""
    row, col, cx, cy = cell_coords(*rgba.shape[:2])
    r = np.hypot(cx, cy - .5)
    trim = (row == 1) & (col < 4)
    inner = np.where(trim, .375, .44)
    outer = np.where(trim, .432, .5)
    t = np.clip((r - inner) / (outer - inner), 0, 1)
    rgba[..., 3] *= 1 - t * t * (3 - 2 * t)


def finish(rgba):
    """rgba: uint8-range float array, top row first. Returns the finished copy."""
    rgba = rgba.astype(np.float64).copy()
    satin_knobs(rgba)
    fade_cell_shadows(rgba)
    return np.clip(np.floor(rgba + .5), 0, 255)


def load(path):
    image = bpy.data.images.load(str(path))
    image.colorspace_settings.name = "Non-Color"
    w, h = image.size
    pixels = np.array(image.pixels[:]).reshape(h, w, 4)[::-1] * 255
    bpy.data.images.remove(image)
    return pixels


def save(rgba, path, quality=QUALITY):
    h, w = rgba.shape[:2]
    image = bpy.data.images.new("atlas", w, h, alpha=True)
    image.colorspace_settings.name = "Non-Color"
    image.alpha_mode = "STRAIGHT"
    image.pixels[:] = (rgba[::-1] / 255).ravel()
    scene = bpy.context.scene
    settings = scene.render.image_settings
    settings.file_format = "WEBP"
    settings.color_mode = "RGBA"
    settings.color_management = "OVERRIDE"
    settings.view_settings.view_transform = "Standard"
    settings.quality = quality
    image.save_render(str(path), scene=scene)


if __name__ == "__main__":
    source, output = sys.argv[sys.argv.index("--") + 1:]
    save(finish(load(source)), output)
