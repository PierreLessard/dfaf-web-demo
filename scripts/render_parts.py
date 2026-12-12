"""Bake the collection parts atlas with Blender 4.3+ and Cycles.

blender -b -P scripts/render_parts.py -- studio_small_09_1k.hdr assets/parts.webp

Keys, lenses, the MIDI socket and collared jacks for Father-32, Undertone and
Wanderer, plus the console keys. The studio, camera and scale match
render_hardware.py exactly. Every part's panel footprint is centred in its cell;
the script prints the CSS scale that maps an element's box onto that footprint.
"""
import math
import sys
import tempfile
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import studio  # noqa: E402
from finish_atlas import load, save, seat_buttons  # noqa: E402
from studio import ANGLE, SPACING, cell, link, material, turn  # noqa: E402

env_path, output = map(lambda p: Path(p).resolve(), sys.argv[sys.argv.index("--") + 1:])
# 160 px cells cover the largest part (a console key) at 2x device pixels.
CELL_PX = 160
scene = studio.setup(env_path, 8, 4, CELL_PX)


# A long softbox grazes the rear bevel and reflects in the lens domes.
bpy.ops.object.light_add(type="AREA", location=(-3, 10, 8))
strip = bpy.context.object
strip.rotation_euler = (-strip.location).to_track_quat("-Z", "Y").to_euler()
strip.data.shape = "RECTANGLE"
strip.data.size = 22
strip.data.size_y = 1.6
strip.data.energy = 470
strip.data.color = (.88, .94, 1)


def principled(mat):
    return mat.node_tree.nodes.get("Principled BSDF")


def plastic(name, rgb, rough=.42, grain=.22, subsurface=0, coat=0):
    mat = studio.key_material(name, rgb, rough, grain)
    shader = principled(mat)
    if subsurface:
        shader.inputs["Subsurface Weight"].default_value = subsurface
        shader.inputs["Subsurface Radius"].default_value = (1, .7, .5)
        shader.inputs["Subsurface Scale"].default_value = .04
    shader.inputs["Coat Weight"].default_value = coat
    return mat


def lamp(name, rgb, glow, strength, falloff=.85, rim=.3, rough=.3, coat=0):
    """A diffuser lit from behind: brightest over the lamp, dimmer at the rim."""
    mat = plastic(name, rgb, rough=rough, grain=.12, subsurface=.5, coat=coat)
    tree = mat.node_tree
    shader = principled(mat)
    shader.inputs["Emission Color"].default_value = (*glow, 1)
    coords = tree.nodes.new("ShaderNodeTexCoord")
    flat = tree.nodes.new("ShaderNodeVectorMath")
    flat.operation = "MULTIPLY"
    flat.inputs[1].default_value = (1, 1, 0)
    length = tree.nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    ramp = tree.nodes.new("ShaderNodeMapRange")
    ramp.inputs["From Max"].default_value = falloff
    ramp.inputs["To Min"].default_value = strength
    ramp.inputs["To Max"].default_value = strength * rim
    tree.links.new(coords.outputs["Object"], flat.inputs[0])
    tree.links.new(flat.outputs["Vector"], length.inputs[0])
    tree.links.new(length.outputs["Value"], ramp.inputs["Value"])
    tree.links.new(ramp.outputs["Result"], shader.inputs["Emission Strength"])
    return mat


def dished(mat, ax, ay, cx=0, depth=.044):
    """A copy of a keycap material whose top reads as a shallow elliptical dish
    (semi-axes ax, ay around x = cx). The dish is shading only, so the moulded
    edges stay clean; the sides are masked out by their normals."""
    mat = mat.copy()
    tree = mat.node_tree
    shader = principled(mat)
    node = tree.nodes.new
    coords = node("ShaderNodeTexCoord")
    xyz = node("ShaderNodeSeparateXYZ")
    tree.links.new(coords.outputs["Object"], xyz.inputs[0])
    terms = []
    for axis, centre, semi in [("X", cx, ax), ("Y", 0, ay)]:
        offset = node("ShaderNodeMath")
        offset.operation = "SUBTRACT"
        offset.inputs[1].default_value = centre
        tree.links.new(xyz.outputs[axis], offset.inputs[0])
        scaled = node("ShaderNodeMath")
        scaled.operation = "DIVIDE"
        scaled.inputs[1].default_value = semi
        tree.links.new(offset.outputs[0], scaled.inputs[0])
        square = node("ShaderNodeMath")
        square.operation = "POWER"
        square.inputs[1].default_value = 2
        tree.links.new(scaled.outputs[0], square.inputs[0])
        terms.append(square)
    bowl = node("ShaderNodeMath")
    bowl.operation = "ADD"
    tree.links.new(terms[0].outputs[0], bowl.inputs[0])
    tree.links.new(terms[1].outputs[0], bowl.inputs[1])
    rim = node("ShaderNodeMath")
    rim.operation = "MINIMUM"
    rim.inputs[1].default_value = 1
    tree.links.new(bowl.outputs[0], rim.inputs[0])
    geometry = node("ShaderNodeNewGeometry")
    normal = node("ShaderNodeSeparateXYZ")
    tree.links.new(geometry.outputs["Normal"], normal.inputs[0])
    top = node("ShaderNodeMapRange")
    top.inputs["From Min"].default_value = .9
    top.inputs["From Max"].default_value = .97
    tree.links.new(normal.outputs["Z"], top.inputs["Value"])
    bump = node("ShaderNodeBump")
    bump.inputs["Distance"].default_value = depth
    # Ease into the flat land so the reflection rolls off without a crease.
    profile = node("ShaderNodeMapRange")
    profile.interpolation_type = "SMOOTHSTEP"
    tree.links.new(rim.outputs[0], profile.inputs["Value"])
    tree.links.new(profile.outputs[0], bump.inputs["Height"])
    tree.links.new(top.outputs["Result"], bump.inputs["Strength"])
    previous = shader.inputs["Normal"].links
    if previous:
        tree.links.new(previous[0].from_socket, bump.inputs["Normal"])
    tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return mat


black = material("Blackened steel", (.016, .017, .018), .78, .27)
steel = material("Nickel plated brass", (.75, .72, .66), .98, .19)
bright = material("Satin nickel", (.80, .78, .74), .98, .3)
graphite_matte = material("Graphite interior", (.005, .005, .005), rough=.66)
gap = material("Panel cut-out shadow", (.002, .002, .002), rough=.9)
nylon = plastic("Black nylon insert", (.012, .012, .012), rough=.5, grain=.18)
ivory = plastic("Ivory ABS keycap", (.48, .44, .36), rough=.4, subsurface=.18)
diffuser = plastic("Satin grey diffuser", (.34, .35, .34), rough=.5, grain=.18, subsurface=.35)
diffuser_lit = lamp("Lit diffuser", (.42, .10, .10), (1, .07, .06), 2.1, falloff=.87, rim=.23)
charcoal = plastic("Charcoal console keycap", (.034, .035, .033), rough=.46, grain=.26)
caps = {
    "black": plastic("Black cap", (.032, .032, .030), rough=.44, grain=.28),
    "cyan": plastic("Cyan cap", (.015, .30, .37), rough=.42, grain=.26, subsurface=.15),
    "coral": plastic("Coral cap", (.74, .12, .065), rough=.42, grain=.26, subsurface=.15),
    "mint": plastic("Mint cap", (.17, .48, .29), rough=.42, grain=.26, subsurface=.15),
}
lenses = {
    "milky": plastic("Milky lens", (.60, .58, .54), rough=.1, grain=0, subsurface=.6, coat=.7),
    "ruby": plastic("Ruby lens", (.19, .022, .028), rough=.08, grain=0, subsurface=.3, coat=.8),
    "red": lamp("Lit red lens", (.5, .03, .02), (1, .045, .025), 6, falloff=.36, rim=.04, rough=.1, coat=.8),
    "green": lamp("Lit green lens", (.1, .5, .04), (.2, 1, .05), 4.5, falloff=.36, rim=.04, rough=.1, coat=.8),
}


def rounded(points, radius, segments=8):
    """A convex outline (counter-clockwise) with every corner rounded."""
    out = []
    n = len(points)
    for i, (x, y) in enumerate(points):
        px, py = points[i - 1]
        nx, ny = points[(i + 1) % n]
        a = math.atan2(py - y, px - x)
        b = math.atan2(ny - y, nx - x)
        half = ((a - b) % math.tau) / 2
        d = radius / math.sin(half)
        bis = b + half
        cx, cy = x + d * math.cos(bis), y + d * math.sin(bis)
        start = a + math.pi / 2
        sweep = math.pi - 2 * half
        for k in range(segments + 1):
            t = start + sweep * k / segments
            out.append((cx + radius * math.cos(t), cy + radius * math.sin(t)))
    return out


def box(w, d, radius):
    return rounded([(-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2)], radius)


def prism(name, outline, bottom, top, mat, taper=1, bevel=0):
    """Extrude an outline from bottom to top, narrowing by `taper`, with soft edges."""
    n = len(outline)
    verts = [(x, y, bottom) for x, y in outline] + [(x * taper, y * taper, top) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    obj = link(name, verts, faces, mat)
    if bevel:
        mod = obj.modifiers.new("Moulded edge", "BEVEL")
        mod.width = bevel
        mod.segments = 5
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(50)
        apply(obj, mod)
    obj.data.set_sharp_from_angle(angle=math.radians(40))
    obj.data.shade_smooth()
    return obj


def apply(obj, mod):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def cut(obj, cutter):
    mod = obj.modifiers.new("Cut", "BOOLEAN")
    mod.object = cutter
    mod.operation = "DIFFERENCE"
    apply(obj, mod)
    bpy.data.objects.remove(cutter, do_unlink=True)


footprints = {}


def key(name, col, row, outline, well, mat, height, taper=.92, bevel=.05, dish=None):
    """A keycap standing in a dark cut-out; `outline` is the cut-out (panel footprint)."""
    cell(col, row)
    # Rolled lip around the aperture catches a fine line of light.
    lip = [(x * 1.055, y * 1.065) for x, y in well]
    prism(f"{name} rim", lip, -.03, .018, black, bevel=.018)
    prism(f"{name} cut-out", well, .018, .021, gap)
    if dish:
        mat = dished(mat, *dish)
    prism(f"{name} cap", outline, .006, height, mat, taper=taper, bevel=bevel)


def note(name, w, d):
    footprints[name] = (SPACING / w, SPACING / (d * math.cos(ANGLE)))


# Row 0 -------------------------------------------------------------------
# Father-32 ivory keys: 31.5 x 29.8 px on the panel, about 24 px per unit.
w, d = 1.30, 1.275
note("father-key", w, d)
for col, height in [(0, .43), (1, .2)]:
    key("Father key", col, 0, box(w - .1, d - .1, .13), box(w, d, .17), ivory, height, bevel=.07, dish=(.5, .49))

# Octave arrows, the same scale: 41.4 x 46.4 px.
w, d = 1.71, 1.98
note("father-octave", w, d)
for col, height, side in [(2, .42, 1), (3, .18, 1), (4, .42, -1), (5, .18, -1)]:
    tri = [(-.80, 0), (.80, -.94), (.80, .94)]
    tri = [(x * side, y) for x, y in tri]
    if side < 0:
        tri.reverse()
    hull = rounded(tri, .16)
    well = rounded([(x * 1.07, y * 1.06) for x, y in tri], .2)
    key("Octave key", col, 0, hull, well, ivory, height, taper=.95, bevel=.07, dish=(.42, .42, .26 * side))

# Five-pin DIN socket: shell, flange and nylon insert with a key notch.
cell(6, 0)
note("midi", 2.5, 2.5)
turn("DIN flange", [(1.17, .005), (1.25, .03), (1.25, .055), (1.2, .075), (.98, .075)], steel)
turn("DIN shell", [(.98, .06), (1.02, .09), (1.025, .22), (1.0, .252), (.94, .256),
     (.905, .23), (.9, .05)], bright, close=False)
insert = turn("DIN insert", [(.905, .02), (.905, .14), (.885, .158), (.6, .16), (.01, .16)], nylon)
for k in range(5):
    a = math.pi + math.pi * k / 4
    bpy.ops.mesh.primitive_cylinder_add(radius=.09, depth=.2, vertices=32,
        location=(studio.origin[0] + .5 * math.cos(a), studio.origin[1] + .5 * math.sin(a), .16))
    cut(insert, bpy.context.object)
bpy.ops.mesh.primitive_cube_add(size=1, location=(studio.origin[0], studio.origin[1] + .86, .16))
bpy.context.object.scale = (.3, .26, .2)
cut(insert, bpy.context.object)
turn("Pin sockets", [(.6, .05), (.6, .055)], graphite_matte)
insert.data.set_sharp_from_angle(angle=math.radians(40))
insert.data.shade_smooth()

# Collared jack: the DFAF socket with a polished round collar instead of a hex nut.
# It shares the hardware atlas convention: the whole cell spans the jack element.
cell(7, 0, .22)
turn("Collar washer", [(1.2, .012), (1.3, .04), (1.3, .066), (1.24, .09), (.6, .09)], bright)
turn("Knurled collar", [(1.0, .09), (1.05, .12, .012), (1.055, .29, .012), (1.02, .33),
     (.9, .345), (.62, .35), (.57, .32), (.555, .09)], bright, segments=240, flutes=72)
turn("Socket threaded barrel", [(.54, .11), (.555, .30), (.581, .327), (.57, .36),
     (.56, .385), (.60, .405), (.596, .444), (.57, .467), (.49, .468),
     (.454, .443), (.448, .36), (.448, .16)], steel, close=False)
turn("Socket insulating sleeve", [(.445, .34), (.422, .35), (.392, .31), (.388, .07)], graphite_matte, close=False)
turn("Socket interior", [(.423, .023), (.421, .035)], graphite_matte)

# Row 1 -------------------------------------------------------------------
# Undertone's backlit diffuser keys: 46.4 x 26.5 px, about 26.5 px per unit.
# Square caps occupy the four spare cells in the console row. Stretching
# the wide cap vertically also stretched its shadow, lip and corner radii.
for row, start, w, d in [(1, 0, 1.75, 1.035), (3, 4, 1.32, 1.30)]:
    note("undertone-key" if row == 1 else "undertone-square", w, d)
    for offset, mat in [(0, diffuser), (2, diffuser_lit)]:
        for frame, height in enumerate((.35, .15)):
            key("Undertone key", start + offset + frame, row,
                box(w - .10, d - .10, .12), box(w, d, .15), mat, height,
                taper=.95, bevel=.065, dish=(w * .41, d * .38))

# Indicator lenses in a thin black bezel; the element box is the bezel.
note("lens", 1.0, 1.0)
for col, name in [(4, "milky"), (5, "ruby"), (6, "red"), (7, "green")]:
    cell(col, 1)
    turn("Lens bezel", [(.45, .004), (.5, .03), (.5, .07), (.46, .1), (.41, .1)], black)
    turn("Lens dome", [(.415, .06), (.42, .13), (.405, .2), (.36, .27), (.27, .325),
         (.15, .352), (.01, .36)], lenses[name])

# Row 2 -------------------------------------------------------------------
# Wanderer's small sequencer buttons, up then pressed.
note("wanderer-small", 1.9, 1.9)
for i, colour in enumerate(caps):
    for col, high in [(i, .53), (i + 4, .2)]:
        cell(col, 2)
        turn("Button bushing", [(.86, .01), (.94, .04), (.95, .09), (.92, .118),
             (.82, .124), (.79, .085)], black, close=False)
        turn("Round cap", [(.70, .03), (.735, .07), (.74, high - .06), (.728, high - .025),
             (.69, high), (.58, high + .014), (.2, high + .02), (.01, high + .02)], caps[colour])

# Row 3 -------------------------------------------------------------------
# Console keys: 35 x 22 and 73.9 x 22 px at 30 px per unit.
for col, w, name in [(0, 1.17, "console-short"), (2, 2.47, "console-long")]:
    d = .76
    note(name, w, d)
    for offset, height in [(0, .30), (1, .12)]:
        key("Console key", col + offset, 3, box(w - .08, d - .08, .1), box(w, d, .13),
            charcoal, height, taper=.97, bevel=.057, dish=(w / 2 - .12, .27))

raw = Path(tempfile.mkdtemp()) / "parts.png"
studio.render(raw)


def finish(rgba):
    """Fade shadows over the last few pixels of each cell so none end in a hard
    crop, and drop the shadow catcher's faint ambient haze (alpha below 6/255),
    which is invisible on the panel but costs a third of the file."""
    import numpy as np
    seat_buttons(rgba, CELL_PX, [(row, col) for row, count in enumerate((6, 4, 8, 8))
                                for col in range(count)])
    h, w = rgba.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    edge = np.minimum.reduce([x % CELL_PX, CELL_PX - 1 - x % CELL_PX,
                              y % CELL_PX, CELL_PX - 1 - y % CELL_PX]) / CELL_PX
    t = np.clip(edge / .06, 0, 1)
    alpha = rgba[..., 3] * t * t * (3 - 2 * t)
    rgba[..., 3] = np.clip((alpha - 6) * 255 / 249, 0, 255)
    rgba = np.clip(np.floor(rgba + .5), 0, 255)
    rgba[rgba[..., 3] == 0, :3] = 0
    return rgba


save(finish(load(raw)), output, quality=94)
for name, (kx, ky) in footprints.items():
    print(f"PARTS {name}: --kx: {kx:.3f}; --ky: {ky:.3f};")
