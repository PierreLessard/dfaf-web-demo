"""Finish a raw Cycles atlas for the web: satin knob finish and round cell shadows.

blender -b -P scripts/finish_atlas.py -- raw-render.webp assets/hardware.webp

render_hardware.py calls finish() itself, so this is only needed to re-finish an
existing raw render. Browsers draw the result as-is; no pixel work happens at load.
Each atlas is written twice: WebP for every browser and a smaller AVIF (made with
avifenc from libavif) that browsers which support it load instead.
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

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


def seat_buttons(rgba, size, cells):
    """Keep tight occlusion at each rim and attenuate distant cast shadows.

    A feathered silhouette follows the actual cap, including triangular keys.
    Preserve full coverage on plastic and its antialiased outline.
    """
    for row, col in cells:
        alpha = rgba[row*size:(row+1)*size, col*size:(col+1)*size, 3]
        contact = (alpha >= 248).astype(float)
        # Separable blur with zero padding so neighbouring cells never bleed.
        radius = round(size * .085)
        kernel = np.hanning(2 * radius + 1)
        kernel /= kernel.sum()
        for axis in (0, 1):
            contact = np.apply_along_axis(np.convolve, axis, contact, kernel, 'same')
        retain = np.maximum(smoothstep(175, 248, alpha), smoothstep(.01, .48, contact))
        alpha *= .24 + .76 * retain


def finish(rgba):
    """rgba: uint8-range float array, top row first. Returns the finished copy."""
    rgba = rgba.astype(np.float64).copy()
    satin_knobs(rgba)
    fade_cell_shadows(rgba)
    seat_buttons(rgba, CELL, [(2, col) for col in (0, 1, 2, 5, 6, 7)])
    return clear_haze(np.clip(np.floor(rgba + .5), 0, 255))


def clear_haze(rgba, floor=6):
    """The shadow catcher leaves a faint ambient haze (alpha below 6/255) over
    most of each cell. It is invisible on any panel but costs about a quarter of
    the file, so drop it and blank the colour wherever nothing remains."""
    rgba[..., 3] = np.floor(np.clip((rgba[..., 3] - floor) * 255 / (255 - floor), 0, 255) + .5)
    rgba[rgba[..., 3] == 0, :3] = 0
    return rgba


def load(path):
    image = bpy.data.images.load(str(path))
    image.colorspace_settings.name = "Non-Color"
    w, h = image.size
    pixels = np.array(image.pixels[:]).reshape(h, w, 4)[::-1] * 255
    bpy.data.images.remove(image)
    return pixels


def write(rgba, path, file_format, quality=QUALITY):
    h, w = rgba.shape[:2]
    image = bpy.data.images.new("atlas", w, h, alpha=True)
    image.colorspace_settings.name = "Non-Color"
    image.alpha_mode = "STRAIGHT"
    image.pixels[:] = (rgba[::-1] / 255).ravel()
    scene = bpy.context.scene
    settings = scene.render.image_settings
    settings.file_format = file_format
    settings.color_mode = "RGBA"
    settings.color_management = "OVERRIDE"
    settings.view_settings.view_transform = "Standard"
    settings.quality = quality
    image.save_render(str(path), scene=scene)
    bpy.data.images.remove(image)


def save(rgba, path, quality=QUALITY, avif_quality=84):
    """Write path (WebP) and the same image as AVIF beside it. AV1's SSIM tuning
    keeps the fine satin grain that its default tuning smooths away."""
    write(rgba, path, "WEBP", quality)
    avifenc = shutil.which("avifenc")
    if not avifenc:
        print("avifenc not found: skipped", Path(path).with_suffix(".avif"))
        return
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "atlas.png"
        write(rgba, png, "PNG")
        subprocess.run([avifenc, "-q", str(avif_quality), "--qalpha", "88", "-y", "444",
                        "-s", "4", "-a", "tune=ssim", str(png),
                        str(Path(path).with_suffix(".avif"))], check=True, capture_output=True)


if __name__ == "__main__":
    source, output = sys.argv[sys.argv.index("--") + 1:]
    save(finish(load(source)), output)
