"""BERKTAN, spelled with his own things, for the opening film.

Every letter stands in the x-z plane, one unit tall, facing -y, and is made of
separate pieces so they can arrive one at a time. Nothing here carries a maker's
name, a title or a character.
"""
from kit import *

def electric(M):
    """Neck along +x, face towards -y. Bridge at x=-.12, nut at x=.44."""
    g = empty('Guitar')
    body = closed_path([(-.25, 0), (-.24, .09), (-.17, .14), (-.07, .118), (.01, .112), (.09, .143), (.172, .15), (.165, .115), (.11, .07), (.078, .032), (.078, -.032), (.085, -.065), (.125, -.1), (.135, -.13), (.09, -.142), (.01, -.112), (-.06, -.118), (-.16, -.16), (-.235, -.105)], 5)
    p = [add('_b', plate_bm(body, .044, .007), M['Cherry']), add('_bind', plate_bm(body, .038, .0), M['Binding'])]
    p[1].scale = (1.008, 1, 1.012)
    nk = bmesh.new(); tube_bm([(.05, .004, 0), (.45, .004, 0)], .021, 12, bm=nk)
    p.append(add('_neck', nk, M['Walnut']))
    fb = plate_bm([(.045, .026), (.045, -.026), (.44, -.02), (.44, .02)], .012, .001); p.append(add('_fb', fb, M['Rosewood'], None, (0, -.022, 0), False))
    fr, inl = bmesh.new(), bmesh.new()
    fx = lambda n: .44 - .56 * (1 - 2 ** (-n / 12))
    for n in range(0, 23):
        hw = .02 + (.44 - fx(n)) * .015
        tube_bm([(fx(n), -.0285, -hw), (fx(n), -.0285, hw)], .0014, 5, bm=fr)
    for n in (1, 3, 5, 7, 9, 12, 15, 17, 19, 21):
        x = (fx(n) + fx(n - 1)) / 2; w = (fx(n - 1) - fx(n)) * .32
        q = [inl.verts.new((x + a * w, -.0283, b)) for a, b in ((-1, -.011), (1, 0), (-1, .011), (-.35, 0))]
        inl.faces.new(q)
    p += [add('_fr', fr, M['Chrome']), add('_inl', inl, M['Pearl'], smooth=False)]
    hs = closed_path([(.435, .018), (.47, .034), (.56, .044), (.6, .03), (.585, 0), (.6, -.03), (.56, -.044), (.47, -.034), (.435, -.018)], 4)
    p.append(add('_hs', plate_bm(hs, .014, .002), M['Cherry'], None, (0, .0, 0)))
    ch, bl = bmesh.new(), bmesh.new()
    for i in range(3):
        for s in (-1, 1):
            tube_bm([(.485 + i * .035, -.02, s * .024), (.485 + i * .035, .01, s * .024)], .0045, 8, bm=ch); ball_bm(.009, (.485 + i * .035, .002, s * .054), (1, .5, 1), 2, bm=ch)
    slab = lambda b, w, h, d, x, z=0: b.append if False else box_bm(w, d, h, at=(x, -.022 - d / 2, z - h / 2), bm=b)
    slab(ch, .022, .075, .012, -.12)
    for x in (-.075, .02):
        slab(bl, .036, .072, .012, x)
        for k in range(6):
            for dx in (-.008, .008):
                tube_bm([(x + dx, -.034, -.024 + k * .0096), (x + dx, -.0355, -.024 + k * .0096)], .0025, 6, bm=ch)
    for x, z in ((-.16, -.085), (-.115, -.1), (-.2, -.06)):
        tube_bm([(x, -.02, z), (x, -.038, z)], .012, 14, bm=bl)
    p += [add('_ch', ch, M['Chrome']), add('_bl', bl, M['Black'])]
    b = join(p, 'GuitarBody'); b.parent = g
    return g


def cap_bm(r, half):
    """The patch of a ball's skin that faces -y, `half` radians from its middle."""
    bm = lathe_bm([(r * math.sin(half * i / 8), r * math.cos(half * i / 8)) for i in range(9)], 40)
    bm.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    return bm


def props(T):
    m = lambda n, c, r=.5, k=0.0, **e: mat('T' + n, c, k, r, **e)
    return dict(
        Cherry=m('Cherry', (.2, .006, .018), .1, .2), Binding=m('Binding', (.8, .74, .6), .4), Walnut=m('Walnut', (.17, .075, .035), .35),
        Rosewood=m('Rosewood', (.07, .032, .02), .4), Pearl=m('Pearl', (.75, .78, .85), .2, .2), Chrome=m('Chrome', (.75, .76, .8), .14, 1),
        Black=m('Black', (.012, .012, .015), .3), Orange=m('Orange', (.72, .2, .045), .55), White=m('White', (.86, .86, .84), .3),
        Red=m('Red', (.62, .02, .03), .5), Pine=m('Pine', (.62, .38, .18), .25), Gold=m('Gold', (.83, .56, .2), .25, 1),
        Copper=relief(m('Copper', (.86, .4, .22), .25, 1), T('brushed.png'), .5), Board=m('Pcb', (.012, .06, .14), .35), Chip=m('Chip', (.02, .02, .025), .3),
        Label=m('Label', (1, 1, 1), .35, image=T('labels.png')), Rubber=m('Rubber', (.03, .12, .62), .45), Grip=m('Grip', (.02, .1, .42), .4), Cloth=m('Cloth', (.02, .22, .15), .8),
        Hot=m('Hot', (1, .3, .06), .4, emit=(1, .22, .03), strength=9), Glow=m('Glow', (.224, .274, 1), .4, emit=(.224, .274, 1), strength=5),
        Teal=m('Teal', (.01, .28, .3), .35), Rose=m('Rose', (.75, .06, .2), .35), Amber=m('Amber', (.85, .4, .03), .35), Key=m('Key', (.03, .03, .038), .4),
        Legend=m('Legend', (1, 1, 1), .4, emit=(1, 1, 1), strength=2.2),
        **{f'P{i}': m(f'P{i}', c, .12) for i, c in enumerate(((.8, .5, .02), (.02, .09, .45), (.6, .03, .02), (.16, .03, .3), (.75, .2, .02), (.02, .25, .1)))},
    )


def build(T, font):
    """Return {letter: [pieces]}, each piece an object with its origin at its own middle."""
    M = props(T)
    out = {}

    def piece(letter, parts, at=(0, 0, 0), tilt=0.0):
        """parts: (bmesh, material) built round the origin; tilt turns it in the letter's plane."""
        made = []
        for bm, m in parts:
            o = bm if isinstance(bm, bpy.types.Object) else add('_p', bm, M[m])
            if not o.data.uv_layers.get('UVMap'):
                box_uv(o, .4)
            made.append(o)
        o = join(made, f'Name_{letter}_{len(out.get(letter, []))}')
        o.location = at
        o.rotation_euler = (0, tilt, 0)
        out.setdefault(letter, []).append(o)
        return o

    def flat(w, h, t, at=(0, 0), bm=None, y=0.0, r=.015):
        """An upright slab: w along x, h along z, t thick, its front face towards -y."""
        pts = [(x + at[0], z + at[1]) for x, z in outline(w, h, r, 4)]
        n = plate_bm(pts, t, min(.006, t / 3))
        n.transform(Matrix.Translation((0, y, 0)))
        if bm is None:
            return n
        me = bpy.data.meshes.new('_t'); n.to_mesh(me); n.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
        return bm

    def face(w, h, at, y, region, turn=0.0):
        bm = sticker(bmesh.new(), w, h, (0, 0, 0), region, yaw=turn)
        bm.transform(Matrix.Translation((at[0], y, at[1])) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        return bm

    def rod(profile, seg=24):
        """A turned shape along z, given as (radius, z)."""
        return lathe_bm(profile, seg)

    MEM, SSD, DDR = (0, 420, 256, 676), (0, 256, 640, 420), (640, 256, 1024, 420)

    # B: a memory stick, an eight ball and a basketball.
    chips = bmesh.new()
    for i in range(4):
        flat(.13, .16, .03, (.015, -.36 + i * .24), chips, -.02)
    gold = bmesh.new()
    for i in range(22):
        if i != 9:
            flat(.035, .03, .004, (-.085, -.46 + i * .044), gold, -.016, .002)
    piece('B', [(flat(.22, 1.0, .03), 'Board'), (chips, 'Chip'), (gold, 'Gold')], (-.3, 0, 0))
    ball = ball_bm(.215, sub=5)
    spot = cap_bm(.2162, .5)
    ring = bmesh.new()
    for z, r in ((.032, .026), (-.03, .033)):
        tube_bm([(r * math.cos(a), -.2165, z + r * math.sin(a)) for a in (2 * math.pi * i / 28 for i in range(28))], .009, 6, bm=ring, closed=True)
    piece('B', [(ball, 'Black'), (spot, 'White'), (ring, 'Black')], (.02, 0, .27))
    R = .27
    seams = bmesh.new()
    circ = lambda f: [tuple(Vector(f(2 * math.pi * i / 64)).normalized() * R * 1.002) for i in range(64)]
    tube_bm(circ(lambda a: (math.cos(a), 0, math.sin(a))), .007, 6, bm=seams, closed=True)
    tube_bm(circ(lambda a: (0, math.cos(a), math.sin(a))), .007, 6, bm=seams, closed=True)
    for s in (-1, 1):
        tube_bm(circ(lambda a: (s * (.62 + .2 * math.cos(2 * a)), math.cos(a), math.sin(a))), .007, 6, bm=seams, closed=True)
    b = piece('B', [(ball_bm(R, sub=5), 'Orange'), (seams, 'Black')], (.06, 0, -.23))
    b.rotation_euler = (.5, .3, .5)

    # E: four solid state drives.
    def drive(length, at, tilt):
        g = bmesh.new()
        for i in range(8):
            flat(.04, .013, .004, (-length / 2 + .03, -.07 + i * .02), g, -.014, .001)
        k = .72 * length
        piece('E', [(flat(length, .19, .025), 'Board'), (flat(length * .8, .155, .03, (.03, 0), y=-.018), 'Chip'), (g, 'Gold'),
                    (face(k, k * .256, (.03, 0), -.0336, SSD), 'Label')], at, tilt)
    drive(1.0, (-.24, 0, 0), -math.pi / 2)
    for z, l in ((.405, .5), (0, .42), (-.405, .5)):
        drive(l, (-.13 + l / 2 + .01, -.004, z), 0)

    # R: a soldering iron, a fan and a heat pipe.
    piece('R', [(rod([(0, .5), (.04, .5), (.055, .47), (.06, .3), (.05, .1), (.066, .0), (.066, -.04), (.04, -.06), (0, -.06)]), 'Grip'),
                (rod([(.03, -.05), (.03, -.32), (.024, -.33), (.024, -.4), (0, -.4)]), 'Chrome'), (rod([(.022, -.39), (.022, -.42), (.003, -.5), (0, -.5)]), 'Hot')], (-.27, 0, 0))
    F = .27
    wall = lathe_bm([(F - .025, -.045), (F, -.045), (F, .045), (F - .025, .045), (F - .025, -.045)], 64)
    halo = tube_bm([((F - .012) * math.cos(a), (F - .012) * math.sin(a), .047) for a in (2 * math.pi * i / 64 for i in range(64))], .008, 8, closed=True)
    blades = bmesh.new()
    lathe_bm([(0, .03), (.08, .03), (.09, .02), (.09, -.03), (0, -.03)], 32, blades)
    for i in range(9):
        a0 = 2 * math.pi * i / 9
        rows = []
        for k in range(7):
            f = k / 6
            r = .085 + (F - .035 - .085) * f
            rows.append([blades.verts.new((r * math.cos(a0 + .5 * f * f + s * (.3 - .02 * f)), r * math.sin(a0 + .5 * f * f + s * (.3 - .02 * f)), s * (.035 - .012 * f))) for s in (-1, -.35, .35, 1)])
        for p, q in zip(rows, rows[1:]):
            for k in range(3):
                blades.faces.new((p[k], p[k + 1], q[k + 1], q[k]))
    for bm in (wall, halo, blades):
        bm.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    piece('R', [(wall, 'Chip'), (halo, 'Glow')], (.05, 0, .23))
    piece('R', [(blades, 'Key')], (.05, 0, .23))
    d = Vector((.29, 0, -.44)) / 2
    piece('R', [(tube_bm(smooth_path([tuple(-d + Vector((-.02, 0, .03))), tuple(-d * .5), (0, 0, 0), tuple(d * .5), tuple(d)], 6), .062, 20, flat=.6), 'Copper')], (.17, 0, -.27))

    # K: a pool cue and two table tennis bats.
    wrap = [(.052, -.44), (.054, -.43), (.05, -.2), (.049, -.19)]
    piece('K', [(rod([(0, -.5), (.05, -.5), (.052, -.44)]), 'Black'), (rod(wrap), 'Cloth'), (rod([(.049, -.19), (.047, -.15)]), 'White'), (rod([(.047, -.15), (.036, .4)]), 'Pine'),
                (rod([(.036, .4), (.036, .455)]), 'White'), (rod([(.035, .455), (.034, .49), (.02, .5), (0, .5)]), 'Grip')], (-.27, 0, 0))
    for s, m in ((1, 'Red'), (-1, 'Rubber')):
        oval = [(.185 * math.cos(2 * math.pi * i / 48), .13 + .2 * math.sin(2 * math.pi * i / 48)) for i in range(48)]
        inner = [(.18 * math.cos(2 * math.pi * i / 48), .135 + .19 * math.sin(2 * math.pi * i / 48)) for i in range(40, 105)]
        front = [(x, z) for x, z in [(.18 * math.cos(2 * math.pi * i / 48), .135 + .19 * math.sin(2 * math.pi * i / 48)) for i in range(48)] if z > -.02]
        rub = plate_bm(front, .012, .003); rub.transform(Matrix.Translation((0, -.018, 0)))
        piece('K', [(plate_bm(oval, .024, .004), 'Pine'), (rub, m), (flat(.075, .3, .05, (0, -.17), r=.02), 'Pine'), (flat(.02, .3, .054, (0, -.17), r=.006), 'Walnut')], (.06, -.05 * s, s * .235), math.radians(90 - 42 * s))

    # T: a guitar neck under four keys.
    fb, fr, dots, tun = (bmesh.new() for _ in range(4))
    fz = lambda n: -.24 + .62 * (1 - 2 ** (-n / 12)) / (1 - 2 ** (-17 / 12))
    for n in range(17):
        tube_bm([(-.07, -.043, fz(n)), (.07, -.043, fz(n))], .005, 6, bm=fr)
    for n in (3, 5, 7, 9, 12, 15):
        z = (fz(n) + fz(n - 1)) / 2
        k = bmesh.new(); cyl_bm(.013, .003, 16, bm=k); k.transform(Matrix.Translation((0, -.041, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        me = bpy.data.meshes.new('_t'); k.to_mesh(me); k.free(); dots.from_mesh(me); bpy.data.meshes.remove(me)
    head = closed_path([(-.07, -.23), (-.115, -.29), (-.13, -.45), (-.06, -.5), (.06, -.49), (.13, -.44), (.115, -.29), (.07, -.23)], 5)
    for i in range(3):
        for s in (-1, 1):
            tube_bm([(s * .07, -.05, -.3 - i * .07), (s * .07, .0, -.3 - i * .07)], .013, 12, bm=tun)
            tube_bm([(s * .1, 0, -.3 - i * .07), (s * .165, 0, -.3 - i * .07)], .008, 8, bm=tun)
            ball_bm(.024, (s * .175, 0, -.3 - i * .07), (1, .6, .8), 3, bm=tun)
    strings = bmesh.new()
    for i in range(6):
        x = (i - 2.5) * .021
        tube_bm([(x, -.052, .38), (x, -.052, -.24), (math.copysign(.07, x), -.046, -.3 - (i if i < 3 else 5 - i) * .07)], .0026 - .0002 * i, 5, bm=strings)
    piece('T', [(flat(.15, .62, .06, (0, .07), y=.0), 'Walnut'), (flat(.15, .62, .012, (0, .07), y=-.034, r=.004), 'Rosewood'), (fr, 'Chrome'), (dots, 'Pearl'), (plate_bm(head, .04, .006), 'Cherry'), (tun, 'Chrome'), (strings, 'Chrome')], (0, 0, 0))
    for i, c in enumerate('WASD'):
        cap = bmesh.new()
        slab_bm(.185, .185, .1, r=.03, edge=.012, seg=6, eseg=3, taper=.016, bm=cap)
        cap.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        cu = bpy.data.curves.new('_c', 'FONT'); cu.body, cu.font, cu.size = c, font, .095
        cu.align_x, cu.align_y, cu.extrude = 'CENTER', 'CENTER', .001
        t = bpy.data.objects.new('_c', cu); bpy.context.scene.collection.objects.link(t); bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(t); bpy.data.objects.remove(t)
        me.transform(Matrix.Translation((0, -.1012, .005)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        me.materials.clear(); me.materials.append(M['Legend'])
        o = bpy.data.objects.new('_l', me); bpy.context.scene.collection.objects.link(o)
        g = slab_bm(.2, .2, .01, r=.034, edge=0); g.transform(Matrix.Translation((0, .006, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        piece('T', [(cap, 'Key'), (o, 'Legend'), (g, 'Glow')], ((i - 1.5) * .2, .02, .4))

    # A: two cues, and six balls racked on the bar between them.
    lean = math.atan2(.3, .95)
    for s in (-1, 1):
        piece('A', [(rod([(0, -.52), (.045, -.52), (.047, -.46)]), 'Black'), (rod([(.047, -.46), (.044, -.16)]), 'Cloth' if s < 0 else 'Walnut'), (rod([(.044, -.16), (.03, .42)]), 'Pine'), (rod([(.03, .42), (.03, .47)]), 'White'), (rod([(.029, .47), (.018, .5), (0, .5)]), 'Grip')],
              (s * .165, .03 * s, 0), -s * lean)
    piece('A', [(flat(.46, .05, .1, r=.02), 'Walnut')], (0, 0, -.225))
    r, n = .078, 0
    for row in range(3):
        for k in range(3 - row):
            p = [(ball_bm(r, sub=4), f'P{n}')]
            sp = cap_bm(r * 1.006, .5)
            piece('A', p + [(sp, 'White')], ((k - (2 - row) / 2) * 2 * r, 0, -.2 + r + row * r * 1.73))
            n += 1

    # N: three boxes off the shelf, one of them leaning.
    for i, (x, tilt, h, m, m2) in enumerate(((-.29, 0, 1.0, 'Teal', 'White'), (0, -math.atan2(.4, 1.0), 1.04, 'Rose', 'Black'), (.29, 0, 1.0, 'Amber', 'Black'))):
        piece('N', [(flat(.17, h, .24, r=.008), m), (flat(.172, .05, .242, (0, h * .4), r=.004), m2), (flat(.172, .02, .242, (0, h * .34), r=.004), m2), (flat(.09, .09, .006, (0, -h * .38), y=-.121, r=.045), m2),
                    (flat(.03, h * .4, .006, (0, 0), y=-.121, r=.006), m2)], (x, (.0, -.02, .0)[i], 0), tilt)
    return out, M
