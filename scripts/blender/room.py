"""The off-the-clock room: six corners, two Berktans. Metres, z up.

  blender -b -P scripts/blender/room.py -- TEX_DIR OUT_DIR preview|final

Everything that never moves is one mesh, `Static`, with its light baked into
room-light.png on a second UV set. Whatever moves is a named node the web scene
picks up; it is lit there. Characters are rigid parts on joints, posed by
inverse kinematics in the browser, so there is no armature.
"""
import os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from letters import electric

TEX, OUT, MODE = sys.argv[sys.argv.index('--') + 1:][:3]
T = lambda n: os.path.join(TEX, n)
reset()
R = random.Random(11)

M = {}
def c(name, rgb, rough=.7, metal=0.0, **k):
    M[name] = mat(name, rgb, metal, rough, **k)
c('Oak', (1, 1, 1), .5, image=T('oak.png'))
c('Wall', (.58, .5, .4), .9); c('Trim', (.75, .7, .62), .7)
c('Plinth', (.018, .018, .024), .5); c('CourtRed', (.3, .055, .055), .85); c('CourtGreen', (.07, .16, .115), .85)
c('White', (.8, .8, .8), .6); c('Steel', (.45, .46, .5), .35, .9); c('Black', (.015, .015, .018), .5)
c('Walnut', (.17, .075, .035), .45); c('Pine', (.5, .3, .15), .6); c('Cloth', (.02, .2, .13), .95)
c('Tolex', (.03, .028, .032), .8); c('Grille', (.12, .1, .09), .9); c('Rug', (.25, .05, .08), 1); c('RugB', (.55, .42, .3), 1)
c('Leaf', (.05, .2, .06), .7); c('Clay', (.5, .2, .1), .8); c('Blue', (.03, .13, .4), .6); c('Orange', (.8, .19, .03), .6)
c('Cream', (.7, .6, .45), .7); c('Teal', (.03, .25, .26), .7); c('Plum', (.16, .04, .16), .7); c('Mustard', (.55, .32, .05), .7)
c('LampOn', (1, .8, .55), .5, emit=(1, .72, .42), strength=9); c('FloodOn', (1, 1, 1), .5, emit=(.85, .9, 1), strength=14)
c('Glow', (.224, .274, 1), .4, emit=(.224, .274, 1), strength=4)
c('Skin', (.74, .47, .345), .62); c('Hair', (.035, .02, .014), .75); c('Red', (.52, .012, .018), .85); c('BlueTee', (.02, .17, .52), .85)
c('Denim', (.018, .02, .032), .9); c('Shorts', (.1, .085, .075), .9); c('Eye', (.008, .006, .006), .15); c('Lip', (.45, .15, .13), .6)
c('Sole', (.75, .75, .73), .7); c('Cherry', (.13, .004, .012), .12, .25); c('Binding', (.8, .74, .6), .4); c('Rosewood', (.05, .022, .014), .5)
c('Pearl', (.75, .78, .85), .2, .2); c('Chrome', (.6, .61, .65), .2, 1); c('Pink', (.8, .16, .32), .8); c('Spruce', (.62, .34, .12), .35)
c('Rubber', (.55, .015, .02), .8); c('Ball', (.62, .17, .045), .75); c('Pcb', (.012, .11, .07), .4); c('Gold', (.7, .47, .16), .35, .9); c('Solder', (.5, .52, .56), .25, 1)
c('LedOff', (.12, .13, .3), .2); c('Screen', (.01, .01, .014), .15); c('Leather', (.05, .03, .022), .55)

static = []
def S(name, bm, m, loc=(0, 0, 0), rot=0, smooth=True):
    o = add('_' + name, bm, M[m], None, loc, smooth)
    o.rotation_euler.z = rot
    static.append(o)
    return o

def lines(bm, segs, r, seg=6):
    for a, b in segs:
        tube_bm([a, b], r, seg, bm=bm)
    return bm

# --- Platform, walls, court ------------------------------------------------------
X0, X1, XC, Y0, Y1, H = -5, 7, 1.6, -3, 3, 2.7
S('plinth', slab_bm(X1 - X0 + .3, Y1 - Y0 + .3, .3, r=.12, edge=.03), 'Plinth', ((X0 + X1) / 2, 0, -.33))
o = S('floor', box_bm(XC - X0, Y1 - Y0, .03, at=((X0 + XC) / 2, 0, -.03)), 'Oak', smooth=False)
uv = o.data.uv_layers.new(name='UVMap')
for l in o.data.loops:
    p = o.data.vertices[l.vertex_index].co
    uv.data[l.index].uv = (p.x / 2, p.y / 2)
S('court', box_bm(X1 - XC, Y1 - Y0, .03, at=((XC + X1) / 2, 0, -.03)), 'CourtGreen', smooth=False)
S('key', box_bm(1.9, 3.2, .004, at=(5.4, 1.4, 0)), 'CourtRed', smooth=False)
bm = bmesh.new()
for x, y, w, d in ((4.43, 1.4, .05, 3.2), (6.37, 1.4, .05, 3.2), (5.4, -.2, 1.99, .05), (4.3, -2.6, 5.2, .06)):
    box_bm(w, d, .003, at=(x, y, .0045), bm=bm)
for i in range(24):
    a0, a1 = math.pi + math.pi * i / 24, math.pi + math.pi * (i + 1) / 24
    q = [bm.verts.new((5.4 + r * math.cos(a), -.2 + r * math.sin(a), .0075)) for r, a in ((.7, a0), (.75, a0), (.75, a1), (.7, a1))]
    bm.faces.new(q)
bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.co.z > .0074], dist=1e-4)
for f in bm.faces: f.normal_update()
bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if len(f.verts) == 4 and f.normal.z < -.9 and f.calc_center_median().z > .006])
S('lines', bm, 'White', smooth=False)
S('back', box_bm(XC - X0 + .12, .12, H, at=((X0 + XC) / 2 - .06, Y1 + .06, 0)), 'Wall', smooth=False)
S('left', box_bm(.12, Y1 - Y0, H, at=(X0 - .06, 0, 0)), 'Wall', smooth=False)
bm = box_bm(XC - X0, .02, .1, at=((X0 + XC) / 2, Y1 - .01, 0)); box_bm(.02, Y1 - Y0, .1, at=(X0 + .01, 0, 0), bm=bm)
S('skirting', bm, 'Trim', smooth=False)
bm = bmesh.new()  # chain link behind the court
for x in (1.95, 3.6, 5.3, 6.95):
    tube_bm([(x, 2.93, 0), (x, 2.93, 2.55)], .03, 8, bm=bm)
for z in (.08, 2.5):
    tube_bm([(1.95, 2.93, z), (6.95, 2.93, z)], .018, 6, bm=bm)
S('posts', bm, 'Steel')
bm = bmesh.new()
w, h, s = 5.0, 2.42, .2
for k in range(-13, 26):
    for sgn in (1, -1):
        x0 = k * s
        pts = []
        for t in (0, 1):
            x = x0 + (h * t if sgn > 0 else h * (1 - t))
            pts.append((x, h * t))
        (xa, za), (xb, zb) = pts
        lo, hi = 0, w
        def clip(x):
            u = (x - xa) / (xb - xa)
            return x, za + (zb - za) * u
        if min(xa, xb) >= hi or max(xa, xb) <= lo:
            continue
        a = clip(min(max(xa, lo), hi)); b = clip(min(max(xb, lo), hi))
        tube_bm([(1.95 + a[0], 2.93, .08 + a[1]), (1.95 + b[0], 2.93, .08 + b[1])], .0045, 3, bm=bm)
add('Fence', bm, M['Steel'], smooth=False)

# --- Hoop --------------------------------------------------------------------------
HX, HY, HZ = 5.4, 2.0, 2.2
bm = tube_bm(smooth_path([(HX, 2.78, 0), (HX, 2.78, 1.9), (HX, 2.7, 2.35), (HX, 2.36, 2.5)], 6), .055, 12)
S('pole', bm, 'Steel')
S('board', slab_bm(1.25, .035, .8, r=.012, edge=.006), 'White', (HX, 2.33, 2.1))
bm = bmesh.new()
for x, z, w, h in ((0, 2.13, 1.19, .03), (0, 2.85, 1.19, .03), (-.6, 2.13, .03, .75), (.6, 2.13, .03, .75), (0, 2.3, .4, .025), (0, 2.58, .4, .025), (-.19, 2.3, .025, .3), (.19, 2.3, .025, .3)):
    box_bm(w, .004, h, at=(HX + x, 2.311, z), bm=bm)
S('boardlines', bm, 'Orange', smooth=False)
ring = [(HX + .2 * math.cos(2 * math.pi * i / 32), HY + .1 + .2 * math.sin(2 * math.pi * i / 32), HZ) for i in range(32)]
bm = tube_bm(ring, .013, 8, closed=True); box_bm(.14, .06, .03, at=(HX, 2.29, HZ - .015), bm=bm)
S('rim', bm, 'Orange')
net = bmesh.new()
rows = [(.2, 0), (.175, -.08), (.15, -.16), (.13, -.24), (.125, -.32)]
for i in range(12):
    for sg in (1, -1):
        pts = []
        for k, (r, z) in enumerate(rows):
            a = 2 * math.pi * (i + sg * k * .5) / 12
            pts.append((r * math.cos(a), r * math.sin(a), z))
        tube_bm(pts, .0045, 4, bm=net)
add('Net', net, M['White'], None, (HX, HY + .1, HZ - .01))
S('floodpole', tube_bm([(6.75, 2.75, 0), (6.75, 2.75, 3.3)], .04, 10), 'Steel')
S('flood', slab_bm(.5, .1, .24, r=.03, edge=.01), 'Black', (6.6, 2.62, 3.2), rot=.5)
S('floodlamp', slab_bm(.44, .01, .18, r=.02, edge=0), 'FloodOn', (6.572, 2.566, 3.23), rot=.5)

# --- Guitar corner ------------------------------------------------------------------
def disc(r, h, m, at):
    S('disc', cyl_bm(r, h, 48, edge=min(h * .4, .01)), m, at)
disc(1.05, .012, 'Rug', (-3.5, 1.45, 0)); disc(.8, .014, 'RugB', (-3.5, 1.45, 0)); disc(.72, .016, 'Rug', (-3.5, 1.45, 0))
bm = bmesh.new()
for i in range(4):
    a = math.pi / 4 + i * math.pi / 2
    tube_bm([(.12 * math.cos(a), .12 * math.sin(a), .5), (.21 * math.cos(a), .21 * math.sin(a), 0)], .018, 8, bm=bm)
S('stoolleg', bm, 'Walnut', (-3.5, 1.5, .012)); S('stool', cyl_bm(.19, .06, 32, edge=.018), 'Leather', (-3.5, 1.5, .5))
S('amp', slab_bm(.78, .36, .66, r=.04, edge=.025), 'Tolex', (-2.35, 2.55, .04), rot=-.18)
S('ampgrille', slab_bm(.68, .02, .42, r=.02, edge=.004), 'Grille', (-2.383, 2.372, .09), rot=-.18)
S('amppanel', slab_bm(.68, .02, .09, r=.01, edge=.003), 'Cream', (-2.383, 2.372, .55), rot=-.18)
bm = bmesh.new()
for i in range(6):
    tube_bm([(-.25 + i * .1, 0, 0), (-.25 + i * .1, -.025, 0)], .016, 10, bm=bm)
S('ampknobs', bm, 'Black', (-2.385, 2.364, .595), rot=-.18)
add('AmpLight', slab_bm(.03, .012, .03, r=.012, edge=0), M['Glow'], None, (-2.075, 2.418, .58)).rotation_euler.z = -.18
S('ampfeet', box_bm(.7, .28, .04), 'Black', (-2.35, 2.55, 0), rot=-.18)
S('cable', tube_bm(smooth_path([(-2.6, 2.36, .6), (-2.75, 2.1, .1), (-2.9, 1.9, .02), (-2.7, 1.5, .02), (-3.1, 1.2, .02), (-3.35, 1.35, .03)], 8), .009, 6), 'Black')
S('hook', box_bm(.06, .08, .08), 'Walnut', (-4.25, 2.96, 2.17))
# pots
for x, y, k in ((-4.55, 2.5, 1.0), (1.2, 2.6, .8)):
    S('pot', lathe_bm([(0, 0), (.13 * k, 0), (.17 * k, .3 * k), (.19 * k, .32 * k), (.16 * k, .32 * k), (.15 * k, .27 * k), (0, .27 * k)], 28), 'Clay', (x, y, 0))
    bm = bmesh.new()
    for i in range(16):
        a, l = i * 2.4, k * R.uniform(.45, .8)
        lean = R.uniform(.15, .5)
        p = [Vector((math.cos(a) * lean * t * l * 1.1, math.sin(a) * lean * t * l * 1.1, .27 * k + l * (t - .35 * t * t * lean))) for t in (0, .3, .6, .85, 1)]
        side = Vector((-math.sin(a), math.cos(a), 0))
        ws = [.012, .05, .06, .035, .003]
        L = [bm.verts.new(q - side * w * k) for q, w in zip(p, ws)]; C = [bm.verts.new(q - Vector((0, 0, .02 * k))) for q in p]; RR = [bm.verts.new(q + side * w * k) for q, w in zip(p, ws)]
        for j in range(4):
            bm.faces.new((L[j], C[j], C[j + 1], L[j + 1])); bm.faces.new((C[j], RR[j], RR[j + 1], C[j + 1]))
    M['Leaf'].use_backface_culling = False
    S('leaf', bm, 'Leaf', (x, y, 0))
# framed prints: plain shapes, no artwork that belongs to anybody
for x, z, w, h, a, b in ((-3.35, 1.72, .5, .68, 'Plum', 'Mustard'), (-2.7, 1.86, .42, .42, 'Teal', 'Cream')):
    S('frame', slab_bm(w, .025, h, r=.006, edge=.003), 'Black', (x, 2.985, z - h / 2))
    S('print', box_bm(w - .05, .004, h - .05), a, (x, 2.97, z - h / 2 + .025), smooth=False)
    bm = bmesh.new()
    tube_bm([(0, 0, 0), (0, -.004, 0)], min(w, h) * .26, 32, bm=bm)
    S('sun', bm, b, (x, 2.968, z + .04))

# --- Shelf and television ---------------------------------------------------------------
SX, SY = -.5, 2.72
bm = bmesh.new()
for z in (.06, .46, .86):
    box_bm(2.1, .44, .035, at=(0, 0, z), bm=bm)
for x in (-1.035, -.36, .36, 1.035):
    box_bm(.035, .44, .83, at=(x, 0, .06), bm=bm)
box_bm(2.1, .015, .8, at=(0, .21, .07), bm=bm)
S('shelf', bm, 'Walnut', (SX, SY, 0), smooth=False)
bm = {k: bmesh.new() for k in ('Teal', 'Plum', 'Mustard', 'Cream', 'Red', 'Blue')}
for row, z in ((0, .095), (1, .495)):
    for bay in (-.697, 0, .697):
        x, lim = bay - .31, bay + (.3 if (row + bay) else .1)
        while x < lim:
            w, h = R.uniform(.025, .05), R.uniform(.22, .32)
            if R.random() < .92:
                box_bm(w * .94, .22, h, at=(x + w / 2, -.04, z), bm=bm[R.choice(list(bm))])
            x += w
for k, b in bm.items():
    S('books', b, k, (SX, SY, 0), smooth=False)
S('tv', slab_bm(.74, .4, .56, r=.05, edge=.03), 'Black', (SX - .62, SY - .01, .92))
S('tvfeet', box_bm(.5, .3, .03), 'Black', (SX - .62, SY, .895), smooth=False)
S('tvbezel', slab_bm(.6, .03, .47, r=.05, edge=.01), 'Tolex', (SX - .665, SY - .205, .965))
bm = bmesh.new()
for i in range(3):
    tube_bm([(0, 0, i * .07), (0, -.02, i * .07)], .017, 12, bm=bm)
S('tvknobs', bm, 'Chrome', (SX - .3, SY - .21, 1.22))
ant = lines(bmesh.new(), [((-.62, 0, 1.48), (-.85, .05, 1.85)), ((-.62, 0, 1.48), (-.42, .05, 1.88))], .006)
S('antenna', ant, 'Chrome', (SX, SY, 0))
scr = bmesh.new()
nx, ny = 14, 10
g = [[scr.verts.new(((i / nx - .5) * .52, -.028 * (1 - (2 * i / nx - 1) ** 2) * (1 - (2 * j / ny - 1) ** 2), (j / ny - .5) * .39)) for i in range(nx + 1)] for j in range(ny + 1)]
for j in range(ny):
    for i in range(nx):
        scr.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
tv = add('TvScreen', scr, M['Screen'], None, (SX - .665, SY - .222, 1.2))
uv = tv.data.uv_layers.new(name='UVMap')
for l in tv.data.loops:
    p = tv.data.vertices[l.vertex_index].co
    uv.data[l.index].uv = (p.x / .52 + .5, p.z / .39 + .5)
for i, k in enumerate(('Leather', 'Teal', 'Pink', 'Orange', 'Rubber', 'Black')):
    m = M[k].copy(); m.name = f'Box{i + 1}'
    add(f'Box{i + 1}', slab_bm(.095, .24, .34, r=.006, edge=.003, seg=2, eseg=1), m, None, (SX + .02 + i * .112, SY - .05, .896))
S('bookend', box_bm(.02, .2, .22, at=(.72, 0, 0)), 'Chrome', (SX, SY - .05, .896), smooth=False)

# --- Desk -------------------------------------------------------------------------------
DX, DY = -4.52, -1.15
S('desk', slab_bm(.86, 1.7, .045, r=.02, edge=.006), 'Pine', (DX, DY, .7))
bm = bmesh.new()
for x in (-.36, .36):
    for y in (-.78, .78):
        box_bm(.05, .05, .7, at=(x, y, 0), bm=bm)
S('desklegs', bm, 'Black', (DX, DY, 0), smooth=False)
S('mat', slab_bm(.6, .84, .006, r=.02, edge=0), 'Teal', (DX + .04, DY - .1, .745))
S('pegboard', slab_bm(.03, 1.3, .7, r=.01, edge=.004), 'Cream', (-4.985, DY, 1.05))
bm = bmesh.new()
for i, (y, l) in enumerate(((-.5, .22), (-.38, .18), (-.26, .24), (.1, .2), (.22, .16), (.42, .26))):
    limb_bm(l * .45, .013, .011, 8, bm=bm, at=(.045, y, .55)); tube_bm([(.045, y, .54 - l * .45), (.045, y, .54 - l)], .005, 6, bm=bm)
S('tools', bm, 'Rubber', (-5, DY, 1.05))
S('spool', lathe_bm([(0, 0), (.06, 0), (.06, .012), (.028, .012), (.028, .07), (.06, .07), (.06, .082), (0, .082)], 28), 'Blue', (DX + .02, DY + .62, .746))
S('solderwire', cyl_bm(.045, .054, 28), 'Solder', (DX + .02, DY + .62, .76))
S('lampbase', cyl_bm(.09, .025, 28, edge=.008), 'Black', (DX - .3, DY + .5, .745))
S('lamparm', tube_bm(smooth_path([(-.3, .5, .77), (-.34, .52, 1.05), (-.2, .4, 1.36), (.0, .1, 1.36)], 7), .011, 8), 'Black', (DX, DY, 0))
S('lamphead', lathe_bm([(.02, .1), (.05, .09), (.115, 0), (.105, 0), (.045, .08), (.0, .085)], 28), 'Mustard', (DX + .01, DY + .06, 1.27))
S('lampbulb', ball_bm(.035, sub=2), 'LampOn', (DX + .01, DY + .06, 1.3))
bm = bmesh.new()
for i in range(9):
    a = i / 9 * math.pi * 2 * 3
    pass
sp = [(.035 * math.cos(i * .7) * (1 - i / 70), .035 * math.sin(i * .7) * (1 - i / 70), .02 + i * .0032) for i in range(42)]
S('stand', tube_bm(sp, .004, 5), 'Chrome', (DX + .22, DY + .42, .75)); S('standbase', slab_bm(.12, .12, .02, r=.02, edge=.006), 'Black', (DX + .22, DY + .42, .746))
PB = empty('PcbRoot', None, (DX + .06, DY - .1, .775))
o1 = add('_pcb', slab_bm(.36, .5, .012, r=.015, edge=0), M['Pcb'], PB, smooth=False)
bm = bmesh.new()
pads = [(-.1, -.17), (.08, -.1), (-.06, 0), (.1, .06), (-.04, .15)]
for (x, y), (x2, y2) in zip(pads, pads[1:] + [(.1, .19)]):
    for a, b in (((x, y), (x, y2)), ((x, y2), (x2, y2))):
        if a != b:
            w, d = abs(a[0] - b[0]) + .008, abs(a[1] - b[1]) + .008
            box_bm(w, d, .0012, at=((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .012), bm=bm)
for x, y in pads:
    cyl_bm(.021, .002, 24, bm=bm, at=(x, y, .012))
o2 = add('_traces', bm, M['Gold'], PB, smooth=False)
bm = bmesh.new()
for x, y, w, d, h in ((.0, -.1, .07, .05, .016), (-.11, .06, .05, .09, .018), (.02, .1, .04, .03, .014), (.13, -.19, .03, .05, .02)):
    slab_bm(w, d, h, r=.004, edge=.002, seg=2, eseg=1, bm=bm, at=(x, y, .012))
for x, y in ((-.15, -.22), (.15, -.22), (-.15, .22), (.15, .22)):
    cyl_bm(.009, .004, 12, bm=bm, at=(x, y, .011))
o3 = add('_parts', bm, M['Black'], PB)
join([o1, o2, o3], 'Pcb')
for i, (x, y) in enumerate(pads):
    add(f'Joint{i + 1}', lathe_bm([(.018, 0), (.014, .006), (.007, .013), (.004, .022), (0, .024)], 18), M['Solder'], PB, (x, y, .0135))
led = M['LedOff'].copy(); led.name = 'Led'
add('Led', lathe_bm([(.02, 0), (.02, .03), (.017, .042), (.01, .05), (0, .052)], 22), led, PB, (.1, .19, .012))
iron = bmesh.new()  # tip at the origin, handle up z
lathe_bm([(0, 0), (.004, .02), (.006, .05), (.006, .11)], 12, bm=iron)
tip = add('_tip', iron, M['Chrome'])
hd = add('_hd', lathe_bm([(.012, .1), (.02, .115), (.017, .15), (.018, .24), (.012, .27), (0, .275)], 18), M['Blue'])
cb = add('_cb', tube_bm(smooth_path([(0, 0, .27), (.01, .01, .36), (.09, .05, .42), (.2, .16, .3), (.24, .3, .05)], 6), .006, 6), M['Black'])
join([tip, hd, cb], 'Iron').location = (DX + .22, DY + .42, .8)

# --- Pool table ------------------------------------------------------------------------------
PX, PY, PZ, PL, PW = -1.45, -1.3, .74, 2.1, 1.12
S('poolbed', slab_bm(PL + .3, PW + .3, .16, r=.09, edge=.02), 'Walnut', (PX, PY, PZ - .15))
S('poolcloth', slab_bm(PL, PW, .004, r=.01, edge=0), 'Cloth', (PX, PY, PZ + .008))
bm = bmesh.new()
for sy in (-1, 1):
    for sx in (-1, 1):
        slab_bm(PL / 2 - .13, .05, .035, r=.012, edge=.008, bm=bm, at=(sx * PL / 4, sy * (PW / 2 + .012), .01))
for sx in (-1, 1):
    slab_bm(.05, PW - .16, .035, r=.012, edge=.008, bm=bm, at=(sx * (PL / 2 + .012), 0, .01))
S('cushions', bm, 'Cloth', (PX, PY, PZ))
bm = bmesh.new()
for x in (-PL / 2, 0, PL / 2):
    for y in (-PW / 2, PW / 2):
        cyl_bm(.062 if x else .055, .005, 28, bm=bm, at=(x + .01 * (0 if not x else math.copysign(1, x)), y + math.copysign(.022, y), .0125))
S('pockets', bm, 'Black', (PX, PY, PZ))
bm = bmesh.new()
for x in (-.92, .92):
    for y in (-.45, .45):
        lathe_bm([(.05, 0), (.045, .05), (.06, .3), (.085, .6)], 16, bm=bm, at=(x, y, 0))
S('poollegs', bm, 'Walnut', (PX, PY, 0))
S('pendantcord', tube_bm([(PX, PY, 2.62), (PX, PY, 3.6)], .006, 6), 'Black')
S('pendant', lathe_bm([(.03, .2), (.06, .19), (.3, .02), (.31, 0), (.29, .0), (.05, .17), (0, .17)], 36), 'Teal', (PX, PY, 2.42))
S('pendantbulb', ball_bm(.06, sub=2), 'LampOn', (PX, PY, 2.47))
cue = lathe_bm([(0, 0), (.006, .001), (.006, .02), (.0075, .021), (.013, 1.0), (.015, 1.3), (0, 1.305)], 14)
add('Cue', cue, M['Pine'], None, (PX - 1.0, PY, PZ + .1))

# --- Table tennis ----------------------------------------------------------------------------------
TX, TY, TZ, TW, TL = 3.0, -1.15, .7, 1.25, 2.2
S('tt', slab_bm(TW, TL, .035, r=.01, edge=.004), 'Blue', (TX, TY, TZ - .035))
bm = bmesh.new()
for x, y, w, d in ((0, TL / 2 - .012, TW, .022), (0, -TL / 2 + .012, TW, .022), (TW / 2 - .012, 0, .022, TL), (-TW / 2 + .012, 0, .022, TL), (0, 0, .01, TL)):
    box_bm(w, d, .002, at=(x, y, 0), bm=bm)
S('ttlines', bm, 'White', (TX, TY, TZ), smooth=False)
bm = bmesh.new()
for x in (-.5, .5):
    for y in (-.75, .75):
        tube_bm([(x, y, 0), (x, y, TZ - .03)], .022, 10, bm=bm)
    tube_bm([(x, -.75, .15), (x, .75, .15)], .015, 8, bm=bm)
S('ttlegs', bm, 'Steel', (TX, TY, 0))
bm = lines(bmesh.new(), [((-.7, 0, 0), (-.7, 0, .13)), ((.7, 0, 0), (.7, 0, .13))], .01, 8)
S('ttposts', bm, 'Black', (TX, TY, TZ))
bm = lines(bmesh.new(), [((-.7, 0, k * .02 + .01), (.7, 0, k * .02 + .01)) for k in range(6)] + [((-.7 + k * .05, 0, 0), (-.7 + k * .05, 0, .12)) for k in range(29)], .0015, 3)
box_bm(1.4, .006, .014, at=(0, 0, .115), bm=bm)
add('TableNet', bm, M['White'], None, (TX, TY, TZ), False)
for name, m in (('PaddleA', 'Rubber'), ('PaddleB', 'Black')):
    oval = [(.085 * math.cos(2 * math.pi * i / 32), .095 * math.sin(2 * math.pi * i / 32)) for i in range(32)]
    a = add('_a', plate_bm(oval, .016, .003), M[m]); h = add('_h', slab_bm(.028, .022, .1, r=.008, edge=.004), M['Pine'], None, (0, 0, -.185))
    join([a, h], name).location = (TX, TY + (-1.2 if name == 'PaddleA' else 1.2), TZ + .2)

# --- Guitars ------------------------------------------------------------------------------------------
def acoustic():
    g = empty('Acoustic')
    body = closed_path([(-.27, 0), (-.25, .13), (-.15, .19), (-.03, .15), (.03, .125), (.12, .14), (.19, .1), (.21, 0), (.19, -.1), (.12, -.14), (.03, -.125), (-.03, -.15), (-.15, -.19), (-.25, -.13)], 5)
    p = [add('_s', plate_bm(body, .1, .006), M['Walnut']), add('_t', plate_bm(body, .004, .001), M['Spruce'], None, (0, -.0505, 0))]
    bl = bmesh.new(); tube_bm([(.07, -.0515, 0), (.07, -.0535, 0)], .05, 32, bm=bl); box_bm(.02, .012, .14, at=(-.12, -.058, -.07), bm=bl)
    p.append(add('_bl', bl, M['Black']))
    nk = plate_bm([(.1, .027), (.1, -.027), (.5, -.021), (.5, .021)], .022, .004); p.append(add('_n', nk, M['Rosewood'], None, (0, -.05, 0)))
    p.append(add('_h', plate_bm([(.5, .022), (.5, -.022), (.52, -.034), (.63, -.036), (.63, .036), (.52, .034)], .016, .003), M['Walnut'], None, (0, -.045, 0)))
    b = join(p, 'AcousticBody'); b.parent = g
    return g

ac = acoustic(); ac.location = (-4.25, 2.93, 1.62); ac.rotation_euler = (0, -math.pi / 2, 0)

# --- The two Berktans -------------------------------------------------------------------------------------
def person(P, tee, legs, shorts):
    root = empty(P)
    def J(name, parent, at): return empty(f'{P}_{name}', parent, at)
    def mesh(j, *parts):
        os_ = [add('_x', b, M[m]) for b, m in parts]
        o = join(os_, j.name + '_Mesh') if len(os_) > 1 else os_[0]
        o.name = j.name + '_Mesh'; o.parent = j
    hips = J('Hips', root, (0, 0, .74))
    mesh(hips, (loft_bm([(-.09, .07, .06), (-.07, .12, .09), (.0, .132, .098), (.06, .126, .092)], 24, power=2.4), legs))
    chest = J('Chest', hips, (0, 0, .03))
    mesh(chest, (loft_bm([(-.05, .137, .102), (-.03, .141, .105), (.1, .136, .1), (.24, .15, .102), (.33, .166, .1), (.385, .15, .088), (.415, .1, .07), (.43, .062, .056)], 28, power=2.5), tee),
         (loft_bm([(.4, .048, .047), (.5, .044, .044)], 16), 'Skin'))
    head = J('Head', chest, (0, -.005, .47)); head.scale = (1.2, 1.2, 1.2)
    sk = bmesh.new()
    bmesh.ops.create_uvsphere(sk, u_segments=28, v_segments=20, radius=1)
    for v in sk.verts:
        x, y, z = v.co
        jaw = 1 - .3 * max(0, -z) ** 1.3
        v.co = (x * .118 * jaw, y * .125 * (1 - .12 * max(0, -z)) - .012 * max(0, -y) * max(0, min(1, -z * 1.6)), .125 + z * .15)
    for s in (-1, 1):
        ball_bm(.026, (s * .117, .012, .118), (.45, .8, 1.15), 2, bm=sk)
    loft_bm([(.085, .015, .014, 0, -.124), (.098, .018, .017, 0, -.128), (.125, .011, .012, 0, -.122), (.15, .008, .008, 0, -.114)], 12, bm=sk)
    eye, br, lip = bmesh.new(), bmesh.new(), bmesh.new()
    for s in (-1, 1):
        ball_bm(.0155, (s * .044, -.113, .138), (.85, .5, 1.25), 2, bm=eye)
        tube_bm(smooth_path([(s * .02, -.123, .17), (s * .045, -.121, .179), (s * .07, -.105, .172)], 4), [.006] * 8 + [.003], 8, bm=br)
    tube_bm(smooth_path([(-.03, -.112, .058), (-.012, -.121, .05), (.012, -.121, .05), (.032, -.111, .06)], 4), [.002] + [.0045] * 11 + [.002], 8, bm=lip)
    # Curly hair: overlapping lumps, fused, falling over the forehead.
    hb = bmesh.new()
    rr = random.Random(5)
    n = 170
    for i in range(n):
        z = 1 - 1.55 * (i + .5) / n
        a = i * 2.39996
        q = math.sqrt(max(0, 1 - z * z))
        x, y = q * math.cos(a), q * math.sin(a)
        if z < .28 and y < -.25 and abs(x) < .78:
            continue
        if z < -.12 and y < .1:
            continue
        r = rr.uniform(.026, .04)
        ball_bm(r, (x * .132, y * .138 + .008, .155 + z * .135), sub=1, bm=hb)
    for i in range(15):  # fringe
        x = -.09 + .18 * i / 14
        ball_bm(rr.uniform(.022, .031), (x, -.128 + abs(x) * .28, .218 + rr.uniform(-.022, .014)), sub=1, bm=hb)
    hair = add('_hair', hb, M['Hair'])
    rm = hair.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = .0065
    sm = hair.modifiers.new('s', 'SMOOTH'); sm.iterations = 2; sm.factor = .5
    dc = hair.modifiers.new('d', 'DECIMATE'); dc.ratio = .22
    apply_mods(hair)
    if not hair.data.materials: hair.data.materials.append(M['Hair'])
    hair.data.shade_smooth()
    parts = [add('_x', b, M[m]) for b, m in ((sk, 'Skin'), (eye, 'Eye'), (br, 'Hair'), (lip, 'Lip'))]
    hm = join(parts, f'{P}_Head_Mesh'); hm.parent = head
    hj = J('Hair', head, (0, 0, 0)); hair.name = f'{P}_Hair_Mesh'; hair.parent = hj
    for s, side in ((1, 'L'), (-1, 'R')):
        arm = J('Arm' + side, chest, (s * .16, 0, .345))
        mesh(arm, (limb_bm(.25, .043, .035), 'Skin'), (loft_bm([(-.15, .06, .057), (-.145, .063, .06), (-.05, .06, .058), (0, .056, .055), (.026, .048, .047), (.045, .033, .032), (.053, .012, .012)], 18), tee))
        fore = J('Fore' + side, arm, (0, 0, -.25))
        mesh(fore, (limb_bm(.225, .036, .025), 'Skin'))
        hand = J('Hand' + side, fore, (0, 0, -.225))
        th = bmesh.new(); tube_bm(smooth_path([(-s * .0, -.018, -.02), (0, -.042, -.036), (0, -.05, -.062)], 4), [.012] * 8 + [.008], 8, bm=th)
        mesh(hand, (slab_bm(.026, .06, .072, r=.012, edge=.01, at=(0, 0, -.076)), 'Skin'), (th, 'Skin'))
        for k in range(4):  # fingers fan along y, curl about y
            f = J(f'F{k + 1}{side}', hand, (0, -.022 + k * .0148, -.07))
            mesh(f, (tube_bm(smooth_path([(0, 0, .006), (0, 0, -.028), (-s * .012, 0, -.05 + k * .003)], 4), [.0078] * 8 + [.005], 8), 'Skin'))
        thigh = J('Thigh' + side, hips, (s * .072, 0, -.03))
        shin_col = 'Skin' if shorts else legs
        if shorts:
            mesh(thigh, (limb_bm(.335, .062, .046), 'Skin'), (loft_bm([(-.25, .088, .086), (-.24, .089, .087), (-.05, .078, .08), (.03, .06, .065)], 20), legs))
        else:
            mesh(thigh, (limb_bm(.335, .076, .056), legs))
        shin = J('Shin' + side, thigh, (0, 0, -.335))
        mesh(shin, *([(limb_bm(.32, .047, .032), 'Skin'), (loft_bm([(-.33, .037, .037), (-.24, .038, .039)], 16), 'White')] if shorts else [(limb_bm(.32, .056, .046), legs)]))
        foot = J('Foot' + side, shin, (0, 0, -.32))
        mesh(foot, (loft_bm([(-.055, .042, .1, 0, -.04), (-.03, .046, .105, 0, -.04), (0, .042, .075, 0, -.012), (.035, .036, .04, 0, .008)], 20, power=2.6), 'Black' if not shorts else 'White'), (loft_bm([(-.075, .043, .105, 0, -.042), (-.052, .046, .108, 0, -.042)], 20, power=2.6), 'Sole'))
    return root

red = person('Red', 'Red', 'Denim', False)
red.location = (-3.5, 1.5, 0)
blu = person('Blue', 'BlueTee', 'Shorts', True)
blu.location = (5.3, -.75, 0)
gt = electric(M)
# The strap: up the back, over the left shoulder, down to the upper horn.
sb = bmesh.new()
path = smooth_path([(-.16, -.07, .02), (-.172, .02, .06), (-.115, .112, .15), (.0, .128, .25), (.075, .11, .34), (.1, .055, .405), (.103, 0, .425), (.1, -.055, .405), (.09, -.108, .33), (.06, -.13, .23), (.02, -.15, .16)], 6)
path = [Vector(p) for p in path]
rows = []
for k, pt in enumerate(path):
    tan = (path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]).normalized()
    top = max(0, (pt.z - .33) / .09)
    n = Vector((pt.x / .14 ** 2, pt.y / .1 ** 2, 0)).normalized() * (1 - min(1, top)) + Vector((.25, 0, 1)) * min(1, top)
    side = tan.cross(n).normalized() * .026
    n = side.cross(tan).normalized() * (1 if side.cross(tan).dot(n) > 0 else -1)
    rows.append([sb.verts.new(pt + side * a + n * b) for a, b in ((-1, 0), (1, 0), (1, .008), (-1, .008))])
for a, b in zip(rows, rows[1:]):
    for k in range(4):
        sb.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
bmesh.ops.recalc_face_normals(sb, faces=sb.faces[:])
strap = add('_strap', sb, M['Pink'])
strap.name = 'Red_Strap'; strap.parent = bpy.data.objects['Red_Chest']
bb = add('Basketball', ball_bm(.115, sub=4), M['Ball'], None, (5.0, -.95, .115))
seam = bmesh.new()
for rot in ((0, 0, 0), (math.pi / 2, 0, 0), (0, math.pi / 2, 0)):
    m = Matrix.Rotation(rot[0], 3, 'X') @ Matrix.Rotation(rot[1], 3, 'Y')
    tube_bm([m @ Vector((.1155 * math.cos(2 * math.pi * i / 40), .1155 * math.sin(2 * math.pi * i / 40), 0)) for i in range(40)], .0022, 4, bm=seam, closed=True)
join([bb, add('_seam', seam, M['Black'], None, (5.0, -.95, .115))], 'Basketball')

# --- Merge and bake ------------------------------------------------------------------------------------------
bpy.context.view_layer.update()
floor = next(o for o in static if o.name.startswith('_floor'))
static.remove(floor); static.insert(0, floor)
st = join(static, 'Static')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
moving = [o for o in bpy.data.objects if o.type == 'MESH' and o is not st]

def light(name, kind, loc, power, color, size=.2, target=None, spot=None):
    l = bpy.data.lights.new(name, kind); l.energy, l.color = power, color
    if kind == 'AREA': l.size = size
    elif kind != 'SUN': l.shadow_soft_size = size
    if spot: l.spot_size, l.spot_blend = math.radians(spot), .6
    o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o); o.location = loc
    if target: aim(o, target)
    return o

WARM, COOL = (1, .68, .4), (.62, .72, 1)
light('Pendant', 'SPOT', (PX, PY, 2.4), 190, WARM, .1, (PX, PY, 0), 125)
light('Desk', 'SPOT', (DX + .01, DY + .06, 1.27), 34, (1, .78, .52), .05, (DX + .06, DY - .1, .7), 120)
light('Room', 'AREA', (-1.8, .6, 3.6), 85, (1, .78, .56), 3.2, (-1.8, .9, 0))
light('Floor lamp', 'POINT', (-4.6, 1.6, 1.9), 26, WARM, .2)
light('Amp', 'AREA', (-2.6, 1.7, .4), 7, (.3, .36, 1), .5, (-3.4, 1.4, .5))
light('Tv', 'AREA', (SX - .66, SY - .4, 1.2), 5, (.5, .6, 1), .4, (SX - .6, 0, .3))
light('Flood', 'SPOT', (6.5, 2.4, 3.3), 900, (.86, .92, 1), .12, (4.7, -.6, 0), 110)
light('Moon', 'AREA', (4.8, -3.5, 6.5), 480, COOL, 4, (4, 0, 0))
light('Front', 'AREA', (0, -9, 5), 260, (.8, .84, 1), 5, (0, 0, .8))

CAM = dict(at=(2.6, -11.6, 7.0), to=(.85, .1, .62), fov=33)
s = cycles((1600, 1000), 64)
cam = camera(CAM['at'], CAM['to'], CAM['fov'])

if MODE == 'preview':
    s.render.resolution_percentage = 100
    still(os.path.join(OUT, 'pr-room.png'))
    s.render.resolution_x, s.render.resolution_y = 900, 900
    for n, at, to in (('red', (-3.2, -.9, 1.35), (-3.5, 1.5, .85)), ('desk', (-3.2, -2.1, 1.75), (-4.5, -1.2, .8)), ('blue', (4.6, -3.2, 1.4), (5.2, -.6, .9)), ('tv', (-.5, .3, 1.6), (-.5, 2.7, .95))):
        cam.location = at; aim(cam, to); cam.data.angle = math.radians(38); still(os.path.join(OUT, f'pr-{n}.png'))
    gt.location = (0, -20, 1); cam.location = (.1, -21.3, 1.0); aim(cam, (.15, -20, 1)); area('gl', (.5, -21.5, 2), (0.1, -20, 1), (1, .4), 40)
    still(os.path.join(OUT, 'pr-guitar.png'))

if MODE == 'final':
    bpy.ops.object.select_all(action='DESELECT'); st.select_set(True); bpy.context.view_layer.objects.active = st
    lm = st.data.uv_layers.new(name='Light'); st.data.uv_layers.active = lm
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.0016, area_weight=0, margin_method='FRACTION')
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in moving: o.hide_render = True
    img = bpy.data.images.new('bake', 2048, 2048, float_buffer=True)
    for sl in st.material_slots:
        nt = sl.material.node_tree
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img
        for k in nt.nodes: k.select = False
        n.select = True; nt.nodes.active = n
    s.cycles.samples = 512
    # Metal has no diffuse light to bake; for this pass it is all paint.
    metal = [n.inputs['Metallic'] for sl in st.material_slots for n in sl.material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED']
    was = [i.default_value for i in metal]
    for i in metal: i.default_value = 0
    b = s.render.bake
    b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 6
    bpy.ops.object.bake(type='DIFFUSE')
    import numpy as np
    a = np.empty(2048 * 2048 * 4, dtype=np.float32); img.pixels.foreach_get(a)
    np.save(os.path.join(OUT, 'room-light.npy'), a.reshape(2048, 2048, 4)[::-1, :, :3])
    for sl in st.material_slots:
        nt = sl.material.node_tree
        for n in [n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image == img]: nt.nodes.remove(n)
    for i, w in zip(metal, was): i.default_value = w
    for o in moving: o.hide_render = False
    # The packer quantises vertices and hides the scale in the mesh's own node,
    # so anything the page moves gets a clean parent to be moved by.
    for o in moving:
        if o.name.startswith(('Basketball', 'Box', 'Cue', 'Iron', 'Net', 'Paddle', 'Joint', 'Led')):
            n = o.name; o.name = n + '_Mesh'
            e = empty(n, o.parent, tuple(o.location)); o.parent = e; o.location = (0, 0, 0)
    export(os.path.join(OUT, 'room.glb'))
