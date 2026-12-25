"""The desktop on /lab: an NZXT H6 Flow and what is in it. No logos.

    blender -b -P scripts/blender/pc.py -- TEX_DIR OUT_DIR preview|final

One unit is one decimetre. You look through the side glass (-y); the front of
the case is on the right (+x). Every part that can be pulled out is an empty,
and src/lib/pc-parts.ts says where each one goes.
"""
import os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

TEX, OUT, MODE = sys.argv[sys.argv.index('--') + 1:][:3]
os.makedirs(OUT, exist_ok=True)
reset()
random.seed(6)

M = {
    'Case': mat('Case', (.022, .022, .026), .6, .42),
    'Dark': mat('Dark', (.012, .012, .015), .2, .6),
    'Pcb': mat('Pcb', (.02, .021, .026), .1, .5),
    'Sink': mat('Sink', (.07, .072, .082), .85, .36),
    'Alu': mat('Alu', (.5, .51, .54), .95, .3),
    'Gold': mat('Gold', (.75, .5, .2), .95, .32),
    'Fan': mat('Fan', (.035, .036, .043), 0, .42),
    'Slot': mat('Slot', (.045, .046, .055), 0, .45),
    'Led': mat('Led', (.5, .54, .9), 0, .4, emit=(.223, .275, 1), strength=5),
    'Glass': mat('Glass', (.5, .54, .62), 0, .06, alpha=.07),
}
M['Glass'].surface_render_method = 'BLENDED'

groups = {}
bits = {}


def group(name, loc=(0, 0, 0)):
    groups[name] = empty(name, loc=loc)
    bits[name] = {}


def S(g, m, bm, M4=None):
    """Drop a shape into a group; same material in a group is one mesh."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('tmp')
    bm.to_mesh(me)
    bm.free()
    if M4:
        me.transform(M4)
    into = bits[g].setdefault(m, bmesh.new())
    into.from_mesh(me)
    bpy.data.meshes.remove(me)


T = Matrix.Translation
RX = lambda a: Matrix.Rotation(math.radians(a), 4, 'X')
RZ = lambda a: Matrix.Rotation(math.radians(a), 4, 'Z')
# Lays something built on the floor against the motherboard tray, facing us.
WALL = RX(90)


def on_board(g, m, x, z, w, h, d, r=.02, edge=.012, y=.345, **k):
    """A block on the board: w across, h up, d toward the viewer."""
    S(g, m, slab_bm(w, h, d, r=r, edge=edge, seg=3, **k), T((x, y, z)) @ WALL)


# ---- fans ------------------------------------------------------------------

def fan_frame(size, depth):
    bm = bmesh.new()
    n, r = 40, size / 2 - .04
    ring = lambda rad: [(rad * math.cos(2 * math.pi * i / n), rad * math.sin(2 * math.pi * i / n)) for i in range(n)]
    sq = []
    for x, y in ring(1):
        k = min(size / 2 / max(abs(x), abs(y), 1e-6), size * .655)
        sq.append((x * k, y * k))
    rows = [[bm.verts.new((x, y, z)) for x, y in pts] for pts, z in
            ((sq, 0), (sq, depth), (ring(r + .015), depth), (ring(r), depth - .03), (ring(r), .03), (ring(r + .015), 0))]
    rows.append(rows[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    return bm


def struts(size):
    bm = bmesh.new()
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        r = size / 2 - .03
        tube_bm([(math.cos(a) * .15, math.sin(a) * .15, .02), (math.cos(a + .25) * r, math.sin(a + .25) * r, .02)], .014, 5, bm)
    cyl_bm(size * .16, .05, 24, .01, bm=bm)
    return bm


rotors = {}


def rotor(size, blades, depth):
    key = (size, blades, depth)
    if key in rotors:
        return rotors[key]
    bm = bmesh.new()
    hub, tip = size * .17, size / 2 - .055
    lathe_bm([(0, depth), (hub * .82, depth), (hub, depth - .025), (hub, .06), (0, .06)], 28, bm)
    for b in range(blades):
        a0 = 2 * math.pi * b / blades
        rows = []
        for i in range(7):
            f = i / 6
            r = hub * .95 + (tip - hub * .95) * f
            sweep = a0 + .42 * f * f
            half = (2 * math.pi / blades) * (.47 - .04 * f)
            row = []
            for s in (-1, -.35, .35, 1):
                an = sweep + half * s
                z = depth / 2 + .02 + s * (.085 - .03 * f) + .012 * (1 - s * s)
                row.append((r * math.cos(an), r * math.sin(an), z))
            rows.append(row)
        for off in (0, -.012):
            V = [[bm.verts.new((x, y, z + off)) for x, y, z in row] for row in rows]
            for p, q in zip(V, V[1:]):
                for k in range(3):
                    f_ = (p[k], p[k + 1], q[k + 1], q[k])
                    bm.faces.new(f_ if off == 0 else tuple(reversed(f_)))
    me = bpy.data.meshes.new(f'Rotor{len(rotors)}')
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.materials.append(M['Fan'])
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(40))
    rotors[key] = me
    return me


fans = 0


def fan(g, size, depth, M4, blades=9, ring=True, frame=True):
    """A fan whose air side is local +z at M4."""
    global fans
    if frame:
        S(g, 'Fan', fan_frame(size, depth), M4)
        S(g, 'Fan', struts(size), M4)
    if ring:
        r = size / 2 - .055
        S(g, 'Led', tube_bm([(r * math.cos(2 * math.pi * i / 48), r * math.sin(2 * math.pi * i / 48), depth) for i in range(48)], .012, 6, closed=True), M4)
    e = empty(f'Fan_{fans}', groups[g])
    e.matrix_local = M4
    o = bpy.data.objects.new(f'Fan_{fans}_Rotor', rotor(size, blades, depth))
    bpy.context.scene.collection.objects.link(o)
    o.parent = e
    o.rotation_euler.z = random.random() * 6
    fans += 1


# ---- the case --------------------------------------------------------------

group('Case')
PLAN = [(-2.07, -1.43), (2.07, -1.43), (2.07, -.38), (1.15, .6), (1.15, 1.43), (-2.07, 1.43)]


def plate(g, m, pts, z, t, edge=.02):
    S(g, m, plate_bm(pts, t, edge), T((0, 0, z)) @ RX(-90))


plate('Case', 'Case', PLAN, .2, .1)
plate('Case', 'Case', PLAN, 4.42, .1)
# Rear wall, tray, back of the hidden chamber, the angled wall behind the fans.
S('Case', 'Case', box_bm(.05, 2.86, 4.15, (-2.045, 0, .24)))
S('Case', 'Dark', box_bm(3.1, .03, 4.15, (-.45, .46, .24)))
S('Case', 'Case', box_bm(3.2, .05, 4.15, (-.45, 1.4, .24)))
S('Case', 'Dark', box_bm(1.4, .03, 4.15, (0, 0, 0)), T((1.6, .06, .24)) @ RZ(-45))
# The posts the glass meets.
S('Case', 'Case', box_bm(.06, .06, 4.15, (-2.03, -1.4, .24)))
S('Case', 'Case', box_bm(.05, .08, 4.15, (2.04, -.42, .24)))
for x in (-1.7, 1.7):
    for y in (-1.1, 1.1):
        if x < 0 or y < 0:
            S('Case', 'Dark', cyl_bm(.17, .15, 24, .02, at=(x, y, 0)))
# Expansion covers and the tray's cable holes.
for i in range(7):
    S('Case', 'Sink', box_bm(.02, .9, .13, (-2.01, -.35, .74 + i * .2)))
for z in (1.0, 2.1, 3.2):
    S('Case', 'Slot', slab_bm(.16, .62, .02, r=.08, edge=.004), T((.72, .44, z)) @ WALL)
# Bottom grille.
for i in range(26):
    S('Case', 'Dark', box_bm(.03, 1.5, .012, (-1.75 + i * .13, -.55, .25)))
# Power button light on the front edge of the base.
S('Case', 'Led', cyl_bm(.018, .012, 16), T((1.78, -1.43, .2)) @ RX(90))
# Three fans in the angled corner, blowing at the board.
for z in (.88, 2.08, 3.28):
    fan('Case', 1.2, .25, T((1.52, -.0, z)) @ RZ(-45) @ RX(90))

group('Glass')
S('Glass', 'Glass', slab_bm(4.06, 4.12, .04, r=.03, edge=.008, seg=2), T((0, -1.4, 2.31)) @ WALL)
group('Front')
S('Front', 'Glass', slab_bm(.98, 4.12, .04, r=.03, edge=.008, seg=2), T((2.03, -.91, 2.31)) @ RZ(90) @ WALL)

# ---- motherboard -----------------------------------------------------------

group('Board')
bx, bz = -.73, 2.245
on_board('Board', 'Pcb', bx, bz, 2.44, 3.05, .03, r=.03, edge=.004, y=.4)
CPU = (-.86, 2.86)
Y = .37
# Heatsinks round the socket, finned.
for x, z, w, h, d in ((-1.5, 2.92, .5, 1.25, .42), (-.95, 3.56, .95, .3, .34)):
    on_board('Board', 'Sink', x, z, w, h, d, r=.05, edge=.03, y=Y)
    for i in range(5):
        if h > w:
            on_board('Board', 'Dark', x, z - h / 2 + .2 + i * .2, w * .9, .025, .01, y=Y - d + .004)
        else:
            on_board('Board', 'Dark', x - w / 2 + .16 + i * .16, z, .025, h * .85, .01, y=Y - d + .004)
on_board('Board', 'Case', -1.82, 3.0, .26, 1.45, .5, r=.04, edge=.03, y=Y)
on_board('Board', 'Led', -1.55, 3.42, .2, .02, .006, r=.005, edge=.001, y=Y - .42)
# Chipset and the big plate over the drives.
on_board('Board', 'Sink', .12, 1.08, .62, .62, .15, r=.05, edge=.025, y=Y)
on_board('Board', 'Sink', -.85, 1.02, 1.1, .24, .12, r=.04, edge=.02, y=Y)
on_board('Board', 'Led', .12, .9, .4, .018, .006, r=.005, edge=.001, y=Y - .15)
# Slots.
for x in (-.2, -.08, .04, .16):
    on_board('Board', 'Slot', x, 2.86, .06, 1.36, .07, r=.01, edge=.004, y=Y)
for z in (1.8, 1.34, .88):
    on_board('Board', 'Slot', -.95, z, .92, .075, .1, r=.01, edge=.004, y=Y)
    on_board('Board', 'Alu', -.95, z, .94, .015, .102, r=.004, edge=.001, y=Y)
# Socket.
on_board('Board', 'Slot', *CPU, .62, .62, .03, r=.02, edge=.004, y=Y)
on_board('Board', 'Alu', *CPU, .56, .56, .036, r=.02, edge=.004, y=Y)
on_board('Board', 'Slot', .4, 2.55, .11, .55, .13, r=.01, edge=.004, y=Y)
# Everything small.
for i in range(150):
    x, z = bx + random.uniform(-1.12, 1.15), bz + random.uniform(-1.42, 1.42)
    if abs(x - CPU[0]) < .42 and abs(z - CPU[1]) < .42:
        continue
    w, h = random.choice(((.03, .05), (.05, .03), (.09, .09), (.06, .12), (.04, .04)))
    on_board('Board', random.choice(('Slot', 'Slot', 'Sink', 'Alu')), x, z, w, h, random.uniform(.015, .05), r=.004, edge=0, y=Y)
for i in range(6):
    S('Board', 'Alu', cyl_bm(.035, .1, 14, .008), T((-1.2 + i * .1, Y, 2.3)) @ WALL)
# The two power cables that are always in the picture.
for k in range(8):
    dz = (k - 3.5) * .065
    S('Board', 'Dark', tube_bm(smooth_path([(.42, .25, 2.55 + dz), (.52, .1, 2.55 + dz), (.68, .2, 2.4 + dz * .8), (.72, .45, 2.3 + dz * .7)], 5), .026, 7))

group('Cpu', loc=(CPU[0], Y - .036, CPU[1]))
G = lambda g: Matrix.Translation(groups[g].location).inverted()
base = lambda g: T(groups[g].location)
S('Cpu', 'Pcb', slab_bm(.4, .4, .012, r=.01, edge=.002, seg=2), WALL)
S('Cpu', 'Gold', slab_bm(.37, .37, .004, r=.005, edge=0, seg=2), T((0, .004, 0)) @ WALL)
# The lid: a square with bites out of the sides.
lid = [(.17, -.17), (.17, -.1), (.135, -.08), (.135, .08), (.17, .1), (.17, .17), (.09, .17), (.07, .14), (-.07, .14), (-.09, .17),
       (-.17, .17), (-.17, .1), (-.135, .08), (-.135, -.08), (-.17, -.1), (-.17, -.17), (-.09, -.17), (-.07, -.14), (.07, -.14), (.09, -.17)]
S('Cpu', 'Alu', plate_bm(lid, .035, .006), T((0, -.03, 0)))

group('Ram')
for x in (-.08, .16):
    on_board('Ram', 'Pcb', x, 2.86, .016, 1.33, .3, r=.004, edge=.001, y=Y - .03)
    on_board('Ram', 'Sink', x, 2.86, .055, 1.34, .27, r=.015, edge=.01, y=Y - .07)
    on_board('Ram', 'Dark', x, 2.86, .06, .8, .16, r=.012, edge=.006, y=Y - .12)
    on_board('Ram', 'Led', x, 2.86, .04, 1.3, .035, r=.012, edge=.008, y=Y - .335)

group('Ssd')
on_board('Ssd', 'Pcb', -.95, 2.12, .8, .22, .012, r=.008, edge=.002, y=Y - .03)
for x, w in ((-1.2, .15), (-.98, .15), (-.76, .13)):
    on_board('Ssd', 'Slot', x, 2.12, w, .16, .016, r=.006, edge=.002, y=Y - .042)
on_board('Ssd', 'Gold', -1.33, 2.12, .035, .19, .014, r=.002, edge=0, y=Y - .029)

# ---- cooler ----------------------------------------------------------------

group('Cooler')
S('Cooler', 'Sink', slab_bm(.6, .6, .1, r=.08, edge=.02), T((CPU[0], Y - .07, CPU[1])) @ WALL)
S('Cooler', 'Case', slab_bm(.68, .68, .36, r=.14, edge=.05, seg=6), T((CPU[0], Y - .17, CPU[1])) @ WALL)
S('Cooler', 'Dark', cyl_bm(.27, .012, 40, .004), T((CPU[0], Y - .53, CPU[1])) @ WALL)
S('Cooler', 'Led', tube_bm([(CPU[0] + .285 * math.cos(a), Y - .533, CPU[1] + .285 * math.sin(a)) for a in (2 * math.pi * i / 56 for i in range(56))], .012, 6, closed=True))
ry = -.52
S('Cooler', 'Case', slab_bm(3.94, 1.2, .05, r=.05, edge=.01), T((0, ry, 4.08)))
S('Cooler', 'Dark', slab_bm(3.7, 1.14, .18, r=.02, edge=.01), T((0, ry, 4.12)))
S('Cooler', 'Case', slab_bm(3.94, 1.2, .05, r=.05, edge=.01), T((0, ry, 4.3)))
for i in range(60):
    S('Cooler', 'Sink', box_bm(.012, 1.16, .17, (-1.8 + i * .061, ry, 4.12)))
for x in (-1.22, 0, 1.22):
    fan('Cooler', 1.2, .25, T((x, ry, 4.08)) @ RX(180))
for s, xr in ((-.1, 1.62), (.1, 1.4)):
    path = smooth_path([(CPU[0] + .33, Y - .3, CPU[1] + s), (CPU[0] + .62, Y - .42, CPU[1] + s * .9), (.45 + s, -.42, 3.2), (1.2 + s, -.62, 3.35), (xr + .14, -.5 - s, 3.75), (xr + .2, -.5 - s, 4.1)], 9)
    S('Cooler', 'Dark', tube_bm(path, .062, 12))
    S('Cooler', 'Alu', cyl_bm(.075, .06, 18, .01), T((CPU[0] + .33, Y - .3, CPU[1] + s)) @ Matrix.Rotation(math.radians(90), 4, 'Y'))

# ---- graphics card ---------------------------------------------------------
# Its origin is its middle, so it can turn over to show the fans.

group('Gpu', loc=(-.42, -.5, 1.5))
W, D, H = 2.96, 1.22, .62
bodyout = [(-W / 2, -H / 2 + .1), (-W / 2 + .1, -H / 2), (W / 2 - .28, -H / 2), (W / 2, -H / 2 + .2), (W / 2, H / 2 - .06), (W / 2 - .06, H / 2), (-W / 2 + .06, H / 2), (-W / 2, H / 2 - .06)]
S('Gpu', 'Sink', plate_bm(bodyout, D, .03))
# Fins showing through the open middle, a brushed spine, the light line.
S('Gpu', 'Case', plate_bm([(-W / 2 + .04, -.17), (W / 2 - .06, -.17), (W / 2 - .06, .17), (-W / 2 + .04, .17)], .03, .01), T((0, -D / 2 - .008, 0)))
for i in range(70):
    S('Gpu', 'Alu', box_bm(.01, .02, .2, (-W / 2 + .2 + i * .036, -D / 2 - .02, -.13)))
S('Gpu', 'Alu', plate_bm([(-.62, .1), (1.2, .1), (1.28, .15), (-.62, .15)], .02, .004), T((0, -D / 2 - .025, 0)))
S('Gpu', 'Led', plate_bm([(-W / 2 + .14, .2), (W / 2 - .22, .2), (W / 2 - .18, .226), (-W / 2 + .14, .226)], .03, .004), T((0, -D / 2 - .004, 0)))
S('Gpu', 'Led', plate_bm([(-W / 2 + .14, -.215), (.2, -.215), (.24, -.192), (-W / 2 + .14, -.192)], .03, .004), T((0, -D / 2 - .004, 0)))
S('Gpu', 'Case', slab_bm(W - .1, D - .08, .03, r=.05, edge=.01), T((0, 0, H / 2 - .005)))
for i in range(9):
    S('Gpu', 'Dark', slab_bm(.05, .6, .01, r=.02, edge=.002, seg=2), T((.75 + i * .075, 0, H / 2 + .022)) @ RZ(-18))
for x in (-.96, 0, .96):
    S('Gpu', 'Dark', cyl_bm(.5, .012, 40, .004), T((x, 0, -H / 2 + .004)) @ RX(180))
    S('Gpu', 'Led', tube_bm([(x + .485 * math.cos(a), .485 * math.sin(a), -H / 2 - .008) for a in (2 * math.pi * i / 48 for i in range(48))], .009, 5, closed=True))
    fan('Gpu', 1.0, .14, T((x, 0, -H / 2 + .055)) @ RX(180), blades=11, ring=False, frame=False)
S('Gpu', 'Pcb', box_bm(1.9, .32, .02, (-.4, .72, .27)))
S('Gpu', 'Gold', box_bm(.86, .07, .024, (-.53, .86, .268)))
S('Gpu', 'Alu', box_bm(.03, 1.25, .6, (-W / 2 - .06, .02, -.3)))
S('Gpu', 'Slot', box_bm(.24, .1, .12, (.62, -D / 2 + .02, .24)))
for k in range(6):
    S('Gpu', 'Dark', tube_bm(smooth_path([(.52 + k * .036, -D / 2 - .02, .3), (.54 + k * .036, -D / 2 - .12, .42), (.75 + k * .03, -D / 2 + .1, .62), (1.0 + k * .02, .4, .75), (1.12, .93, .8)], 5), .019, 6))

# ---- floor fans ------------------------------------------------------------

group('Fans')
for x in (-1.0, .45):
    fan('Fans', 1.4, .25, T((x, -.55, .26)), blades=7)

for g, by in bits.items():
    for m, bm in by.items():
        me = bpy.data.meshes.new(f'{g}_{m}')
        bm.to_mesh(me)
        bm.free()
        me.materials.append(M[m])
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(32))
        o = bpy.data.objects.new(f'{g}_{m}', me)
        bpy.context.scene.collection.objects.link(o)
        o.parent = groups[g]

export(os.path.join(OUT, 'pc.glb'))
if MODE == 'preview':
    s = cycles((1440, 960), 48, transparent=False)
    s.view_settings.view_transform = 'AgX'
    area('Key', (-2.5, -7, 7), (0, 0, 2.2), (4, 2), 700, (.93, .95, 1))
    area('Rim', (6, 1.5, 5), (0, 0, 2.4), (1, 4), 420, (.56, .62, 1))
    area('Fill', (3, -8, 1.5), (0, 0, 2), (3, 2), 160)
    area('In', (0, -.9, 4.0), (0, 0, 0), (3, .4), 22, (.6, .66, 1))
    slab('_floor', 40, 40, .01, mat('_floor', (.006, .006, .008), 0, .35), loc=(0, 0, -.02), r=.1)
    camera((3.7, -10.2, 3.7), (.05, 0, 2.15), 28)
    still(os.path.join(OUT, 'pv-pc.png'))
    OPEN = dict(Glass=(-.0, -30, 0), Front=(30, 0, 0), Cooler=(0, -.7, 1.55), Cpu=(0, -1.6, .1), Ram=(.55, -1.9, .1), Ssd=(-1.7, -2.6, -.3), Gpu=(.6, -3.2, -.35), Fans=(-.2, -2.6, -.9))
    for g, d in OPEN.items():
        groups[g].location += Vector(d)
    groups['Gpu'].rotation_euler.x = math.radians(-78)
    camera((4.4, -14.5, 4.6), (.05, -1, 2.1), 30)
    still(os.path.join(OUT, 'pv-pc-open.png'))
