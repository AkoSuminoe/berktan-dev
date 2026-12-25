"""The MSI GF65 Thin that serves berktan.dev. Model, still, intro, GLB.

  blender -b -P scripts/blender/laptop.py -- TEX_DIR OUT_DIR still|glb|intro
"""
import json, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh, bpy
from mathutils import Quaternion
from kit import *
from keyboard import KEYS, NAME, SPAN_X, SPAN_Y
from chip import Dive

TEX, OUT, MODE = sys.argv[sys.argv.index('--') + 1:][:3]
SHOTS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'lib', 'laptop-shots.json')))
T = lambda n: os.path.join(TEX, n)
GLOW = (0.224, 0.274, 1.0)  # #828fff, linear
W, D = 3.59, 2.54
reset()

M = dict(
    case=relief(mat('Case', (.022, .022, .027), .85, .4), T('grain.png'), .5),
    deck=relief(mat('DeckMetal', (.024, .024, .03), .9, .36), T('brushed.png'), .3),
    sub=mat('Substrate', (.012, .03, .06), .1, .35),
    lid=relief(mat('Lid', (.03, .03, .037), .95, .33), T('brushed.png'), .5),
    dark=mat('Dark', (.006, .006, .008), .1, .6),
    rubber=mat('Rubber', (.01, .01, .012), 0, .85),
    glass=mat('Bezel', (.004, .004, .005), 0, .16),
    pad=mat('Pad', (.026, .026, .032), .6, .26),
    key=mat('Key', (.012, .012, .015), 0, .5, emit=(1, 1, 1), strength=.5, emit_image=T('legends.png')),
    under=mat('Under', (.004, .004, .006), 0, .7, emit=(1, 1, 1), strength=.16, emit_image=T('under.png')),
    screen=mat('Screen', (0, 0, 0), 0, .16, emit=(1, 1, 1), strength=1.25, emit_image=T('screen.png')),
    pcb=mat('Board', (1, 1, 1), .15, .42, image=T('pcb.png')),
    label=mat('Labels', (1, 1, 1), .05, .4, image=T('labels.png')),
    chip=mat('Chip', (.03, .031, .038), .3, .34),
    plastic=mat('Plastic', (.5, .5, .54), 0, .5),
    die=mat('Die', (.25, .26, .32), 1, .12),
    gold=mat('Gold', (.83, .56, .2), 1, .28),
    copper=relief(mat('Copper', (.86, .4, .22), 1, .3), T('brushed.png'), .7),
    shield=mat('Shield', (.2, .21, .24), 1, .5),  # port shells: tinned, not polished
    steel=relief(mat('Steel', (.6, .62, .68), 1, .3), T('brushed.png'), .4),
    fan=mat('Fan', (.045, .046, .056), .1, .36),
    wire=mat('Wire', (.008, .008, .01), 0, .5),
    red=mat('WireRed', (.4, .012, .014), 0, .5),
    glow=mat('Glow', GLOW, 0, .4, emit=GLOW, strength=3),
)
root = empty('Laptop')


def P(name, bm, m, parent, loc=(0, 0, 0), smooth=True, tile=.5):
    """add, with the UV layer every join below relies on."""
    return box_uv(add('_' + name, bm, M[m], parent, loc, smooth), tile)


def screws(bm, slot, points, r=.03, z=0.0):
    """Pan heads with a cross in them."""
    for x, y in points:
        cyl_bm(r, .014, 18, edge=.005, bm=bm, at=(x, y, z))
        for w, d in ((r * 1.1, r * .26), (r * .26, r * 1.1)):
            box_bm(w, d, .002, at=(x, y, z + .0132), bm=slot)


# What is on the two edges, rear to front: y, opening width and height.
PORTS = {
    -1: [('hdmi', .5, .15, .052), ('usbc', .3, .09, .034), ('usb', .08, .14, .056), ('jack', -.1, .046, .046), ('jack', -.2, .046, .046)],
    1: [('jack', .52, .056, .056), ('lan', .32, .15, .07), ('usb', .08, .14, .056), ('usb', -.14, .14, .056)],
}
PZ = .054

# --- Base ------------------------------------------------------------------
base = empty('Base', root)
shell = P('shell', slab_bm(W, D, .1, r=.13, edge=.03, eseg=3), 'case', base, tile=.35)
cut(shell, slab('_cut', W - .1, D - .1, .2, None, None, (0, 0, .022), r=.09, edge=0))
holes = bmesh.new()
trim = bmesh.new()
for sx, row in PORTS.items():
    for kind, y, w, h in row:
        if kind == 'jack':
            tube_bm([(sx * (W / 2 - .09), y, PZ), (sx * (W / 2 + .05), y, PZ)], w / 2, 20, bm=holes)
        else:
            box_bm(.16, w, h, at=(sx * W / 2, y, PZ - h / 2), bm=holes)
        # A bright bevel round every opening, a hair proud of the wall.
        c = [(sx * (W / 2 + .0005), y + p * w / 2 * k, PZ + q * h / 2 * k) for k in (1.0,) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        if kind == 'jack':
            c = [(sx * (W / 2 + .0005), y + w / 2 * math.cos(a), PZ + w / 2 * math.sin(a)) for a in (2 * math.pi * i / 20 for i in range(20))]
        tube_bm(c, .0045, 5, bm=trim, closed=True)
    for i in range(12):  # the exhaust, with the fins right behind it
        box_bm(.16, .017, .05, at=(sx * W / 2, .72 + i * .034, PZ - .025), bm=holes)
cut(shell, add('_cut', holes))
parts = [shell, P('trim', trim, 'steel', base)]
bm = bmesh.new()
for sx in (-1, 1):  # intake grilles under each fan
    for i in range(17):
        slab_bm(.74, .018, .006, r=.008, edge=0, seg=3, bm=bm, at=(sx * 1.1, .28 + i * .042, .022))
for x in (-1.5, 1.5):
    slab_bm(.42, .06, .012, r=.02, edge=.004, bm=bm, at=(x * .9, -1.13, .022))
parts.append(P('vents', bm, 'dark', base))
bm = bmesh.new()
for x, y, w in ((-1.35, -1.08, .5), (1.35, -1.08, .5), (0, 1.1, 2.6)):  # feet
    slab_bm(w, .075, .034, r=.034, edge=.01, bm=bm, at=(x, y, -.031))
parts.append(P('feet', bm, 'rubber', base))
bm, sl = bmesh.new(), bmesh.new()
STAND = [(-1.66, -1.14), (1.66, -1.14), (-1.66, 1.14), (1.66, 1.14), (0, 1.16), (-1.66, -.36), (1.66, -.36)]
for x, y in STAND:
    cyl_bm(.036, .055, 16, edge=.006, bm=bm, at=(x, y, .022))
    cyl_bm(.016, .001, 12, bm=sl, at=(x, y, .0772))
parts += [P('stand', bm, 'gold', base), P('bore', sl, 'dark', base, smooth=False)]
bm, lb = bmesh.new(), bmesh.new()
slab_bm(2.86, .68, .026, r=.04, edge=.008, bm=bm, at=(0, -.74, .022))
for i in range(3):  # battery cells in their wrap
    slab_bm(.89, .6, .05, r=.05, edge=.02, eseg=3, bm=bm, at=(-.94 + i * .94, -.74, .034))
parts.append(P('cells', bm, 'chip', base))
sticker(lb, .82, .205, (0, -.72, .0846), (0, 0, 1024, 256))
bm = bmesh.new()
for sx in (-1, 1):  # speakers, either side of the battery
    slab_bm(.24, .56, .055, r=.05, edge=.012, bm=bm, at=(sx * 1.585, -.72, .024))
parts.append(P('spk', bm, 'dark', base))
bm = bmesh.new()
for sx in (-1, 1):
    slab_bm(.12, .3, .004, r=.05, edge=.001, bm=bm, at=(sx * 1.585, -.76, .0785))
parts.append(P('cone', bm, 'chip', base))
w1, w2 = bmesh.new(), bmesh.new()
for i in range(6):  # battery lead
    tube_bm(smooth_path([(-.36 + i * .022, -.44, .06), (-.36 + i * .022, -.4, .066), (-.3 + i * .022, -.36, .06), (-.3 + i * .022, -.31, .05)], 4), .009, 6, bm=w2 if i < 2 else w1)
for sx in (-1, 1):
    for o in (0, .02):
        tube_bm(smooth_path([(sx * (1.6 + o), -.44, .05), (sx * (1.56 + o), -.38, .04), (sx * (1.4 + o), -.36, .036), (sx * (1.2 + o), -.33, .036)], 5), .008, 6, bm=w2 if o else w1)
parts += [P('wire', w1, 'wire', base), P('wired', w2, 'red', base), add('_label', lb, M['label'], base, smooth=False)]
join(parts, 'BaseMesh')

# --- Motherboard -------------------------------------------------------------
board = empty('Board', root, (0, 0, .075))
pcb = add('_pcb', slab_bm(W - .28, 1.42, .014, r=.05, edge=0, bm=bmesh.new(), at=(0, .42, 0)), M['pcb'], board, smooth=False)
planar_uv(pcb, -W / 2, -.3, W, 1.5)
parts = [pcb]
bm, die, st, lb, pl, go, su = (bmesh.new() for _ in range(7))
Z = .014
CHIP = lambda i: (i * 256, 420, i * 256 + 256, 676)
CHOKE = lambda i: (i * 256, 676, i * 256 + 256, 856)
taken = []


def chip(x, y, w, d, h=.016, face=None, yaw=0.0, to=None):
    slab_bm(w, d, h, r=.008, edge=.003, seg=3, bm=to or bm, at=(x, y, Z))
    if face:
        sticker(lb, w * .9, d * .9, (x, y, Z + h + .0004), face, yaw=yaw)
    taken.append((x, y, w / 2 + .02, d / 2 + .02))


for x, s, a, b in ((-.52, .36, .22, .13), (.42, .42, .24, .19)):  # CPU, GPU
    slab_bm(s, s, .01, r=.012, edge=.002, bm=su, at=(x, .52, Z))
    slab_bm(a, b, .014, r=.004, edge=.002, bm=die, at=(x, .52, Z + .009))
    for i in range(7):  # the little ones round the die
        for sy in (-1, 1):
            box_bm(.014, .02, .009, at=(x - .12 + i * .04, .52 + sy * (b / 2 + .035), Z + .01), bm=go if i % 2 else bm)
    taken.append((x, .52, s / 2 + .04, s / 2 + .04))
for i, (dx, dy) in enumerate(((-.33, .14), (-.33, -.1), (.33, .14), (.33, -.1), (-.11, -.34), (.14, -.34))):
    chip(.42 + dx, .52 + dy, .14, .17, face=CHIP(0), yaw=math.pi / 2 if i < 4 else 0)
for i in range(2):  # memory in its slots
    y = .2 - i * .31
    z = .022
    slab_bm(.72, .035, .036, r=.006, edge=.003, seg=2, bm=bm, at=(-1.12, y + .135, Z))
    slab_bm(.68, .25, .01, r=.008, edge=0, bm=su, at=(-1.12, y, Z + z))
    for sx in (-1, 1):  # clips
        slab_bm(.022, .17, .034, r=.006, edge=.003, seg=2, bm=st, at=(-1.12 + sx * .357, y + .04, Z))
    for k in range(4):
        slab_bm(.12, .15, .012, r=.006, edge=.002, seg=2, bm=bm, at=(-1.376 + k * .171, y - .02, Z + z + .01))
    sticker(lb, .3, .125, (-1.12, y - .02, Z + z + .0226), (640, 256, 1024, 420))
    sticker(lb, .62, .02, (-1.12, y + .11, Z + z + .0106), (560, 862, 996, 1018))
    taken.append((-1.12, y, .4, .17))
y = -.1  # the drive
slab_bm(.8, .22, .009, r=.008, edge=0, bm=su, at=(1.02, y, Z + .02))
slab_bm(.05, .24, .034, r=.006, edge=.003, seg=2, bm=bm, at=(.6, y, Z))
for k in range(3):
    slab_bm(.17, .16, .012, r=.006, edge=.002, seg=2, bm=bm, at=(.78 + k * .21, y, Z + .029))
sticker(lb, .56, .146, (1.0, y, Z + .0416), (0, 256, 640, 420))
taken.append((1.02, y, .46, .14))
slab_bm(.3, .22, .009, r=.008, edge=0, bm=su, at=(-.52, -.1, Z + .012))  # wireless
slab_bm(.22, .17, .012, r=.01, edge=.003, bm=st, at=(-.5, -.1, Z + .02))
sticker(lb, .2, .087, (-.5, -.1, Z + .0324), (168, 856, 552, 1024))
taken.append((-.52, -.1, .19, .14))
cyl_bm(.1, .03, 32, edge=.006, bm=st, at=(.02, -.06, Z)); taken.append((.02, -.06, .13, .13))  # clock cell
for i in range(12):  # power stage: a row of chokes feeding each chip
    x = -.76 + (i % 6) * .115 if i < 6 else .13 + (i % 6) * .115
    chip(x, .93, .09, .09, .034, CHOKE(i % 4))
    slab_bm(.05, .05, .01, r=.004, edge=.002, seg=2, bm=bm, at=(x, 1.03, Z))
    taken.append((x, 1.03, .04, .04))
for x, y, k in ((-.02, .62, 1), (-.02, .4, 2), (1.05, .62, 3), (1.08, .36, 1), (-.98, .66, 2), (1.36, .3, 0)):
    chip(x, y, .15, .15, face=CHIP(k))
rnd = random.Random(5)
n = 0
while n < 230:  # the small parts, wherever nothing else stands
    x, y = rnd.uniform(-1.6, 1.6), rnd.uniform(-.25, 1.08)
    if any(abs(x - a) < w and abs(y - b) < d for a, b, w, d in taken):
        continue
    turn = rnd.random() < .5
    k = rnd.choice([1, 1, 1, 2])
    for i in range(rnd.choice([1, 1, 2, 4])):
        px, py = (x + i * .03 * k, y) if turn else (x, y + i * .03 * k)
        w, d = (.013 * k, .024 * k) if turn else (.024 * k, .013 * k)
        box_bm(w, d, .009 * k, at=(px, py, Z), bm=bm if rnd.random() < .6 else pl)
        for s in (-1, 1):
            box_bm(w if turn else d * .5, d * .28 if turn else d, .0096 * k, at=(px + (0 if turn else s * w / 2), py + (s * d / 2 if turn else 0), Z), bm=st)
        n += 1
for x, y in ((-.9, .3), (.95, .85), (-.3, .2), (.12, 1.05), (1.2, .1)):  # connectors
    slab_bm(.14, .05, .034, r=.004, edge=.002, seg=2, bm=pl, at=(x, y, Z))
sb, sl = bmesh.new(), bmesh.new()
MOUNT = [(-1.55, 1.06), (1.55, 1.06), (-1.58, -.22), (1.58, -.22), (0, .22), (1.45, -.1)]
screws(sb, sl, MOUNT, .03, Z)
ports, dark = bmesh.new(), bmesh.new()
for sx, row in PORTS.items():
    for kind, y, w, h in row:
        z = PZ - .075
        x0, x1 = W / 2 - .062, W / 2 - .3
        xm, dx = sx * (x0 + x1) / 2, x0 - x1
        if kind == 'jack':
            slab_bm(dx, w * 1.5, h * 1.4, r=.006, edge=.003, seg=2, bm=bm, at=(xm - sx * .02, y, z - h * .7))
            lathe = [(sx * x0, y + (w * .5) * math.cos(a), z + (w * .5) * math.sin(a)) for a in (2 * math.pi * i / 20 for i in range(20))]
            tube_bm(lathe, .006, 6, bm=go, closed=True)
            continue
        t = .008
        for oz in (-h / 2 - t, h / 2):
            box_bm(dx, w + 2 * t, t, at=(xm, y, z + oz), bm=ports)
        for oy in (-1, 1):
            box_bm(dx, t, h, at=(xm, y + oy * (w / 2 + t / 2), z - h / 2), bm=ports)
        box_bm(.01, w, h, at=(sx * x1, y, z - h / 2), bm=dark)
        if kind != 'lan':  # the tongue and its contacts
            box_bm(dx * .8, w * .8, h * .26, at=(xm - sx * .01, y, z - h * .13), bm=dark)
            for k in range(4):
                box_bm(dx * .5, w * .07, .002, at=(xm, y + (k - 1.5) * w * .19, z + h * .13), bm=go)
parts += [P('chips', bm, 'chip', board), P('subs', pl, 'plastic', board), P('sub', su, 'sub', board), P('dies', die, 'die', board), P('metal', st, 'steel', board),
          P('gold', go, 'gold', board), P('ports', ports, 'shield', board), P('inside', dark, 'dark', board),
          P('scr', sb, 'steel', board), P('slot', sl, 'dark', board), add('_label', lb, M['label'], board, smooth=False)]
join(parts, 'BoardMesh')

# --- Cooling -------------------------------------------------------------------
cool = empty('Cooling', root, (0, 0, .115))
bm = bmesh.new()
for off in (0, .085):
    path = smooth_path([(-1.45, 1.08 - off, .012), (-1.12, 1.06 - off, .012), (-.86, .86 - off, .012), (-.52, .57 - off * .8, .012), (0, .52 - off * .8, .012), (.42, .57 - off * .8, .012), (.84, .86 - off, .012), (1.12, 1.06 - off, .012), (1.45, 1.08 - off, .012)], 10)
    tube_bm(path, .038, 12, bm=bm, flat=.42)
for x, s in ((-.52, .36), (.42, .46)):
    slab_bm(s, s * .92, .016, r=.03, edge=.005, bm=bm, at=(x, .52, -.014))
parts = [P('pipes', bm, 'copper', cool, tile=.3)]
bm, sl, spr = bmesh.new(), bmesh.new(), bmesh.new()
for x, s in ((-.52, .36), (.42, .46)):  # sprung arms at the corners of each plate
    for sx in (-1, 1):
        for sy in (-1, 1):
            ax, ay = x + sx * (s / 2 + .05), .52 + sy * (s / 2 + .02)
            tube_bm([(x + sx * s * .42, .52 + sy * s * .36, .0), (ax, ay, .0)], .024, 6, bm=bm, flat=.3)
            screws(bm, sl, [(ax, ay)], .032, .016)
            tube_bm([(ax + .024 * math.cos(a), ay + .024 * math.sin(a), -.006 + .022 * i / 18) for i, a in enumerate(2 * math.pi * k / 6 for k in range(19))], .0045, 5, bm=spr)
parts += [P('arms', bm, 'steel', cool), P('spring', spr, 'gold', cool)]
bm = bmesh.new()
FX, FY = 1.17, .6
for sx in (-1, 1):
    for i in range(46):  # the fin stack behind the exhaust
        box_bm(.0045, .15, .064, at=(sx * FX - .36 + i * .016, 1.13, -.022), bm=bm)
    for z in (-.024, .042):
        box_bm(.74, .15, .003, at=(sx * FX, 1.13, z), bm=bm)
parts.append(P('fins', bm, 'steel', cool, smooth=False))
bm, lids = bmesh.new(), bmesh.new()
points = []
for sx in (-1, 1):  # blowers: a scroll wall, a floor, and a lid with a mouth
    n = 48
    c = (sx * FX, FY, 0)
    lathe_bm([(.4, -.032), (.425, -.032), (.425, .034), (.4, .034), (.4, -.032)], n, bm=bm, at=c)
    cyl_bm(.42, .005, n, bm=bm, at=(sx * FX, FY, -.036))
    lathe_bm([(.29, .034), (.3, .041), (.43, .041), (.436, .036), (.3, .034), (.29, .034)], n, bm=lids, at=c)
    slab_bm(.72, .16, .006, r=.01, edge=.002, bm=lids, at=(sx * FX, 1.0, .035))
    for a in (.6, 2.5, 4.1, 5.3):
        px, py = sx * FX + .455 * math.cos(a), FY + .455 * math.sin(a)
        cyl_bm(.04, .03, 16, edge=.004, bm=lids, at=(px, py, -.02))
        points.append((px, py))
sb = bmesh.new()
screws(sb, sl, points, .026, .01)
w1, w2 = bmesh.new(), bmesh.new()
for sx in (-1, 1):  # fan leads, down to the connectors
    for i in range(4):
        o = i * .017
        tube_bm(smooth_path([(sx * (FX - .4), .4 - o, -.01), (sx * (FX - .5), .32 - o, .004), (sx * (FX - .4), .16 - o, .0), (sx * (FX - .24), .1 - o, -.02)], 6), .0075, 6, bm=w2 if i == 0 else w1)
parts += [P('house', bm, 'chip', cool), P('lids', lids, 'case', cool, tile=.35), P('scr', sb, 'steel', cool), P('slot', sl, 'dark', cool), P('wire', w1, 'wire', cool), P('wired', w2, 'red', cool)]
join(parts, 'CoolingMesh')
for name, sx in (('FanL', -1), ('FanR', 1)):
    f = empty(name, cool, (sx * FX, FY, 0))
    bm = bmesh.new()
    lathe_bm([(0, .03), (.1, .03), (.128, .024), (.135, .01), (.135, -.024), (0, -.024)], 32, bm=bm)
    lathe_bm([(.36, -.012), (.372, -.012), (.372, -.004), (.36, -.004), (.36, -.012)], 40, bm=bm)
    N = 41
    for i in range(N):
        a = 2 * math.pi * i / N
        A = []
        for r, da in ((.125, 0), (.17, .1), (.23, .21), (.3, .29), (.372, .31)):
            t = a + da * sx
            A.append(Vector((r * math.cos(t), r * math.sin(t), 0)))
        for side in (0, 1):
            lo = [bm.verts.new(p + Vector((0, 0, -.02))) for p in A]
            hi = [bm.verts.new(p + Vector((0, 0, .02 if k < 3 else .027))) for k, p in enumerate(A)]
            for k in range(4):
                q = (lo[k], lo[k + 1], hi[k + 1], hi[k])
                bm.faces.new(q if side == 0 else tuple(reversed(q)))
    me = bpy.data.meshes.new(name + 'Mesh')
    bm.to_mesh(me); bm.free()
    me.materials.append(M['fan'])
    o = bpy.data.objects.new(name + 'Mesh', me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = f
    box_uv(o)
    lb = bmesh.new()
    uv = lb.loops.layers.uv.new('UVMap')
    ring = [lb.verts.new((.088 * math.cos(t), .088 * math.sin(t), .0306)) for t in (2 * math.pi * i / 32 for i in range(32))]
    for l in lb.faces.new(ring).loops:
        l[uv].uv = ((84 + l.vert.co.x / .088 * 82) / 1024, 1 - (940 - l.vert.co.y / .088 * 82) / 1024)
    join([o, add('_sticker', lb, M['label'], f, smooth=False)], name + 'Mesh')

# --- Deck ------------------------------------------------------------------------
deck = empty('Deck', root, (0, 0, .1))
top = P('top', slab_bm(W, D, .085, r=.13, edge=.022, eseg=3), 'deck', deck, tile=.42)
KY = .28
bpy.context.view_layer.update()
cut(top, slab('_cut', SPAN_X + .05, SPAN_Y + .05, .2, None, None, (0, KY, .155), r=.05, edge=0))
cut(top, slab('_cut', 1.08, .66, .2, None, None, (-.08, -.8, .18), r=.05, edge=0))
cut(top, slab('_cut', .2, .1, .2, None, None, (1.55, 1.02, .18), r=.03, edge=0))
cut(top, slab('_cut', .5, .06, .2, None, None, (0, -D / 2, .165), r=.028, edge=0))  # where a thumb opens it
parts = [top, P('pad', slab_bm(1.066, .646, .01, r=.045, edge=.003), 'pad', deck, (-.08, -.8, .077))]
rim = bmesh.new()
ring_bm(1.1, .68, .06, .013, .0022, bm=rim, at=(-.08, -.8, .0848))
ring_bm(SPAN_X + .066, SPAN_Y + .066, .056, .009, .0016, bm=rim, at=(0, KY, .0848))
ring_bm(.212, .112, .034, .008, .002, bm=rim, at=(1.55, 1.02, .0848))
parts.append(P('rim', rim, 'steel', deck))
parts.append(P('power', slab_bm(.186, .086, .012, r=.024, edge=.004), 'key', deck, (1.55, 1.02, .073)))
for l in parts[-1].data.uv_layers['UVMap'].data:
    l.uv = (0, 0)  # a blank corner of the legends
floor = add('_floor', slab_bm(SPAN_X + .05, SPAN_Y + .05, .002, r=.05, edge=0), M['under'], deck, (0, KY, .0555))
planar_uv(floor, -SPAN_X / 2, -SPAN_Y / 2, SPAN_X, SPAN_Y)
parts.append(floor)
bm = bmesh.new()
for i in range(58):  # the vent line above the keyboard
    slab_bm(.026, .1, .003, r=.012, edge=0, seg=3, bm=bm, at=(-1.52 + i * .05, 1.02, .0845))
parts.append(P('grille', bm, 'dark', deck))
bm = bmesh.new()
for i in range(3):
    slab_bm(.045, .014, .002, r=.006, edge=0, bm=bm, at=(1.4 + i * .075, -1.215, .0848))
slab_bm(.05, .008, .002, r=.004, edge=0, bm=bm, at=(1.55, 1.02, .0852))
parts.append(P('led', bm, 'glow', deck))
join(parts, 'DeckMesh')


def key_bm(k, bm=None):
    """A cap with sloped sides and a shallow dish for the fingertip."""
    bm = bm or bmesh.new()
    x, y, w, h = k['x'], k['y'], k['w'], k['h']
    rows = []
    dish = .0045 if w < .4 else .002
    for ins, z in ((0, 0), (.004, .027), (.0065, .0325), (.012, .034), (.034, .034 - dish * .7)):
        rows.append([bm.verts.new((px + x, py + y, z)) for px, py in outline(w - 2 * ins, h - 2 * ins, max(.018 - ins * .4, .004), 3)])
    n = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if w < .4:
        c = bm.verts.new((x, y, .034 - dish))
        for i in range(n):
            bm.faces.new((rows[-1][i], rows[-1][(i + 1) % n], c))
    else:
        bm.faces.new(rows[-1])
    bm.faces.new(list(reversed(rows[0])))
    return bm


bm = bmesh.new()
for k in KEYS:
    if k['label'] not in NAME:
        key_bm(k, bm)
keys = add('Keys', bm, M['key'], deck, (0, KY, .06))
planar_uv(keys, -SPAN_X / 2, -SPAN_Y / 2, SPAN_X, SPAN_Y)
name_keys = {}
for k in KEYS:
    if k['label'] in NAME:
        m = M['key'].copy()
        m.name = 'Key_' + k['label']
        o = add('Key_' + k['label'], key_bm(k), m, deck, (0, KY, .06))
        planar_uv(o, -SPAN_X / 2, -SPAN_Y / 2, SPAN_X, SPAN_Y)
        # A lit skirt under the cap: the backlight that escapes around it.
        g = M['glow'].copy()
        g.name = 'Halo_' + k['label']
        h = slab('Halo_' + k['label'], k['w'] + .018, k['h'] + .018, .004, g, deck, (k['x'], KY + k['y'], .0585), r=.02, edge=0)
        name_keys[k['label']] = (o, m, g)

# --- Lid ---------------------------------------------------------------------------
HINGE = (0, 1.2, .185)
OPEN = 108
lid = empty('Lid', root, HINGE)
# Built lying shut, then rotated open about the hinge. Local -y runs to the
# front edge, local z=0 is the screen side.
LD = D - .06
panel = P('panel', slab_bm(W, LD, .062, r=.13, edge=.018, eseg=3), 'lid', lid, (0, -LD / 2, 0), tile=.8)
bez = P('bezel', slab_bm(W - .06, D - .12, .004, r=.105, edge=0), 'glass', lid, (0, -LD / 2, -.0025))
SW, SH = 3.36, 1.89
scr = add('_screen', slab_bm(SW, SH, .001, r=.012, edge=0), M['screen'], lid, (0, -LD / 2 - .1, -.0038), smooth=False)
uv = scr.data.uv_layers.new(name='UVMap')
for l in scr.data.loops:
    c = scr.data.vertices[l.vertex_index].co
    uv.data[l.index].uv = ((c.x + SW / 2) / SW, (-c.y + SH / 2) / SH)
gasket = bmesh.new()  # a rubber lip all round, and pads that meet the deck
ring_bm(W - .03, LD - .03, .118, .016, .009, bm=gasket, at=(0, -LD / 2, -.009))
CAM = -LD + .092
rings, lens, led = bmesh.new(), bmesh.new(), bmesh.new()
lathe_bm([(.02, -.0026), (.022, -.0046), (.028, -.0046), (.03, -.0026)], 24, bm=rings, at=(0, CAM, 0))
cyl_bm(.02, .0012, 24, bm=lens, at=(0, CAM, -.0044))
cyl_bm(.0045, .001, 10, bm=led, at=(.075, CAM, -.0036))
for x in (-.2, .2):  # microphones
    for i in range(3):
        cyl_bm(.0055, .001, 10, bm=lens, at=(x + (i - 1) * .02, CAM, -.0034))
bar, cap = bmesh.new(), bmesh.new()
for sx in (-1, 1):  # hinge: knuckles on a steel pin, and the arm into the lid
    c = sx * 1.02
    tube_bm([(c - .3, 0, 0), (c + .3, 0, 0)], .03, 14, bm=cap)
    for i in range(5):
        x = c - .232 + i * .116
        P0, P1 = (x - .052, 0, 0), (x + .052, 0, 0)
        tube_bm([P0, (x - .046, 0, 0), (x + .046, 0, 0), P1], [.038, .044, .044, .038], 18, bm=bar)
    slab_bm(.5, .14, .012, r=.02, edge=.003, bm=bar, at=(c, -.08, -.012))
    for x in (c - .17, c + .17):
        cyl_bm(.018, .003, 14, bm=cap, at=(x, -.105, -.0145))
join([panel, bez, scr, P('gasket', gasket, 'rubber', lid), P('camring', rings, 'steel', lid), P('lens', lens, 'die', lid), P('camled', led, 'glow', lid),
      P('bar', bar, 'dark', lid), P('pin', cap, 'steel', lid)], 'LidMesh')
lid.rotation_euler = (math.radians(-OPEN), 0, 0)
bpy.context.view_layer.update()

# --- Look --------------------------------------------------------------------------
s = cycles((1280, 960), 96 if MODE == 'still' else 48)
area('Key', (-2.6, 1.6, 5.2), (0, 0, .2), (4.6, 1.6), 190, (.93, .95, 1))
area('Rim', (4.6, 3.4, 2.2), (0, .3, .5), (.7, 3.6), 210, (.56, .62, 1))
area('Edge', (-4.8, .4, 1.5), (0, 0, .3), (.5, 3.4), 75, (.62, .68, 1))
area('Front', (1.4, -5, 2.6), (0, 0, .4), (3.4, 1), 34, (.9, .92, 1))
area('Inner', (-5.2, -4.6, 3.2), (0, .3, -.4), (1.6, 1.2), 125, (.86, .89, 1))

s.render.film_transparent = True
for m in (M['screen'], M['glass']):
    m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .2
cam = camera((0, -10, 5), (0, 0, 0), 28)
LAYERS = {n: bpy.data.objects[n] for n in SHOTS['explode']}
REST = {n: o.location.z for n, o in LAYERS.items()}
FPS = 60


def pose(shot):
    cam.location = shot['from']
    cam.data.angle = math.radians(shot['fov'])
    aim(cam, shot['to'])


def mix(a, b, t):
    out = {k: [x + (y - x) * t for x, y in zip(a[k], b[k])] for k in ('from', 'to')}
    out['fov'] = a['fov'] + (b['fov'] - a['fov']) * t
    return out


def light_key(label, amount, press=0.0):
    o, m, g = name_keys[label]
    m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .5 + amount * 3
    g.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = amount * 3.2
    o.location.z = .06 - .016 * press


def explode(t):
    for n, o in LAYERS.items():
        o.location.z = REST[n] + SHOTS['explode'][n] * t


def screen(v):
    M['screen'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.25 * v


def size(shot, h):
    s.render.resolution_y = h
    s.render.resolution_x = round(h * shot['aspect'] / 2) * 2


def smooth(t):
    t = max(0, min(1, t))
    return t * t * t * (t * (6 * t - 15) + 10)


class Film:
    """The opening. First the way in, see chip.py; `t` is negative until the
    camera is there. A drop of liquid metal hangs in the dark, tightens and
    bursts. Time all but stops while the camera swings round the pieces; then
    they pour into the shape of a laptop, and the metal runs off the real one.
    Lengths are in seconds."""
    END = 4.3
    LEAD = 2.75
    BURST, GATHER, SOLID, DRAIN = 1.05, 2.15, 3.12, 3.2

    def __init__(self, name):
        self.hero = name == 'hero'
        self.b = SHOTS[name]
        rnd = random.Random(5)
        bpy.context.view_layer.update()
        self.mid = Vector((0, .1, .95))
        # Where the metal ends up: a skin just off everything the camera sees.
        skin = []
        dg = bpy.context.evaluated_depsgraph_get()
        eye = Vector(self.b['from'])
        step = .083
        def sheet(m, w, d, off):
            nx, ny = int(w / step), int(d / step)
            for i in range(nx + 1):
                for j in range(ny + 1):
                    jx, jy = rnd.uniform(-.06, .06) * step, rnd.uniform(-.06, .06) * step
                    if i in (0, nx): jx = 0
                    if j in (0, ny): jy = 0
                    skin.append(m @ Vector((-w / 2 + w * i / nx + jx, -d / 2 + d * j / ny + jy, off)))
        lid_m = lid.matrix_world
        sheet(Matrix.Translation((0, 0, .1)), W - .06, D - .06, 0)
        sheet(lid_m @ Matrix.Translation((0, -LD / 2, .0)), W - .06, LD - .04, .0)
        for i in range(44):  # the front edge and the sides, seen from low down
            skin.append(Vector((-W / 2 + .04 + (W - .08) * i / 43, -D / 2 + .03, -.02)))
        n = len(skin)
        self.n = n
        me = bpy.data.meshes.new('Liquid')
        me.vertices.add(n)
        me.attributes.new('size', 'FLOAT', 'POINT')
        self.me = me
        self.o = bpy.data.objects.new('Liquid', me)
        bpy.context.scene.collection.objects.link(self.o)
        self.nodes()
        order = list(range(n)); rnd.shuffle(order)
        self.p = []
        for i in range(n):
            # In the drop: an even ball. Then outwards, a few much further.
            v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
            rr = rnd.random() ** (1 / 3)
            far = 1.0 + 3.4 * rnd.random() ** 1.3
            big = rnd.random() ** 7
            home = skin[order[i]]
            wait = .3 * rnd.random() + .1 * (home.z / 2.6)
            self.p.append((v, rr, far, .018 + .075 * rnd.random() ** 2.6 + .13 * big, home, wait, rnd.uniform(0, 6.28), rnd.uniform(.75, 1.3)))
        import numpy as np
        self.np = np
        self.dirs = np.array([p[0] for p in self.p]); self.rr = np.array([p[1] for p in self.p])
        self.far = np.array([p[2] for p in self.p]); self.r = np.array([p[3] for p in self.p])
        self.home = np.array([p[4] for p in self.p]); self.wait = np.array([p[5] for p in self.p])
        self.ph = np.array([p[6] for p in self.p]); self.var = np.array([p[7] for p in self.p])
        # A few directions the metal reaches out in before it goes.
        sp = np.array([Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() for _ in range(46)])
        self.spike = np.max(self.dirs @ sp.T, axis=1)
        # Those same directions become arms when it bursts: a run of metal
        # from the middle out, thinning, rather than a cloud of beads.
        arm = np.clip((self.spike - .86) / .14, 0, 1)
        pull = np.array([sp[k] for k in np.argmax(self.dirs @ sp.T, axis=1)])
        lean = self.dirs + (pull - self.dirs) * (arm ** .5 * .86)[:, None]
        self.out_dir = lean / np.linalg.norm(lean, axis=1)[:, None]
        long = np.array([.7 + 1.1 * rnd.random() for _ in sp])[np.argmax(self.dirs @ sp.T, axis=1)]
        self.far = np.where(arm > .12, 3.4 * long * self.rr ** 2.2, self.far)
        self.r = np.where(arm > .12, .036 + .1 * (1 - self.rr) + .06 * (self.rr > .98) + .5 * np.maximum(0, self.r - .07), self.r)
        self.core = area('Core', self.mid + Vector((0, 0, 0)), self.mid + Vector((0, -1, 0)), (.1, .1), 0, (1, .55, .25)).data
        c = bpy.data.lights.new('Heart', 'POINT'); c.color = (1, .5, .22); c.shadow_soft_size = .18
        h = bpy.data.objects.new('Heart', c); h.location = self.mid; bpy.context.scene.collection.objects.link(h)
        self.heart = c
        self.studio = [(o.data, o.data.energy) for o in bpy.data.objects if o.type == 'LIGHT' and o.name not in ('Core', 'Heart')]
        self.world()
        self.real = [o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'Liquid']
        self.still_part(0)
        bpy.context.view_layer.update()
        self.dive = Dive(cam.matrix_world.copy(), not self.hero)

    def nodes(self):
        """Points to a skin: overlapping balls melt into one surface."""
        g = bpy.data.node_groups.new('Liquid', 'GeometryNodeTree')
        g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
        g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
        N, L = g.nodes, g.links
        i, o = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
        size_ = N.new('GeometryNodeInputNamedAttribute'); size_.data_type = 'FLOAT'; size_.inputs['Name'].default_value = 'size'
        pts = N.new('GeometryNodeMeshToPoints'); L.new(i.outputs[0], pts.inputs['Mesh']); L.new(size_.outputs['Attribute'], pts.inputs['Radius'])
        vol = N.new('GeometryNodePointsToVolume'); L.new(pts.outputs[0], vol.inputs['Points']); L.new(size_.outputs['Attribute'], vol.inputs['Radius'])
        for s_ in vol.inputs:
            if s_.name == 'Resolution Mode': s_.default_value = 'Size'
            if s_.name == 'Voxel Size': s_.default_value = .026 if MODE.startswith('story') else .019
        mesh = N.new('GeometryNodeVolumeToMesh'); L.new(vol.outputs[0], mesh.inputs['Volume']); mesh.inputs['Threshold'].default_value = .12
        self.voxels = [s_ for s_ in vol.inputs if s_.name == 'Voxel Size'][0]
        # Relax it, so necks between drops pull thin the way a liquid's do.
        pos = N.new('GeometryNodeInputPosition')
        blur = N.new('GeometryNodeBlurAttribute'); blur.data_type = 'FLOAT_VECTOR'
        blur.inputs['Iterations'].default_value = 7
        self.blur = blur.inputs['Iterations']
        L.new(pos.outputs[0], [s_ for s_ in blur.inputs if s_.enabled and s_.name == 'Value'][0])
        sp = N.new('GeometryNodeSetPosition'); L.new(mesh.outputs[0], sp.inputs['Geometry'])
        L.new([s_ for s_ in blur.outputs if s_.enabled][0], sp.inputs['Position'])
        sh = N.new('GeometryNodeSetShadeSmooth'); L.new(sp.outputs[0], sh.inputs[0])
        m = N.new('GeometryNodeSetMaterial')
        chrome = mat('Metal', (.86, .87, .95), 1, .035)
        b = chrome.node_tree.nodes['Principled BSDF']
        b.inputs['Thin Film Thickness'].default_value = 420
        b.inputs['Thin Film IOR'].default_value = 1.6
        m.inputs['Material'].default_value = chrome
        L.new(sh.outputs[0], m.inputs[0]); L.new(m.outputs[0], o.inputs[0])
        mod = self.o.modifiers.new('Skin', 'NODES'); mod.node_group = g

    def world(self):
        """Something for the metal to reflect: long coloured lights in a dark
        room. Gone by the time the real laptop is out."""
        w = bpy.context.scene.world.node_tree
        N, L = w.nodes, w.links
        bg = N['Background']
        co = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); L.new(co.outputs['Generated'], mp.inputs[0])
        self.spin = mp.inputs['Rotation']
        out = None
        for at, width, tone, k in (((.2, -.4, .88), .13, (1, .96, .9), 7), ((-.93, .25, .1), .17, (.09, .13, 1), 8), ((.94, .3, -.05), .13, (1, .13, .015), 8),
                                   ((.1, .55, -.82), .17, (.4, .02, .75), 2.6), ((-.45, -.8, .35), .045, (.75, .85, 1), 6), ((.6, -.75, -.3), .06, (.02, .4, .95), 3)):
            d = N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; L.new(mp.outputs[0], d.inputs[0]); d.inputs[1].default_value = Vector(at).normalized()
            r = N.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHERSTEP'; L.new(d.outputs['Value'], r.inputs[0])
            r.inputs[1].default_value = 1 - width * 1.9; r.inputs[2].default_value = 1 - width * .35
            c = N.new('ShaderNodeVectorMath'); c.operation = 'SCALE'; c.inputs[0].default_value = tone
            q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = k; L.new(r.outputs[0], q.inputs[0]); L.new(q.outputs[0], c.inputs['Scale'])
            if out:
                a = N.new('ShaderNodeVectorMath'); L.new(out, a.inputs[0]); L.new(c.outputs[0], a.inputs[1]); out = a.outputs[0]
            else:
                out = c.outputs[0]
        lamp = N.new('ShaderNodeBackground'); L.new(out, lamp.inputs[0]); self.glare = lamp.inputs[1]
        add_ = N.new('ShaderNodeAddShader'); L.new(bg.outputs[0], add_.inputs[0]); L.new(lamp.outputs[0], add_.inputs[1])
        L.new(add_.outputs[0], next(n for n in N if n.type == 'OUTPUT_WORLD').inputs[0])

    def liquid(self, t):
        np = self.np
        # Drop.
        beat = 1 + .035 * math.sin(t * 7.5)
        tight = smooth((t - .55) / .45)
        R = .62 * beat * (1 - .2 * tight) * (.55 + .45 * smooth((t + .25) / .7))
        d = self.dirs
        wob = .1 * (np.sin(d[:, 0] * 3.1 + t * 5.2) * np.cos(d[:, 2] * 2.6 - t * 4.1) + .6 * np.sin(d[:, 1] * 4.3 + t * 6.3))
        spikes = np.clip((self.spike - .95) / .05, 0, 1) ** 2 * tight * (.85 + .3 * math.sin(t * 26))
        ball = d * (self.rr * R * (1 + wob + spikes))[:, None]
        # Out, fast, and then hardly moving at all.
        u = max(0, t - self.BURST)
        out = 1 - math.exp(-u * 7.5)
        reach = self.far * (out + u * .09)
        swirl = u * .16
        c, s_ = math.cos(swirl), math.sin(swirl)
        q = self.out_dir * (self.rr * R + reach)[:, None]
        flung = np.stack([q[:, 0] * c - q[:, 1] * s_, q[:, 0] * s_ + q[:, 1] * c, q[:, 2] * .82], 1)
        k = smooth(u / .06)
        at = ball * (1 - k) + flung * k + np.array(self.mid)
        # Home, on a curl.
        g = np.clip((t - self.GATHER - self.wait) / (self.SOLID - self.GATHER - .42), 0, 1)
        e = np.where(g < .5, 4 * g ** 3, 1 - (2 - 2 * g) ** 3 / 2)
        a = (1 - e) * 0 + np.sin(e * math.pi) * 1.15 * self.var
        way = at + (self.home - at) * e[:, None]
        rel = way - np.array(self.mid)
        ca, sa = np.cos(a), np.sin(a)
        curl = np.stack([rel[:, 0] * ca - rel[:, 1] * sa, rel[:, 0] * sa + rel[:, 1] * ca, rel[:, 2]], 1) + np.array(self.mid)
        # In the drop the balls are fat enough to be one body.
        size_ = (.2 * (1 - out) + self.r * out) * (1 - e) + .105 * e
        # Off again, from the top down, and it falls as it thins.
        top = 1 - self.home[:, 2] / 2.7
        f = np.clip((t - self.DRAIN - top * .3 - .05 * np.sin(self.ph + self.home[:, 0] * 5)) / .34, 0, 1)
        curl[:, 2] -= f ** 2 * .5
        curl[:, 1] -= f ** 2 * .1
        size_ = size_ * (1 - f) ** 1.2
        size_[size_ < .012] = 0
        self.me.vertices.foreach_set('co', curl.astype('f').ravel())
        self.me.attributes['size'].data.foreach_set('value', size_.astype('f'))
        self.me.update()
        self.o.hide_render = bool(size_.max() < .012)
        self.blur.default_value = round(24 - 12 * tight) if t < self.BURST else 8 if t < self.SOLID - .22 else round(8 + 26 * smooth((t - self.SOLID + .22) / .2))

    def still_part(self, t):
        """Everything that is not metal: camera, lamps, the machine itself."""
        z = self.b['aspect'] < 1
        shut = 1 - smooth((t - 2.0) / 1.85)
        a = SHOTS[('hero' if self.hero else 'tall')]
        # Round the burst: a slow start, a long swing, then into the last shot.
        to, eye = Vector(a['to']), Vector(a['from'])
        near = 7.4 if not z else 9.6
        drift = max(0, t) ** 2 if t < .5 else t - .25
        ang = -1.15 + .22 * drift + 1.35 * smooth((t - self.BURST + .1) / 1.5)
        lift = .75 - .1 * drift + 1.5 * smooth((t - self.BURST) / 1.6)
        push = 1 - .13 * smooth(t / 1.05) + .34 * (1 - math.exp(-max(0, t - self.BURST) * 5))
        orbit = self.mid + Vector((math.sin(ang) * near * push, -math.cos(ang) * near * push, lift))
        cam.location = eye.lerp(orbit, shut)
        cam.data.angle = math.radians(a['fov'] + ((30 if not z else 38) - a['fov']) * shut)
        aim(cam, to.lerp(self.mid, shut))
        e = cam.rotation_euler
        cam.rotation_euler = (e[0], e[1], e[2])
        cam.rotation_euler.rotate_axis('Z', .16 * math.sin(math.pi * smooth((t - .9) / 1.9)))
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = (cam.location - to.lerp(self.mid, shut)).length
        cam.data.dof.aperture_fstop = 1.1 + 60 * (1 - shut) ** 3
        up = smooth((t - self.SOLID + .3) / .7)
        for d, w in self.studio:
            d.energy = w * (.25 + .75 * up)
        self.glare.default_value = (1 - smooth((t - 3.25) / .6)) * (.16 + .46 * smooth((t + .9) / 1.1))
        self.spin.default_value = (0, 0, t * .5 + 1.2 * smooth((t - 2.6) / .9))
        flash = math.exp(-max(0, t - self.BURST) * 6) if t >= self.BURST else .12 * smooth((t - .6) / .45)
        self.heart.energy = 900 * flash
        screen(smooth((t - 3.5) / .4))
        for i, ch in enumerate(NAME):
            light_key(ch, smooth((t - 3.5 - i * .035) / .14))
        lit = .1 + .9 * smooth((t - 3.35) / .5)
        M['under'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .16 * lit
        M['glow'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3 * lit
        for o in self.real:
            o.hide_render = t < self.SOLID - .03

    def frame(self, f):
        t = f / FPS - self.LEAD
        self.liquid(t)
        # The way in is fast enough to need blur, and blur needs the camera on
        # either side of the frame.
        fast = f / FPS < 3.6
        s.render.use_motion_blur = fast
        s.render.motion_blur_shutter = .35
        cam.animation_data_clear()
        cam.data.animation_data_clear()
        for g in ((f - 1, f + 1, f) if fast else (f,)):
            self.still_part(g / FPS - self.LEAD)
            far = self.dive.frame(g / FPS, cam)
            if fast:
                cam.keyframe_insert('location', frame=g)
                cam.keyframe_insert('rotation_euler', frame=g)
                cam.data.keyframe_insert('lens', frame=g)
        s.frame_set(f)
        self.dive.dress(f / FPS, far, cam)
        self.o.hide_render = self.o.hide_render or f / FPS < 1.45


if MODE == 'preview':
    s.cycles.samples = 24
    for c in NAME:
        light_key(c, 1)
    for n, e in (('hero', 0), ('open', 1), ('tall', 0)):
        size(SHOTS[n], 540 if n != 'tall' else 800); pose(SHOTS[n]); explode(e)
        still(os.path.join(OUT, f'pv-{n}.png'))

if MODE == 'close':  # details, for checking the model
    s.cycles.samples = 32
    for c in NAME:
        light_key(c, 1)
    size(SHOTS['hero'], 900)
    for i, (at, to, fov, e) in enumerate((((-3.6, -1.6, 1.5), (-1.5, .1, .15), 24, 0), ((-1.2, -3.6, 2.4), (-.2, -.1, .1), 26, 0),
                                          ((-2.6, -2.6, 2.6), (-.1, .4, -1.0), 26, 1), ((-2.4, -3.2, .8), (0, .2, -2.0), 30, 1))):
        pose(dict(zip(('from', 'to', 'fov'), (at, to, fov)))); explode(e)
        if i > 1:
            for n in ('Lid', 'Deck') + (('Cooling', 'Board') if i == 3 else ()):
                LAYERS[n].location.z += 9
        still(os.path.join(OUT, f'pv-c{i}.png'))

if MODE == 'final':
    for c in NAME:
        light_key(c, 1)
    s.cycles.samples = 256
    for n, e in (('hero', 0), ('open', 1), ('tall', 0)):
        size(SHOTS[n], 1440 if n != 'tall' else 1600); pose(SHOTS[n]); explode(e)
        still(os.path.join(OUT, f'laptop-{n}.png'))
    export(os.path.join(OUT, 'laptop.glb'))

if MODE.startswith(('intro', 'story')):
    # intro:NAME:START:END, so two Blenders can share the frames.
    # story:NAME draws a few small ones to look at.
    kind, n, *span = MODE.split(':')
    film = Film(n)
    s.cycles.samples = 40 if kind == 'intro' else 20
    s.cycles.max_bounces = 5
    size(SHOTS[n], (1440 if n == 'hero' else 1920) if kind == 'intro' else (450 if n == 'hero' else 640))
    folder = os.path.join(OUT, f'{kind}-{n}')
    os.makedirs(folder, exist_ok=True)
    frames = range(int(span[0]), int(span[1])) if span else (8, 26, 40, 50, 58, 66, 74, 82, 90, 100, 112, 124, 136, 148, 160, 170, 180, 192, 205, 226, 232)
    for f in frames:
        film.frame(f)
        still(os.path.join(folder, f'{f:04d}.png'))
