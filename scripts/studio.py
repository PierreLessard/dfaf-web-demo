"""Shared Cycles product studio for the control atlases.

Every atlas cell is `spacing` Blender units wide and is seen by the same
orthographic camera tilted 15 degrees toward the player, so parts from different
atlases share one scale, one light and one shadow.
"""
import math

import bpy
from mathutils import Vector

ANGLE = math.radians(15)
SPACING = 2.9

scene = None
cells = rows = 0
origin = (0, 0)


def setup(env_path, columns, row_count, cell_px):
    global scene, cells, rows
    cells, rows = columns, row_count
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x = cells * cell_px
    scene.render.resolution_y = rows * cell_px
    scene.render.resolution_percentage = 100
    camera_data = bpy.data.cameras.new("Orthographic product lens")
    camera = bpy.data.objects.new("Camera", camera_data)
    scene.collection.objects.link(camera)
    camera.location = (0, -math.sin(ANGLE) * 30, math.cos(ANGLE) * 30)
    camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = cells * SPACING
    scene.camera = camera

    world = bpy.data.worlds.new("Studio")
    scene.world = world
    world.use_nodes = True
    env = world.node_tree.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(env_path))
    mapping = world.node_tree.nodes.new("ShaderNodeMapping")
    coords = world.node_tree.nodes.new("ShaderNodeTexCoord")
    mapping.inputs["Rotation"].default_value[2] = math.radians(76)
    world.node_tree.links.new(coords.outputs["Generated"], mapping.inputs["Vector"])
    world.node_tree.links.new(mapping.outputs["Vector"], env.inputs["Vector"])
    bg = world.node_tree.nodes.get("Background")
    world.node_tree.links.new(env.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = .92
    bpy.ops.object.light_add(type="SUN")
    sun = bpy.context.object
    sun.rotation_euler = Vector((.49, -.64, -1)).to_track_quat("-Z", "Y").to_euler()
    sun.data.energy = 2.9
    sun.data.angle = math.radians(19)
    sun.data.color = (1, .953, .9)
    return scene


def render(path):
    bpy.ops.mesh.primitive_plane_add(size=100)
    bpy.context.object.is_shadow_catcher = True
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def material(name, rgb, metal=0, rough=.3, grain=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if grain:
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 138
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = grain
        bump.inputs["Distance"].default_value = .004
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return mat


def cell(col, row, lift=0):
    """Centre the next parts in a cell; the point `lift` units up lands mid-cell."""
    global origin
    origin = ((col - (cells - 1) / 2) * SPACING,
              (((rows - 1) / 2 - row) * SPACING - lift * math.sin(ANGLE)) / math.cos(ANGLE))


def link(name, verts, faces, mat, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.location = (*origin, 0)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    return obj


def turn(name, profile, mat, segments=128, flutes=0, phase=0, smooth=True, close=True):
    """Lathe a (radius, height[, scallop depth]) profile around the cell centre."""
    verts, faces = [], []
    for r, z, *relief in profile:
        for i in range(segments):
            theta = math.tau * i / segments
            scallop = (.5 - .5 * math.cos(theta * flutes)) ** 1.35
            radius = r - (relief[0] if relief else 0) * scallop
            a = theta + phase
            verts.append((radius * math.cos(a), radius * math.sin(a), z))
    for ring in range(len(profile) - 1):
        for i in range(segments):
            j = (i + 1) % segments
            a, b = ring * segments, (ring + 1) * segments
            faces.append((a + i, a + j, b + j, b + i))
    if close:
        faces.append(tuple(reversed(range(segments))))
        faces.append(tuple(range(len(verts) - segments, len(verts))))
    obj = link(name, verts, faces, mat)
    for poly in obj.data.polygons:
        poly.use_smooth = smooth and len(poly.vertices) == 4
    return obj


def hexnut(name, radius, bottom, top, opening, phase, mat):
    """A circular threaded bore inside a hexagonal nut, with turned chamfers."""
    rings = [(radius*.91,bottom,1), (radius,bottom+.06,1),
             (radius,top-.07,1), (radius*.91,top,1),
             (opening*1.10,top,0), (opening,top-.04,0), (opening,bottom,0)]
    verts, faces = [], []
    count = 96
    for r,z,hexagonal in rings:
        for i in range(count):
            theta = math.tau * i / count
            side = (theta + math.pi / 6) % (math.pi / 3) - math.pi / 6
            d = r * math.cos(math.pi/6) / math.cos(side) if hexagonal else r
            verts.append((d*math.cos(theta+phase),d*math.sin(theta+phase),z))
    for row in range(len(rings)-1):
        for i in range(count):
            a = row * count
            j = (i + 1) % count
            faces.append((a+i,a+j,a+count+j,a+count+i))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.location = (*origin, 0)
    return obj


def key_material(name, rgb, rough, grain):
    mat = material(name, rgb, rough=rough, grain=grain)
    shader = mat.node_tree.nodes.get("Principled BSDF")
    if grain:
        # Mould texture in object space stays attached to the travelling cap.
        tree = mat.node_tree
        noise = next(n for n in tree.nodes if n.type == "TEX_NOISE")
        coords = tree.nodes.new("ShaderNodeTexCoord")
        tree.links.new(coords.outputs["Object"], noise.inputs["Vector"])
        noise.inputs["Scale"].default_value = 22
        noise.inputs["Detail"].default_value = 3
        bump = next(n for n in tree.nodes if n.type == "BUMP")
        bump.inputs["Distance"].default_value = .021
        satin = tree.nodes.new("ShaderNodeMapRange")
        satin.inputs["To Min"].default_value = rough - .23
        satin.inputs["To Max"].default_value = rough + .13
        tree.links.new(noise.outputs["Fac"], satin.inputs["Value"])
        tree.links.new(satin.outputs["Result"], shader.inputs["Roughness"])
    return mat
