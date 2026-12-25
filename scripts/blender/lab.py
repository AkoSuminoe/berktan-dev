"""The smaller scenes: the DOOM monitor and the CS2 still.

    blender -b -P scripts/blender/lab.py -- TEX_DIR OUT_DIR crt|rack

crt     lab-crt-front.png (the screen is a hole) and lab-crt.png
rack    lab-rack.png
"""
import os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

TEX, OUT, MODE = sys.argv[sys.argv.index('--') + 1:][:3]
os.makedirs(OUT, exist_ok=True)
reset()
random.seed(3)
T = Matrix.Translation
R = lambda a, ax: Matrix.Rotation(math.radians(a), 4, ax)
LED = dict(emit=(.223, .275, 1), strength=6)


def lights(k=1):
    area('Key', (-5, -7, 7), (0, 0, 1.5), (4, 2), 520 * k, (.95, .96, 1))
    area('Rim', (6, 3, 4), (0, 0, 1.6), (1, 4), 460 * k, (.56, .62, 1))
    area('Fill', (4, -8, 2), (0, 0, 1.5), (3, 2), 120 * k)


def loft(rings, m, name, parent=None):
    """Rings of equal length, each a list of points, joined up."""
    bm = bmesh.new()
    V = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(V[0])
    for a, b in zip(V, V[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    return add(name, bm, m, parent)


if MODE == 'crt':
    shell = mat('Shell', (.36, .33, .275), 0, .5)
    dark = mat('Dark', (.012, .012, .014), 0, .4)
    ring = lambda w, h, r, y, cz=2.15: [(x, y, z + cz) for x, z in outline(w, h, r, 8)]
    # One skin: back of the tube, forward to the face, in through the opening.
    loft([ring(2.3, 1.9, .3, 3.3), ring(2.5, 2.1, .3, 3.1), ring(3.9, 3.35, .25, 1.0), ring(4.16, 3.62, .2, .72), ring(4.2, 3.66, .2, .1),
          ring(4.14, 3.6, .18, .02), ring(4.06, 3.52, .16, 0)], shell, 'body')
    front = [(4.06, 3.52, .16, 0, 2.15), (3.56, 2.76, .2, 0, 2.38), (3.5, 2.7, .2, .03, 2.38)]
    loft([ring(*r) for r in front], shell, 'face')
    loft([ring(3.5, 2.7, .2, .03, 2.38), ring(3.24, 2.44, .16, .3, 2.38), ring(3.2, 2.4, .14, .34, 2.38)], dark, 'mask')
    for i in range(4):
        cyl(f'b{i}', .07, .05, shell, loc=(.38 + i * .22, .02, .62), edge=.01).rotation_euler.x = math.pi / 2
    slab('pw', .34, .2, .05, shell, loc=(1.6, .02, .62), r=.05, edge=.012).rotation_euler.x = math.pi / 2
    cyl('led', .032, .03, mat('Led', (.5, .54, .9), **LED), loc=(1.3, .01, .62)).rotation_euler.x = math.pi / 2
    for i in range(14):
        slab(f'v{i}', .035, .16, .01, dark, loc=(-1.75 + i * .09, .004, .62), r=.017, edge=.002).rotation_euler.x = math.pi / 2
    cyl('neck', .9, .25, shell, loc=(0, 1.3, .2), edge=.03, seg=48)
    slab('foot', 2.7, 2.3, .16, shell, loc=(0, 1.2, .03), r=.3, edge=.05)

    # The hole, for the page to show through.
    glass = slab('glass', 3.24, 2.44, .01, None, loc=(0, .335, 2.38), r=.14)
    glass.rotation_euler.x = math.pi / 2
    hole = bpy.data.materials.new('Hole')
    hole.use_nodes = True
    hole.node_tree.nodes.clear()
    out = hole.node_tree.nodes.new('ShaderNodeOutputMaterial')
    hole.node_tree.links.new(hole.node_tree.nodes.new('ShaderNodeHoldout').outputs[0], out.inputs[0])
    glass.data.materials.append(hole)
    s = cycles((1600, 1400), 128)
    lights()
    camera((0, -34, 2.1), (0, 0, 2.1), 7.0)
    still(os.path.join(OUT, 'lab-crt-front.png'))
    # Where the hole is, as fractions of the picture.
    from bpy_extras.object_utils import world_to_camera_view
    a, b = (world_to_camera_view(s, s.camera, Vector(p)) for p in ((-1.6, .34, 3.58), (1.6, .34, 1.18)))
    print('HOLE left %.4f top %.4f width %.4f height %.4f' % (a.x, 1 - a.y, b.x - a.x, a.y - b.y))

    lit = mat('Screen', (.0, .0, .0), 0, .2, emit_image=os.path.join(TEX, 'dos.png'), strength=2.2)
    glass.data.materials.clear()
    glass.data.materials.append(lit)
    planar_uv(glass, -1.62, -1.22, 3.24, 2.44)
    keys = mat('Keys', (.42, .39, .33), 0, .55)
    slab('kb', 4.1, 1.5, .16, shell, loc=(.1, -1.9, .02), r=.12, edge=.04)
    for r_ in range(5):
        x = -1.85
        while x < 1.75:
            w = 1.3 if r_ == 0 and -1 < x < -.3 else random.choice((.22, .22, .22, .22, .36)) if x in (-1.85,) else .22
            w = min(w, 1.95 - x)
            slab('k', w, .2, .09, keys, loc=(.1 + x + w / 2, -2.42 + r_ * .25, .17), r=.03, edge=.02, taper=.012)
            x += w + .035
    s.render.resolution_x, s.render.resolution_y = 1200, 960
    camera((-5.2, -10.9, 4.6), (0, -.5, 1.62), 28)
    still(os.path.join(OUT, 'lab-crt.png'))

if MODE == 'rack':
    body = mat('Body', (.022, .022, .026), .5, .42)
    face = mat('Face', (.05, .051, .06), .7, .4)
    dark = mat('Dark', (.008, .008, .01), 0, .6)
    led = mat('Led', (.5, .54, .9), **LED)
    alu = mat('Alu', (.45, .46, .5), .95, .3)
    for x in (-1.95, 1.95):
        for y in (-.9, 1.3):
            slab('post', .14, .14, 3.9, alu, loc=(x + .9, y, 0), r=.02)
    for z in (0, 3.8):
        slab('cap', 4.1, 2.5, .12, body, loc=(.9, .2, z), r=.08, edge=.03)
    for i in range(6):
        z = .28 + i * .57
        slab('unit', 3.7, 2.2, .48, body, loc=(.9, .22, z), r=.03, edge=.015)
        slab('front', 3.76, .06, .46, face, loc=(.9, -.92, z + .01), r=.02, edge=.01)
        for k in range(4):
            slab('bay', .62, .02, .3, dark, loc=(-.45 + k * .68, -.955, z + .09), r=.03, edge=.004)
            slab('grip', .3, .02, .03, alu, loc=(-.45 + k * .68, -.97, z + .14), r=.01, edge=.004)
            cyl('l', .018, .012, led if (i * 7 + k * 3) % 5 else dark, loc=(-.22 + k * .68, -.965, z + .33)).rotation_euler.x = math.pi / 2
        slab('bar', .02, .012, .3, led, loc=(2.5, -.955, z + .09), r=.005, edge=.002)
    # One key, and a cable from it to all of that.
    kx, ky = -2.35, -2.35
    slab('kbase', 1.75, 1.35, .28, body, loc=(kx, ky, 0), r=.2, edge=.06)
    slab('kglow', 1.44, 1.04, .03, led, loc=(kx, ky, .27), r=.16, edge=.01)
    slab('key', 1.4, 1.0, .55, mat('Key', (.12, .125, .15), 0, .42), loc=(kx, ky, .33), r=.14, edge=.08, taper=.13, seg=8)
    sign = tube_bm([(.2, .16, 0), (.2, -.06, 0), (-.18, -.06, 0)], .022, 10)
    tube_bm([(-.06, .06, 0), (-.18, -.06, 0), (-.06, -.18, 0)], .022, 10, sign)
    add('sign', sign, mat('Sign', (.8, .82, .9), 0, .4, emit=(.5, .55, 1), strength=1.6), loc=(kx, ky, .885))
    add('cable', tube_bm(smooth_path([(kx + .85, ky, .14), (kx + 1.5, ky - .1, .07), (kx + 2.1, ky + .5, .06), (-.6, -1.2, .06), (-.95, -.4, .06), (-1.15, .4, .1), (-1.1, 1.0, .5)], 12), .055, 12), dark)
    slab('_floor', 60, 60, .01, mat('_floor', (.004, .004, .005), 0, .5), loc=(0, 0, -.012), r=.1)
    s = cycles((1920, 1080), 128, transparent=False, world=(.0016, .0016, .002))
    lights(1.25)
    for n in ('Rim', 'Key', 'Fill'):
        bpy.data.objects[n].visible_glossy = n != 'Rim'
    camera((-5.6, -10.6, 4.4), (-.35, -.2, 1.45), 29)
    still(os.path.join(OUT, 'lab-rack.png'))
