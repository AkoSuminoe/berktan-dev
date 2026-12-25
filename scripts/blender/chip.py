"""The first half of the opening: a request, seen from inside.

"GET /" is typed, falls apart into its own ones and zeros, and the camera goes
along with them: over the board, through the lid of a processor and down its
wiring, layer after layer, to where the drop of metal hangs. laptop.py takes
over from there without a cut, so all of this is built along the line of sight
of that first camera. Depth is measured back from it.
"""
import math, random
import bpy
from mathutils import Matrix, Vector
from kit import *

FONT = 'C:/Windows/Fonts/consolab.ttf'
START, TOP, SPACE, LAYERS = 40.0, 25.0, 1.95, 13
ROLL = -.95
HOLE = .62
TEXT = 'GET / HTTP/3'

# Speed along the shaft: hold on the words, dive, come to rest at the drop.
KEYS = ((0, .1), (.55, .3), (1.05, 17), (1.35, 18), (1.75, 12.5), (2.55, 12.5), (3.1, 5), (3.6, 0))


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def speed(t):
    for (a, x), (b, y) in zip(KEYS, KEYS[1:]):
        if t < b:
            return x + (y - x) * ease((t - a) / (b - a))
    return 0.0


STEP = 1 / 960
RUN = [0.0]
for i in range(int(KEYS[-1][0] / STEP) + 2):
    RUN.append(RUN[-1] + max(0, speed(i * STEP)) * STEP)


def depth(t):
    """How far back the camera still is."""
    k = max(0.0, t) / STEP
    i = min(len(RUN) - 2, int(k))
    return START * (1 - min(1, (RUN[i] + (RUN[i + 1] - RUN[i]) * min(1, k - i)) / RUN[-1]))


def boxes(name, items, m, parent, z):
    v, f = [], []
    for x, y, h, w, d, t, *lean in items:
        n = len(v)
        k = lean[0] / 2 if lean else 0  # one end further along than the other
        v += [(x + a * w / 2, y + b * d / 2 + a * k, h + c * t / 2) for c in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        f += [[n + i for i in q] for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location.z = z
    return o


def glyph(text, m, size=1.0, align='CENTER'):
    c = bpy.data.curves.new('Text', 'FONT')
    c.body, c.size, c.extrude, c.align_x, c.align_y = text, size, .012 * size, align, 'CENTER'
    c.font = bpy.data.fonts.load(FONT, check_existing=True)
    o = bpy.data.objects.new('Text', c)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    me.materials.clear()
    me.materials.append(m)
    return me


DARK = []


def fog(m, near, far, veils):
    """Into the dark with distance, or all at once by hand."""
    N, L = m.node_tree.nodes, m.node_tree.links
    out = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
    was = out.inputs[0].links[0].from_socket
    cam, r = N.new('ShaderNodeCameraData'), N.new('ShaderNodeMapRange')
    r.interpolation_type = 'SMOOTHSTEP'
    r.inputs[1].default_value, r.inputs[2].default_value = near, far
    L.new(cam.outputs['View Distance'], r.inputs[0])
    e, x = N.new('ShaderNodeEmission'), N.new('ShaderNodeMixShader')
    e.inputs[0].default_value = (.0068, .0068, .008, 1)  # comes out as the page colour
    DARK.append(e.inputs[0])
    hand, most = N.new('ShaderNodeValue'), N.new('ShaderNodeMath')
    most.operation = 'MAXIMUM'
    veils.append(hand.outputs[0])
    L.new(r.outputs[0], most.inputs[0]); L.new(hand.outputs[0], most.inputs[1])
    L.new(most.outputs[0], x.inputs[0]); L.new(was, x.inputs[1]); L.new(e.outputs[0], x.inputs[2]); L.new(x.outputs[0], out.inputs[0])
    return m


class Dive:
    def __init__(self, view, tall):
        self.tall = tall
        self.clocks = []
        self.dark = DARK
        self.veil = dict(word=[], bits=[], board=[], wire=[])
        rnd = self.rnd = random.Random(8)
        self.shaft = empty('Shaft')
        self.shaft.matrix_world = view
        self.back = view.to_3x3() @ Vector((0, 0, 1))
        self.parts = []
        self.words()
        n = len(self.letters) + 1
        self.board()
        self.wiring()
        self.unlit = self.parts[n:]
        lamp = bpy.data.lights.new('Head', 'POINT'); lamp.color = (.62, .68, 1); lamp.shadow_soft_size = .3
        self.head = bpy.data.objects.new('Head', lamp)
        bpy.context.scene.collection.objects.link(self.head)
        warm = bpy.data.lights.new('End', 'POINT'); warm.color = (1, .42, .2); warm.shadow_soft_size = .4
        self.end = bpy.data.objects.new('End', warm); self.end.parent = self.shaft; self.end.location = (0, 0, 1.6)
        bpy.context.scene.collection.objects.link(self.end)
        self.parts += [self.head, self.end]

    def metal(self, name, tone, rough, share, near, far, veil, scale=.3, power=5):
        """Wire, with light running along some of it."""
        m = mat(name, tone, 1, rough)
        N, L = m.node_tree.nodes, m.node_tree.links
        co, geo, sep = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeSeparateXYZ')
        L.new(co.outputs['Object'], sep.inputs[0])
        def math_(op, a, b=0.0):
            n = N.new('ShaderNodeMath'); n.operation = op
            for s_, x in zip(n.inputs, (a, b)):
                if isinstance(x, (int, float)): s_.default_value = x
                else: L.new(x, s_)
            return n
        rand = geo.outputs['Random Per Island']
        clock = N.new('ShaderNodeValue'); self.clocks.append(clock.outputs[0])
        at = math_('ADD', math_('MULTIPLY', sep.outputs[0], scale).outputs[0], math_('ADD', clock.outputs[0], math_('MULTIPLY', rand, 37.7).outputs[0]).outputs[0])
        saw = math_('FRACT', at.outputs[0])
        r = N.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; L.new(saw.outputs[0], r.inputs[0]); r.inputs[1].default_value, r.inputs[2].default_value = .8, 1
        some = math_('LESS_THAN', math_('FRACT', math_('MULTIPLY', rand, 91.3).outputs[0]).outputs[0], share)
        k = math_('MULTIPLY', math_('MULTIPLY', r.outputs[0], some.outputs[0]).outputs[0], power)
        b = N['Principled BSDF']
        b.inputs['Emission Color'].default_value = (.2, .26, 1, 1)
        L.new(k.outputs[0], b.inputs['Emission Strength'])
        return fog(m, near, far, self.veil[veil])

    def put(self, me, at, scale=1.0, turn=0.0, parent=None):
        o = bpy.data.objects.new('Bit', me)
        bpy.context.scene.collection.objects.link(o)
        o.parent = parent or self.shaft
        o.location, o.scale, o.rotation_euler = at, (scale,) * 3, (0, 0, turn)
        self.parts.append(o)
        return o

    def words(self):
        ink = fog(mat('Ink', (0, 0, 0), 0, 1, emit=(.86, .88, 1), strength=2.2), 14, 26, self.veil['word'])
        blue = fog(mat('InkBlue', (0, 0, 0), 0, 1, emit=(.2, .26, 1), strength=4), 14, 26, self.veil['word'])
        dim = fog(mat('Bit', (0, 0, 0), 0, 1, emit=(.6, .66, 1), strength=.8), 7, 15, self.veil['bits'])
        lit = fog(mat('BitBlue', (0, 0, 0), 0, 1, emit=(.2, .26, 1), strength=2.6), 7, 15, self.veil['bits'])
        # Typed one letter at a time, monospaced, so each can stand alone.
        size, step = (.62, .342) if not self.tall else (.46, .254)
        word, z = 'GET /', START - 3.3
        self.letters = []
        turn = Matrix.Rotation(ROLL, 3, 'Z')
        for i, ch in enumerate(word):
            if ch == ' ':
                continue
            at = turn @ Vector(((i - 2) * step, 0, z))
            self.letters.append((i, self.put(glyph(ch, blue if ch == '/' else ink, size), at, 1, ROLL)))
        self.caret = self.put(glyph('_', blue, size), turn @ Vector((3 * step, 0, z)), 1, ROLL)
        self.carets = [turn @ Vector(((i - 2) * step, 0, z)) for i in range(6)]
        # The same words as the machine reads them, in lanes towards the chip.
        bits = ''.join(f'{ord(c):08b}' for c in TEXT)
        marks = {(b, m): glyph(b, k, .3) for b in '01' for m, k in ((0, dim), (1, lit), (2, ink), (3, blue))}
        rnd, n = self.rnd, 0
        for lane in range(46):
            r = 1.0 + 4.6 * rnd.random()
            a = lane * 2.39996
            z = START - 4.6 - rnd.random() * 3
            size_ = .55 + .5 * rnd.random() + r * .09
            tone = int(rnd.random() < .42)
            n = lane * 8
            while z > TOP + .8:
                if rnd.random() < .86:
                    close = (z - TOP) / (START - TOP)
                    rr = r * (.42 + .58 * min(1, close * 1.7))
                    self.put(marks[bits[n % len(bits)], tone], (math.cos(a) * rr, math.sin(a) * rr, z), size_, ROLL)
                n += 1
                z -= .52 + .1 * rnd.random()
        # The ones we travel with.
        self.mates = [(self.put(marks[bits[i], 2 + int(i % 3 == 0)], (0, 0, 0), .34), .17 + .24 * rnd.random(), i * 2.39996, 2.1 + 3.4 * rnd.random(), rnd.random()) for i in range(14)]

    def board(self):
        """What the bits fall towards: a processor on its board."""
        rnd = self.rnd
        line = self.metal('Trace', (.5, .3, .2), .35, .6, 14, 30, 'board', .16, 6)
        side = []
        for quarter in range(4):
            items = []
            for i in range(-13, 14):
                y = i * .24
                x0, x1 = 3.55, 4.4 + abs(i) * .1 + rnd.random()
                items.append(((x0 + x1) / 2, y, 0, x1 - x0, .07, .04))
                y2 = y * 2.1
                items.append((x1 + .95, (y + y2) / 2, 0, 1.9, .07 * math.hypot(1, (y2 - y) / 1.9), .04, y2 - y))
                x2 = x1 + 1.9
                items.append((x2 + 6, y2, 0, 12, .07, .04))
            o = boxes('Traces', items, line, self.shaft, TOP - .12)
            o.rotation_euler.z = quarter * math.pi / 2
            side.append(o)
        self.parts += side
        base = fog(mat('Package', (.02, .022, .04), .2, .42), 14, 30, self.veil['board'])
        gold = fog(mat('Contact', (.86, .56, .24), 1, .24), 14, 30, self.veil['board'])
        ring = [(s * 2.85, 0, 0, 1.3, 7, .14) for s in (-1, 1)] + [(0, s * 2.85, 0, 4.4, 1.3, .14) for s in (-1, 1)]
        self.parts.append(boxes('Package', ring, base, self.shaft, TOP))
        pads = []
        for i in range(-13, 14):
            for s in (-1, 1):
                pads += [(s * 3.32, i * .24, .09, .3, .13, .05), (i * .24, s * 3.32, .09, .13, .3, .05)]
        self.parts.append(boxes('Contacts', pads, gold, self.shaft, TOP))
        # The die: a grid of cores, open in the middle.
        core = self.metal('Core', (.3, .32, .5), .2, .5, 14, 30, 'board', .9, 5)
        tiles = []
        g = .44
        for i in range(-5, 5):
            for j in range(-5, 5):
                x, y = (i + .5) * g, (j + .5) * g
                if max(abs(x), abs(y)) < .7:
                    continue
                for k in range(3):
                    tiles.append((x, y + (k - 1) * .125, .03 * rnd.random(), .36, .09, .1))
        self.parts.append(boxes('Die', tiles, core, self.shaft, TOP + .02))

    def wiring(self):
        rnd = self.rnd
        tones = ((.66, .5, .46), (.5, .43, .56), (.4, .4, .68), (.32, .38, .75))
        kinds = [self.metal(f'Wire{i}', c, .24 + .03 * i, .3 + .05 * i, 4.5, 17, 'wire', .16 + .04 * i, 5) for i, c in enumerate(tones)]
        for n in range(LAYERS):
            u = n / (LAYERS - 1)
            pitch = .52 * (1 - u) + .2 * u
            wide = pitch * .5
            reach = 8.5
            z = TOP - 1.4 - n * SPACE
            # The shaft opens into the room the drop hangs in.
            hole = HOLE + 1.9 * ease((5.5 - z) / 6)
            items = []
            y = -reach + (n % 3) * pitch / 3
            while y < reach:
                x = -reach - rnd.random() * 3
                while x < reach:
                    long = pitch * rnd.uniform(5, 24)
                    a, b = x, min(reach + 2, x + long)
                    # Nothing crosses the shaft.
                    if abs(y) < hole + wide / 2:
                        edge = hole + .08 * rnd.random()
                        spans = [(a, min(b, -edge)), (max(a, edge), b)]
                    else:
                        spans = [(a, b)]
                    for p, q in spans:
                        if q - p > pitch * .6:
                            items.append(((p + q) / 2, y, 0, q - p, wide, wide * .9))
                    x = b + pitch * (.7 + (2.4 if rnd.random() < .3 else 0))
                y += pitch * (1 if rnd.random() < .8 else 2)
            kind = kinds[min(3, int(u * 4))]
            o = boxes(f'Layer{n}', items, kind, self.shaft, z)
            o.rotation_euler.z = (n % 2) * math.pi / 2
            self.parts.append(o)
            if n < LAYERS - 1:  # and the pillars that join one to the next
                pins = []
                for _ in range(70):
                    r, a = hole + .16 + 4.6 * rnd.random() ** 1.6, rnd.uniform(0, 6.283)
                    w = wide * .55
                    pins.append((math.cos(a) * r, math.sin(a) * r, 0, w, w, SPACE))
                self.parts.append(boxes(f'Pins{n}', pins, kind, self.shaft, z - SPACE / 2))
        # At the very bottom, behind the drop: the switches themselves.
        floor = self.metal('Switch', (.06, .065, .13), .5, .5, 8, 26, 'wire', .5, 4)
        cells = []
        for row in range(-52, 53):
            y, x = row * .2 + .12 * (row // 6), -13.0
            while x < 13:
                w = rnd.choice((.1, .1, .16, .28, .5))
                if rnd.random() < .84:
                    cells.append((x + w / 2, y, 0, w, .11, .05 + .5 * rnd.random() ** 4))
                x += w + .07
        self.parts.append(boxes('Switches', cells, floor, self.shaft, -12.5))

    def frame(self, t, cam):
        """Moves the camera back up the shaft. `cam` is already posed as if it
        had arrived."""
        s = depth(t)
        cam.location = cam.location + self.back * s
        wide = 74 if not self.tall else 92
        k = ease((t - 2.05) / 1.35)
        cam.data.angle = math.radians(wide) * (1 - k) + cam.data.angle * k
        cam.rotation_euler.rotate_axis('Z', ROLL * (1 - ease((t - .55) / 2.6)))
        cam.data.dof.use_dof = t > 3.2
        return s

    def dress(self, t, s, cam):
        gone = t > 3.72
        for k, v in (('word', 0), ('bits', 1 - ease((t - .5) / .5)), ('board', 1 - ease((t - .45) / .6)), ('wire', ease((t - 2.7) / .95))):
            for o in self.veil[k]:
                o.default_value = v
        for o in self.parts:
            o.hide_render = gone
        for o in self.unlit:
            o.hide_render = gone or t < .45
        # The dark is the page's own at first, and a shade lighter by the time
        # there is something in it.
        k = .0068 + .0024 * ease((t - .5) / .5)
        for o in self.dark:
            o.default_value = (k, k, k * 1.17, 1)
        if gone:
            return
        typed = int(max(0, t - .02) / .075)
        for i, o in self.letters:
            # Gone into its own bits before the camera is through it.
            left = 1 - ease((t - .7) / .2)
            o.hide_render = i >= typed or left < .03
            o.scale = (max(.01, left),) * 3
        self.caret.location = self.carets[min(5, typed)]
        self.caret.hide_render = t < .01 or t > .74
        for c in self.clocks:
            c.default_value = -t * 1.15
        self.head.location = cam.matrix_world @ Vector((.25, .3, -.35))
        self.head.data.energy = 13 * ease((t - .3) / .7) * (1 - ease((t - 2.8) / .7))
        self.end.data.energy = 150 * ease((t - 1.3) / .8) * (1 - ease((t - 2.9) / .5))
        for n, (o, r, a, ahead, w) in enumerate(self.mates):
            on = ease((t - .68 - w * .06) / .14)
            into = ease((t - 2.35 - w * .35) / .75)
            if on <= 0 or into >= 1:
                o.hide_render = True
                continue
            a2 = a + t * (.5 + w * .5)
            z = s - ahead - .25 * math.sin(t * 3 + w * 9) - (7.1 - ahead) * into
            r2 = r * (1 - .7 * into)
            # From the letter it was part of to its place around us.
            off = ease((t - .74 - w * .1) / .5)
            home = self.letters[n % 4][1].location + Vector((math.cos(a * 3) * .13, math.sin(a * 3) * .16, 0))
            o.location = home.lerp(Vector((math.cos(a2) * r2, math.sin(a2) * r2, z)), off)
            o.location.z = min(o.location.z, s - min(1.9 + w * .5, ahead - .25))  # never in our face
            o.rotation_euler = (0, 0, ROLL * (1 - ease((t - .55) / 2.6)))
            o.scale = (.34 * on * (1 + .5 * (1 - off)) * (1 + 1.2 * into),) * 3
