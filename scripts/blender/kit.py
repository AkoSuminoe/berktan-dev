"""Small modelling kit shared by the site's Blender scenes (Blender 5.3).

One unit is one decimetre unless a scene says otherwise. Shapes are built from
code so a scene can be rebuilt exactly; no .blend file is kept.
"""
import bmesh, bpy, math, os
from mathutils import Matrix, Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, metal=0.0, rough=0.5, emit=None, strength=0.0, image=None, emit_image=None, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Alpha'].default_value = alpha
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    for path, socket in ((image, 'Base Color'), (emit_image, 'Emission Color')):
        if path:
            t = n.new('ShaderNodeTexImage')
            t.image = bpy.data.images.load(path, check_existing=True)
            m.node_tree.links.new(t.outputs['Color'], b.inputs[socket])
    if emit_image:
        b.inputs['Emission Strength'].default_value = strength or 1
    return m


def relief(m, path, strength=1.0):
    """Give a material a normal map. Its meshes need box_uv first."""
    n, l = m.node_tree.nodes, m.node_tree.links
    t = n.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(path, check_existing=True)
    t.image.colorspace_settings.name = 'Non-Color'
    k = n.new('ShaderNodeNormalMap')
    k.inputs['Strength'].default_value = strength
    l.new(t.outputs['Color'], k.inputs['Color'])
    l.new(k.outputs['Normal'], n['Principled BSDF'].inputs['Normal'])
    return m


def box_uv(o, tile=1.0):
    """Project from whichever axis each face looks along; tile is its size."""
    me = o.data
    uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        a = max(range(3), key=lambda i: abs(p.normal[i]))
        i, j = ((1, 2), (0, 2), (0, 1))[a]
        for k in p.loop_indices:
            c = me.vertices[me.loops[k].vertex_index].co
            uv.data[k].uv = (c[i] / tile, c[j] / tile)
    return o


def ring_bm(w, d, r, t, h, seg=6, bm=None, at=(0, 0, 0)):
    """A rounded rectangular frame: outer size w by d, t wide, h tall."""
    bm = bm or bmesh.new()
    rows = []
    for ins, z in ((0, 0), (0, h * .6), (t * .3, h), (t * .7, h), (t, h * .6), (t, 0)):
        rows.append([bm.verts.new((x + at[0], y + at[1], z + at[2])) for x, y in outline(w - 2 * ins, d - 2 * ins, max(r - ins, .001), seg)])
    n = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    return bm


def sticker(bm, w, d, at, region, size=1024, yaw=0.0):
    """One flat quad showing a pixel region (x0, y0, x1, y1) of a sheet."""
    uv = bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')
    x0, y0, x1, y1 = (v / size for v in region)
    c, s = math.cos(yaw), math.sin(yaw)
    V = [bm.verts.new((at[0] + x * c - y * s, at[1] + x * s + y * c, at[2])) for x, y in
         ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]
    f = bm.faces.new(V)
    for l, q in zip(f.loops, ((x0, 1 - y1), (x1, 1 - y1), (x1, 1 - y0), (x0, 1 - y0))):
        l[uv].uv = q
    return bm


def add(name, bm, material=None, parent=None, loc=(0, 0, 0), smooth=True):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    if material:
        me.materials.append(material)
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(32))
    if parent:
        o.parent = parent
    return o


def empty(name, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    if parent:
        o.parent = parent
    return o


def outline(w, d, r, seg=5):
    r = min(r, w / 2 - 1e-4, d / 2 - 1e-4)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90),
                       (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def slab_bm(w, d, h, r=0.05, edge=0.012, seg=5, eseg=2, taper=0.0, bm=None, at=(0, 0, 0)):
    """Rounded rectangle, base at z=0, with softened top and bottom edges."""
    bm = bm or bmesh.new()
    rings = []
    prof = []
    edge = min(edge, h / 2 - 1e-5)
    for i in range(eseg + 1):
        a = math.pi / 2 * i / eseg
        prof.append((edge * (1 - math.sin(a)), edge * (1 - math.cos(a))))
    prof = prof if edge > 0 else [(0, 0)]
    levels = [(ins, z) for ins, z in prof] + [(ins + taper, h - z) for ins, z in reversed(prof)]
    for ins, z in levels:
        ring = [bm.verts.new((x + at[0], y + at[1], z + at[2])) for x, y in
                outline(w - 2 * ins, d - 2 * ins, max(r - ins, 0.0005), seg)]
        rings.append(ring)
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return bm


def slab(name, w, d, h, material, parent=None, loc=(0, 0, 0), **k):
    return add(name, slab_bm(w, d, h, **k), material, parent, loc)


def cyl_bm(r, h, seg=32, edge=0.0, r2=None, bm=None, at=(0, 0, 0)):
    bm = bm or bmesh.new()
    r2 = r if r2 is None else r2
    prof = [(r - edge, 0), (r, edge), (r2, h - edge), (r2 - edge, h)] if edge else [(r, 0), (r2, h)]
    rings = [[bm.verts.new((at[0] + q * math.cos(2 * math.pi * i / seg), at[1] + q * math.sin(2 * math.pi * i / seg), at[2] + z))
              for i in range(seg)] for q, z in prof]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return bm


def cyl(name, r, h, material, parent=None, loc=(0, 0, 0), **k):
    return add(name, cyl_bm(r, h, **k), material, parent, loc)


def lathe_bm(profile, seg=32, bm=None, at=(0, 0, 0)):
    """Revolve (radius, z) points around z. A radius of 0 closes the end."""
    bm = bm or bmesh.new()
    rings = []
    for r, z in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((at[0], at[1], at[2] + z))])
        else:
            rings.append([bm.verts.new((at[0] + r * math.cos(2 * math.pi * i / seg),
                                        at[1] + r * math.sin(2 * math.pi * i / seg), at[2] + z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    return bm


def tube_bm(points, radius, seg=10, bm=None, flat=1.0, closed=False):
    """Sweep a circle along a smooth path. radius may be a list, one per point."""
    bm = bm or bmesh.new()
    P = [Vector(p) for p in points]
    n = len(P)
    rad = radius if isinstance(radius, (list, tuple)) else [radius] * n
    up = None
    rings = []
    for i, p in enumerate(P):
        t = ((P[(i + 1) % n] - P[i - 1]) if closed else (P[min(i + 1, n - 1)] - P[max(i - 1, 0)])).normalized()
        if up is None:
            up = t.orthogonal().normalized()
        up = (up - t * up.dot(t)).normalized()
        side = t.cross(up)
        rings.append([bm.verts.new(p + (up * math.cos(a) * flat + side * math.sin(a)) * rad[i])
                      for a in (2 * math.pi * k / seg for k in range(seg))])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return bm


def smooth_path(pts, steps=8):
    """Catmull-Rom through the points."""
    P = [Vector(p) for p in pts]
    P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for s in range(steps):
            t = s / steps
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-2])
    return out


def cut(target, cutter):
    m = target.modifiers.new('cut', 'BOOLEAN')
    m.object, m.operation, m.solver = cutter, 'DIFFERENCE', 'EXACT'
    apply_mods(target)
    bpy.data.objects.remove(cutter, do_unlink=True)
    target.data.set_sharp_from_angle(angle=math.radians(32))


def apply_mods(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    o.modifiers.clear()
    o.data = me


def planar_uv(o, x0, y0, w, h, flip=False):
    """UV from local x and y, so one picture lies across many faces."""
    me = o.data
    uv = me.uv_layers.active or me.uv_layers.new(name='UVMap')
    for l in me.loops:
        c = me.vertices[l.vertex_index].co
        uv.data[l.index].uv = ((c.x - x0) / w, (c.y - y0) / h)


def join(objs, name):
    """Merge meshes into one draw call per material."""
    bpy.context.view_layer.update()
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    objs[0].data.name = name
    return objs[0]


def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()


def area(name, loc, target, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA')
    l.shape = 'RECTANGLE'
    l.size, l.size_y = size
    l.energy, l.color = power, color
    o = bpy.data.objects.new(name, l)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    aim(o, target)
    return o


def camera(loc, target, fov):
    c = bpy.data.cameras.new('Cam')
    c.sensor_fit = 'VERTICAL'
    c.angle = math.radians(fov)
    o = bpy.data.objects.new('Cam', c)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    aim(o, target)
    bpy.context.scene.camera = o
    return o


def cycles(res, samples=64, transparent=True, world=(0.012, 0.012, 0.018)):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.render.resolution_x, s.render.resolution_y = res
    s.render.film_transparent = transparent
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    p = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            p.compute_device_type = kind
            p.get_devices()
            for dev in p.devices:
                dev.use = dev.type != 'CPU'
            s.cycles.device = 'GPU'
            break
        except Exception:
            continue
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('W')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*world, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    return s


def still(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def export(path, root=None, anim=False):
    for o in bpy.data.objects:
        o.select_set(o.type in {'MESH', 'EMPTY', 'ARMATURE'} and not o.name.startswith('_'))
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=not anim, export_animations=anim, export_image_format='WEBP',
                              export_image_quality=82, export_cameras=False, export_lights=False)
    print('GLB', os.path.getsize(path) // 1024, 'KB', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'faces')


def loft_bm(rings, seg=20, bm=None, at=(0, 0, 0), power=2.0):
    """Stack ellipses: (z, rx, ry[, cx, cy]). power above 2 squares them off."""
    bm = bm or bmesh.new()
    out = []
    for z, rx, ry, *c in rings:
        cx, cy = c if c else (0, 0)
        ring = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            f = lambda v: math.copysign(abs(v) ** (2 / power), v)
            ring.append(bm.verts.new((at[0] + cx + rx * f(math.cos(a)), at[1] + cy + ry * f(math.sin(a)), at[2] + z)))
        out.append(ring)
    for a, b in zip(out, out[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(list(reversed(out[0])))
    bm.faces.new(out[-1])
    return bm


def ball_bm(r, at=(0, 0, 0), scale=(1, 1, 1), sub=2, bm=None):
    bm = bm or bmesh.new()
    m = Matrix.Translation(at) @ Matrix.Diagonal((*scale, 1))
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, matrix=m)
    return bm


def limb_bm(length, r0, r1, seg=14, bm=None, at=(0, 0, 0)):
    """A tapered capsule hanging from the origin along -z."""
    top = [(r0 * math.sin(a), r0 * math.cos(a)) for a in (math.pi / 2 * i / 4 for i in range(5))]
    bot = [(r1 * math.cos(a), -length - r1 * math.sin(a)) for a in (math.pi / 2 * i / 4 for i in range(5))]
    return lathe_bm(top + bot, seg, bm, at)


def box_bm(w, d, h, at=(0, 0, 0), bm=None):
    """Plain box, base at z=0, centred on x and y."""
    bm = bm or bmesh.new()
    m = Matrix.Translation((at[0], at[1], at[2] + h / 2)) @ Matrix.Diagonal((w, d, h, 1))
    bmesh.ops.create_cube(bm, size=1, matrix=m)
    return bm


def plate_bm(outline_pts, t, edge=0.004, bm=None):
    """Extrude a closed outline in the xz plane along y, with a small bevel."""
    bm = bm or bmesh.new()
    n = len(outline_pts)
    P = [Vector((x, z)) for x, z in outline_pts]
    area2 = sum(P[i].x * P[(i + 1) % n].y - P[(i + 1) % n].x * P[i].y for i in range(n))
    s = 1 if area2 > 0 else -1
    N = []
    for i in range(n):
        e = P[(i + 1) % n] - P[i - 1]
        N.append(Vector((-e.y, e.x)).normalized() * s)
    rings = []
    for inset, y in ((edge, -t / 2), (edge * .3, -t / 2 + edge * .3), (0, -t / 2 + edge), (0, t / 2 - edge), (edge * .3, t / 2 - edge * .3), (edge, t / 2)):
        rings.append([bm.verts.new((p.x + q.x * inset, y, p.y + q.y * inset)) for p, q in zip(P, N)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return bm


def closed_path(pts, steps=6):
    n = len(pts)
    P = [Vector(p) for p in pts]
    out = []
    for i in range(n):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % n], P[(i + 2) % n]
        for k in range(steps):
            t = k / steps
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out
