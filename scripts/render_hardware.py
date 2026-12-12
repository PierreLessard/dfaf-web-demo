"""Bake the DFAF control atlas with Blender 4.3+ and Cycles.

blender -b -P scripts/render_hardware.py -- studio_small_09_1k.hdr assets/hardware.webp
The studio environment is available under CC0 from Poly Haven.
Each cell uses the same orthographic camera, exposure and physical scale.
The raw render is finished (satin knobs, round shadows) by finish_atlas.py.
"""
import math
import sys
import tempfile
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import studio  # noqa: E402
from finish_atlas import finish, load, save  # noqa: E402
from studio import cell, hexnut, material, turn  # noqa: E402

env_path, output = map(lambda p: Path(p).resolve(), sys.argv[sys.argv.index("--") + 1:])
scene = studio.setup(env_path, 8, 4, 192)
angle = studio.ANGLE

phenolic = material("Polished black phenolic", (.009, .010, .011), rough=.18, grain=.12)
graphite = material("Knurled charcoal nylon", (.018, .019, .019), rough=.34, grain=.25)
black = material("Blackened steel", (.016, .017, .018), .78, .27)
steel = material("Nickel plated brass", (.75, .72, .66), .98, .19)
alloy = material("Turned aluminium", (.78, .79, .80), .98, .35)
tree = alloy.node_tree
shader = tree.nodes.get("Principled BSDF")
tangent = tree.nodes.new("ShaderNodeTangent")
tangent.direction_type = "RADIAL"
tangent.axis = "Z"
tree.links.new(tangent.outputs["Tangent"], shader.inputs["Tangent"])
(shader.inputs.get("Anisotropic IOR Level") or shader.inputs["Anisotropic"]).default_value = .93
graphite_matte = material("Graphite interior", (.005, .005, .005), rough=.66)
red = studio.key_material("Oxide red key", (.40, .023, .012), rough=.46, grain=.28)
cream = studio.key_material("Grey key", (.27, .26, .23), rough=.44, grain=.28)
dark_key = studio.key_material("Black key", (.039, .039, .036), rough=.43, grain=.28)
lens = material("Smoked indicator lens", (.16, .075, .067), rough=.19)
lens.node_tree.nodes.get("Principled BSDF").inputs["Coat Weight"].default_value = .48

# The skirt and turned insert are concentric. Only the lobed moulding and its
# indicator rotate on the finished instrument. Eight phases span one lobe.
for col in range(8):
    cell(col, 0, .58)
    phase = -math.tau * col / 64
    turn("Skirt", [(.82,.02), (1.04,.05), (1.085,.10), (1.09,.14),
                  (1.075,.18), (.94,.22), (.86,.24)], phenolic)
    turn("Scalloped grip", [(.95,.17,.025), (.98,.23,.065), (1,.31,.13),
         (.978,.56,.132), (.954,.71,.125), (.945,.753,.113),
         (.917,.793,.096), (.871,.817,.072), (.723,.821,.008)], phenolic,
         segments=192, flutes=8, phase=phase)
    turn("Spun insert", [(.722,.816), (.731,.823), (.735,.84), (.726,.852),
         (.701,.855), (.515,.858), (.24,.861), (.006,.862)], alloy, segments=192)

for col in range(4):
    cell(col, 1, .54)
    turn("Potted base", [(.77,.015), (.92,.04), (.94,.09), (.91,.12), (.82,.13)], black)
    turn("Fine ribbed grip", [(.79,.11), (.83,.17,.025), (.82,.26,.045),
        (.805,.67,.045), (.79,.73,.027), (.765,.755), (.727,.762)], graphite,
        segments=192, flutes=24, phase=-math.tau * col / 96)

for col, lean in [(4,-40), (5,0), (6,40)]:
    cell(col, 1, .62)
    turn("Washer", [(.88,.012), (.94,.04), (.94,.065), (.89,.09), (.54,.09)], steel)
    hexnut("Threaded toggle nut", .92, .09, .32, .42, .29, steel)
    turn("Toggle bushing", [(.405,.09),(.42,.30),(.438,.344),(.41,.387),(.34,.390),(.294,.35),(.276,.18)], steel, close=False)
    turn("Pivot seat", [(.27,.16),(.278,.22),(.245,.29)], graphite_matte)
    stem = turn("Bat lever", [(.22,0),(.23,.09),(.176,.16),(.12,.39),
                (.144,1.12),(.155,1.31),(.15,1.37),(.119,1.44),(.063,1.474),(.009,1.48)], steel)
    stem.rotation_euler.x = math.radians(lean)
    stem.location.z = .23

cell(7,1,.18)
head = turn("Pan head screw", [(.82,.015),(.96,.065),(1,.14),(.99,.22),
            (.91,.31),(.73,.405),(.45,.459),(.01,.487)], black)
# Tapered Phillips recess cut into the curved head.
profile = [(-.15,.65),(.15,.65),(.17,.21),(.24,.16),(.64,.14),(.64,-.14),
           (.21,-.16),(.16,-.23),(.14,-.64),(-.14,-.64),(-.16,-.22),
           (-.22,-.16),(-.64,-.14),(-.64,.14),(-.22,.16),(-.16,.22)]
verts = [(x*s,y*s,z) for s,z in [(.52,.125),(1,.52),(1,.72)] for x,y in profile]
n = len(profile)
faces = [tuple(range(n)), tuple(reversed(range(2*n,3*n)))]
for i in range(n):
    for r in (0,1):
        a, b = i+r*n, (i+1)%n+r*n
        faces.append((b,a,a+n,b+n))
cut = bpy.data.meshes.new("Phillips bit")
cut.from_pydata(verts, [], faces)
tool = bpy.data.objects.new("Bit", cut)
scene.collection.objects.link(tool)
tool.location = head.location
tool.rotation_euler.z = .49
mod = head.modifiers.new("Recess", "BOOLEAN")
mod.object = tool
mod.operation = "DIFFERENCE"
bpy.context.view_layer.objects.active = head
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.data.objects.remove(tool,do_unlink=True)
bevel = head.modifiers.new("Machined edges","BEVEL")
bevel.width = .011
bevel.segments = 2

for col, mat in [(0,red),(1,cream),(2,dark_key),(5,red),(6,cream),(7,dark_key)]:
    cell(col,2,.35)
    turn("Button bushing",[(1.01,.015),(1.17,.055),(1.19,.102),(1.16,.136),
         (1.04,.144),(1.01,.10),(.997,.06)],black,close=False)
    high = .62 if col < 5 else .14
    turn("Keycap",[(.93,.03),(.99,.07),(.995,high-.06),(.983,high-.025),
         (.945,high),(.88,high+.021),(.78,high+.026),(.63,high+.009),
         (.42,high-.018),(.22,high-.032),(.01,high-.037)],mat)

cell(3,2,.22)
turn("Socket gasket",[(1.01,.012),(1.12,.045),(1.1,.08),(.84,.10)],black)
hexnut("Socket mounting nut",1.14,.08,.34,.55,.11,steel)
turn("Socket threaded barrel",[(.54,.11),(.555,.30),(.581,.327),(.57,.36),
     (.56,.385),(.60,.405),(.596,.444),(.57,.467),(.49,.468),
     (.454,.443),(.448,.36),(.448,.16)],steel,close=False)
turn("Socket insulating sleeve",[(.445,.34),(.422,.35),(.392,.31),(.388,.07)],graphite_matte,close=False)
turn("Socket interior",[(.423,.023),(.421,.035)],graphite_matte)
cell(4,2,.32)
turn("Indicator base",[(.88,.012),(1.07,.06),(1.09,.12),(.99,.21),(.83,.23)],black)
turn("Unlit lens",[(.78,.19),(.838,.235),(.835,.31),(.75,.46),(.56,.55),(.34,.594),(.01,.61)],lens)

# The plug sits in the socket. Its tapered relief leans away from the player;
# the live cable spline meets the opening at the exact projected tip.
for col, rgb in enumerate([(.58,.108,.021), (.025,.28,.34), (.50,.034,.074),
                           (.65,.36,.018), (.18,.095,.39)]):
    cell(col,3)
    studio.origin = (studio.origin[0], studio.origin[1] - .55 / math.cos(angle))
    pvc = material("Pigmented cable overmould",rgb,rough=.36,grain=.26)
    turn("Plug shoulder",[(.31,.015),(.415,.035),(.42,.14),(.40,.18),(.32,.205)],black)
    turn("Nickel collar",[(.37,.155),(.405,.176),(.405,.245),(.383,.267)],steel)
    mould = turn("Overmoulded barrel",[(.318,0),(.349,.042),(.354,.15),
         (.338,.21),(.342,.26),(.341,.53),(.337,.66),(.328,.70),
         (.287,.75),(.259,.81),(.237,.845)],pvc)
    relief = turn("Flexible ribbed relief",[(.245,.80),(.246,.86),(.211,.89),
        (.212,.93),(.237,.948),(.23,1.035),(.196,1.053),(.194,1.096),
        (.215,1.111),(.21,1.191),(.173,1.21),(.172,1.248),(.192,1.262),
        (.185,1.34),(.158,1.36),(.153,1.42),(.143,1.46)],pvc)
    for part in (mould,relief):
        part.location.z = .19
        part.rotation_euler.x = math.radians(-33)

raw = Path(tempfile.mkdtemp()) / "raw.png"
studio.render(raw)
save(finish(load(raw)), output)
