"""The practice range on /work/volinor: a pistol with a motion sensor under its
barrel, the gloved hand that holds it, and the phone that hears the sensor.

  blender -b -P scripts/blender/aim.py -- TEX_DIR OUT_DIR look|final

Nobody's model: no maker, no marks. One unit is a decimetre. The barrel points
along +x, z is up, and the camera stands on the -y side, so it sees the back of
a right hand.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh, bpy
from mathutils import Matrix, Vector
from kit import *

TEX, OUT, MODE = sys.argv[sys.argv.index('--') + 1:][:3]
T = lambda n: os.path.join(TEX, n)
GLOW = (0.224, 0.274, 1.0)
reset()
M = dict(
    slide=relief(mat('Slide', (.05, .052, .06), .95, .3), T('brushed.png'), .35),
    frame=relief(mat('Frame', (.028, .029, .034), .05, .62), T('grain.png'), .9),
    steel=mat('Steel', (.55, .56, .6), 1, .22),
    dark=mat('Hole', (.004, .004, .005), 0, .8),
    glove=relief(mat('Glove', (.034, .036, .048), 0, .82), T('grain.png'), 1.0),
    pad=mat('GlovePad', (.014, .014, .018), 0, .5),
    sleeve=relief(mat('Sleeve', (.055, .058, .075), 0, .92), T('grain.png'), .8),
    sensor=mat('Sensor', (.09, .095, .125), .55, .36),
    glow=mat('Led', GLOW, 0, .4, emit=GLOW, strength=4),
    dot=mat('Dot', (.9, .92, 1), 0, .4, emit=(.8, .85, 1), strength=1.6),
    body=mat('PhoneBody', (.075, .078, .095), .95, .26),
    glass=mat('PhoneGlass', (.004, .004, .006), 0, .08),
    screen=mat('PhoneScreen', (0, 0, 0), 0, .2, emit=(.04, .045, .09), strength=1),
)


def P(name, bm, m, parent, loc=(0, 0, 0), smooth=True, tile=.5):
    return box_uv(add('_' + name, bm, M[m], parent, loc, smooth), tile)


def along(outline_yz, x0, x1, edge=.01):
    """A bar with this y-z section, running from x0 to x1."""
    bm = plate_bm(outline_yz, x1 - x0, edge)
    # plate: x, z in the outline and thickness on y. Turn it so y becomes x.
    bm.transform(Matrix.Translation(((x0 + x1) / 2, 0, 0)) @ Matrix(((0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))))
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def rod(x0, x1, r, y=0, z=0, seg=28, bm=None):
    return tube_bm([(x0, y, z), (x1, y, z)], r, seg, bm=bm)


gun = empty('Gun')

# --- Slide: everything that runs back when it fires ----------------------------
slide = empty('Slide', gun)
top = [(-.13, 0), (-.13, .2), (-.105, .262), (-.07, .285), (.07, .285), (.105, .262), (.13, .2), (.13, 0)]
p = [P('s', along(top, -.76, 1.06, .012), 'slide', slide, tile=.8)]
cuts, sights, dots, port, hood = (bmesh.new() for _ in range(5))
for i in range(7):  # grooves to pull it back by
    for s in (-1, 1):
        box_bm(.018, .006, .17, at=(-.68 + i * .042, s * .1305, .028), bm=cuts)
for i in range(4):
    for s in (-1, 1):
        box_bm(.016, .006, .15, at=(.82 + i * .042, s * .1305, .03), bm=cuts)
box_bm(.36, .13, .012, at=(.12, -.078, .2755), bm=port)
box_bm(.36, .01, .13, at=(.12, -.1285, .13), bm=port)
box_bm(.3, .1, .012, at=(.12, -.07, .278), bm=hood)
box_bm(.3, .008, .1, at=(.12, -.1315, .145), bm=hood)
box_bm(.07, .05, .06, at=(.98, 0, .283), bm=sights)
for s in (-1, 1):
    box_bm(.08, .055, .065, at=(-.68, s * .05, .283), bm=sights)
    ball_bm(.011, (-.7205, s * .05, .325), sub=2, bm=dots)
ball_bm(.012, (.944, 0, .322), sub=2, bm=dots)
p += [P('c', cuts, 'dark', slide, smooth=False), P('port', port, 'dark', slide, smooth=False), P('hood', hood, 'steel', slide, smooth=False),
      P('sight', sights, 'frame', slide), P('dots', dots, 'dot', slide)]
join(p, 'SlideMesh')

# --- Frame: what stays ----------------------------------------------------------
barrel, bore = bmesh.new(), bmesh.new()
rod(.9, 1.085, .062, z=.15, bm=barrel); rod(.95, 1.062, .034, z=.045, bm=barrel)
rod(1.083, 1.0865, .04, z=.15, bm=bore)
under = [(-.115, -.15), (-.12, -.02), (-.118, .0), (.118, .0), (.12, -.02), (.115, -.15), (.09, -.17), (-.09, -.17)]
grip = closed_path([(-.72, -.02), (-.7, -.09), (-.585, -.2), (-.6, -.36), (-.66, -.62), (-.75, -.98), (-.78, -1.14), (-.4, -1.2), (-.33, -.95), (-.235, -.66), (-.15, -.4), (-.09, -.25), (-.06, -.1), (-.1, -.02)], 4)
guard = smooth_path([(-.12, -.0, -.3), (-.02, 0, -.45), (.12, 0, -.5), (.3, 0, -.49), (.4, 0, -.42), (.43, 0, -.28), (.44, 0, -.13)], 6)
rail = bmesh.new()
for i in range(5):
    box_bm(.045, .2, .03, at=(.52 + i * .09, 0, -.196), bm=rail)
pins = bmesh.new()
for x, z in ((-.02, -.09), (.24, -.085), (-.5, -.11)):
    c = cyl_bm(.018, .246, 14); c.transform(Matrix.Translation((x, .123, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    me = bpy.data.meshes.new('_t'); c.to_mesh(me); c.free(); pins.from_mesh(me)
lever = slab_bm(.34, .02, .05, r=.008, edge=.004, at=(.06, -.128, -.045))
join([P('barrel', barrel, 'steel', gun), P('bore', bore, 'dark', gun), P('under', along(under, -.7, .98, .01), 'frame', gun, tile=.35),
      P('grip', plate_bm(grip, .25, .055), 'frame', gun, tile=.35), P('guard', tube_bm(guard, .036, 12, flat=1.5), 'frame', gun, tile=.35),
      P('rail', rail, 'frame', gun, smooth=False), P('pins', pins, 'steel', gun), P('lever', lever, 'slide', gun)], 'FrameMesh')

trig = empty('Trigger', gun, (.14, 0, -.13))
P('t', tube_bm(smooth_path([(0, 0, .02), (.03, 0, -.08), (.028, 0, -.17), (.06, 0, -.27)], 6), .024, 10, flat=1.7), 'steel', trig).name = 'TriggerMesh'

# --- The sensor, clipped to the rail ---------------------------------------------
sens = [P('sb', slab_bm(.5, .26, .17, r=.05, edge=.02, eseg=4, at=(.7, 0, -.4)), 'sensor', gun)]
clip, led, seam = bmesh.new(), bmesh.new(), bmesh.new()
for s in (-1, 1):
    box_bm(.3, .022, .09, at=(.7, s * .118, -.25), bm=clip)
slab_bm(.503, .263, .006, r=.05, edge=0, at=(.7, 0, -.318), bm=seam)
slab_bm(.16, .004, .02, r=.002, edge=0, at=(.7, -.131, -.365), bm=led)
join(sens + [P('sc', clip, 'frame', gun, smooth=False), P('sm', seam, 'dark', gun), P('sl', led, 'glow', gun)], 'SensorMesh')

# --- The hand ----------------------------------------------------------------------
V = lambda *a: Vector(a)
WRIST = V(-1.06, -.08, -.56)
KN = [V(-.3, -.245, -.255), V(-.345, -.285, -.455), V(-.42, -.28, -.645), V(-.5, -.25, -.825)]
FIN = [None,
       [V(-.03, -.235, -.475), V(-.01, .02, -.515), V(-.16, .2, -.51)],
       [V(-.105, -.23, -.675), V(-.085, .02, -.71), V(-.23, .2, -.7)],
       [V(-.185, -.21, -.855), V(-.16, .02, -.885), V(-.3, .18, -.87)]]


def limb(points, radii, seg=20):
    """Round-ended bones, fat enough to melt into each other."""
    bm = bmesh.new()
    tube_bm(smooth_path([tuple(q) for q in points], 5) if len(points) > 2 else [tuple(q) for q in points], radii if len(points) == 2 else [
        radii[min(len(radii) - 1, int(i / 5))] + (radii[min(len(radii) - 1, int(i / 5) + 1)] - radii[min(len(radii) - 1, int(i / 5))]) * (i / 5 % 1)
        for i in range(len(smooth_path([tuple(q) for q in points], 5)))], seg, bm=bm)
    ball_bm(radii[0], tuple(points[0]), sub=3, bm=bm); ball_bm(radii[-1], tuple(points[-1]), sub=3, bm=bm)
    return bm


def melt(parts, name, m, parent, voxel=.016, soft=9, keep=.32):
    o = join([add('_m', b, M[m], parent) for b in parts], name)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    k = o.modifiers.new('k', 'SMOOTH'); k.factor = .5; k.iterations = soft
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = keep
    apply_mods(o)
    o.data.materials.clear(); o.data.materials.append(M[m])
    for f in o.data.polygons:
        f.use_smooth = True; f.material_index = 0
    return box_uv(o, .3)


hand = empty('Hand', gun)
bones = [limb([WRIST, KN[i] + V(-.02, .01, 0)], [.175, .118 if i else .108]) for i in range(4)]
bones += [limb([WRIST + V(.1, .06, .02), V(-.72, .05, -.33), V(-.6, .1, -.24)], [.16, .13, .1])]  # web and thumb root
bones += [limb([V(-.62, .13, -.27), V(-.38, .2, -.2), V(-.1, .2, -.16)], [.105, .088, .075])]
bones += [limb([WRIST + V(.05, -.02, -.06), V(-.72, -.14, -.76)], [.17, .15])]
for i in (1, 2, 3):
    r = (.098, .096, .086)[i - 1]
    bones.append(limb([KN[i], *FIN[i]], [r * 1.1, r, r * .95, r * .85]))
bones.append(limb([KN[0], V(.015, -.225, -.285)], [.104, .09]))
bones.append(limb([V(-1.32, -.08, -.64), WRIST], [.17, .165]))
melt(bones, 'HandMesh', 'glove', hand)

PIP = V(.015, -.225, -.285)
index = empty('Index', hand, tuple(PIP))
melt([limb([V(0, 0, 0), V(.17, .07, -.02), V(.19, .215, -.025)], [.088, .08, .07])], 'IndexMesh', 'glove', index, soft=6, keep=.35)

# Pads over the knuckles, a strap at the wrist, a sleeve.
pads = bmesh.new()
for i, k in enumerate(KN):
    n = V(-.05, -1, .12).normalized()
    ball_bm(.075 if i else .066, tuple(k + n * .062), (1.35, .34, 1.05), 3, bm=pads)
for i in (1, 2, 3):
    a = KN[i].lerp(FIN[i][0], .72)
    ball_bm(.05, tuple(a + V(.0, -.062, .01)), (1.6, .4, 1.0), 3, bm=pads)
P('pads', pads, 'pad', hand).name = 'PadMesh'


def cuff(at, to, rings, m, name, wob=0.0):
    """A sleeve round the line from at to to: (how far along, radius)."""
    axis = (to - at).normalized()
    q = axis.to_track_quat('Z', 'Y')
    bm = bmesh.new(); rows = []
    n = 40
    for j, (f, r) in enumerate(rings):
        c = at.lerp(to, f)
        rows.append([bm.verts.new(c + q @ V(math.cos(2 * math.pi * i / n) * r * 1.02 * (1 + wob * math.sin(i * 1.1 + j * 2.1) + wob * .7 * math.sin(i * .47 - j * 1.3)),
                                            math.sin(2 * math.pi * i / n) * r * .92 * (1 + wob * math.cos(i * .8 - j * 1.7)), 0)) for i in range(n)])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return P(name, bm, m, hand, tile=.4)


arm = V(-3.4, -.02, -1.32)
cuff(V(-1.13, -.08, -.585), V(-1.3, -.08, -.635), [(0, .17), (.05, .192), (.95, .196), (1, .175)], 'pad', 'strap').name = 'StrapMesh'
cuff(V(-1.2, -.08, -.605), V(-1.235, -.08, -.615), [(0, .195), (.1, .2), (.9, .2), (1, .195)], 'glow', 'line').name = 'LineMesh'
folds = [(0, .185), (.005, .235), (.03, .245), (.07, .232), (.12, .262), (.18, .25), (.25, .285), (.33, .275), (.45, .315), (.58, .31), (.75, .345), (1, .36)]
s_ = cuff(V(-1.34, -.08, -.645), arm, folds, 'sleeve', 'sleeve', .02); s_.name = 'SleeveMesh'

# --- The phone ----------------------------------------------------------------------
phone = empty('Phone', None, (4, 0, 0))
FW, FH = .78, 1.62
up = lambda bm: (bm.transform(Matrix.Rotation(math.pi / 2, 4, 'X')), bm)[1]
btn = bmesh.new()
for x, z, h in ((FW / 2, .3, .2), (-FW / 2, .38, .12), (-FW / 2, .2, .12)):
    slab_bm(.02, .035, h, r=.008, edge=.004, at=(x, 0, z - h / 2), bm=btn)
bump = up(slab_bm(.3, .3, .03, r=.08, edge=.01, at=(-.2, .6, -.078)))
join([P('pb', up(slab_bm(FW, FH, .084, r=.125, edge=.014, eseg=4, seg=8, at=(0, 0, -.042))), 'body', phone), P('pbtn', btn, 'body', phone), P('bump', bump, 'body', phone),
      P('pg', up(slab_bm(FW - .022, FH - .022, .004, r=.115, edge=0, seg=8, at=(0, 0, .0405))), 'glass', phone)], 'PhoneMesh')
SW, SH = FW - .06, FH - .06
scr = add('Screen', up(slab_bm(SW, SH, .0006, r=.097, edge=0, seg=10, at=(0, 0, .0452))), M['screen'], phone, smooth=False)
uv = scr.data.uv_layers.new(name='UVMap')
for l in scr.data.loops:
    c = scr.data.vertices[l.vertex_index].co
    uv.data[l.index].uv = ((c.x + SW / 2) / SW, (c.z + SH / 2) / SH)

if MODE == 'look':
    s = cycles((1000, 700), 48)
    area('K', (-1.5, -3, 4), (0, 0, -.3), (3, 1.4), 160, (.95, .97, 1)); area('R', (2.5, 3, 1.4), (0, 0, -.2), (.6, 3), 120, (.56, .62, 1)); area('F', (3, -4, 0), (0, 0, -.4), (2, 1), 36, (1, .9, .8))
    for i, (at, to, fov) in enumerate((((1.0, -5.6, .7), (-.2, 0, -.45), 28), ((-2.6, -4.4, 1.5), (-.1, 0, -.4), 28), ((4.4, -3.6, .3), (4, 0, 0), 32))):
        camera(at, to, fov); still(os.path.join(OUT, f'aimlook-{i}.png'))
else:
    export(os.path.join(OUT, 'aim.glb'))
