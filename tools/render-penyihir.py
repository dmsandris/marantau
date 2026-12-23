# Render aset 3D orisinal Set Penyihir Besi (Blender sebagai modul Python: pip install bpy).
# Pakai: python3 tools/render-penyihir.py [nama ...]   -> web/gambar/penyihir/*.webp
# Satuan model = satuan gambar kapal (x ke depan, z ke atas), kamera ortografis dari samping.
import bpy, bmesh, math, os, sys, random
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'gambar', 'penyihir')
HIJAU = (0.0, 1.0, 0.045)

def bersih():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(nama, warna, metal=1.0, kasar=0.34, pancar=None, kuat=0.0, noda=True):
    m = bpy.data.materials.new(nama); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*warna, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = kasar
    if pancar:
        b.inputs['Emission Color'].default_value = (*pancar, 1)
        b.inputs['Emission Strength'].default_value = kuat
    elif noda:   # aus: warna & kekasaran tidak rata + lekuk halus
        tc = nt.nodes.new('ShaderNodeTexCoord')
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 0.32; n.inputs['Detail'].default_value = 8
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].position = 0.34; r.color_ramp.elements[0].color = (*[c * 0.34 for c in warna], 1)
        r.color_ramp.elements[1].position = 0.7; r.color_ramp.elements[1].color = (*[min(1, c * 1.5) for c in warna], 1)
        nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
        n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 1.6; n2.inputs['Detail'].default_value = 5
        nt.links.new(tc.outputs['Object'], n2.inputs['Vector'])
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.4
        nt.links.new(n2.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

M = {}
def bahan():
    M['besi'] = mat('besi', (0.13, 0.145, 0.16), 1, 0.36)
    M['gelap'] = mat('gelap', (0.045, 0.052, 0.058), 1, 0.45)
    M['terang'] = mat('terang', (0.34, 0.37, 0.39), 1, 0.3)
    M['kuningan'] = mat('kuningan', (0.42, 0.27, 0.075), 1, 0.33)
    M['tulang'] = mat('tulang', (0.42, 0.44, 0.40), 0.85, 0.36)
    M['api'] = mat('api', (0, 0, 0), 0, 0.5, pancar=HIJAU, kuat=1.25)
    M['inti'] = mat('inti', (0, 0, 0), 0, 0.5, pancar=(0.36, 1.0, 0.3), kuat=1.5)
    M['redup'] = mat('redup', (0, 0, 0), 0, 0.5, pancar=HIJAU, kuat=0.3)
    M['kain'] = mat('kain', (0.004, 0.05, 0.028), 0, 0.85)
    M['hitam'] = mat('hitam', (0.004, 0.005, 0.006), 0, 0.7, noda=False)

def obj(nama, me):
    o = bpy.data.objects.new(nama, me); bpy.context.scene.collection.objects.link(o); return o

def lempeng(pts, y0, tebal, m, bevel=0.7, seg=3):
    """Poligon (x,z) ditebalkan ke arah kamera (-y) lalu dibevel."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y0, z)) for x, z in pts]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, -tebal, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
    me.materials.append(M[m]); o = obj('p', me)
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = seg; md.limit_method = 'ANGLE'
        for p in me.polygons: p.use_smooth = True
        o.modifiers.new('n', 'WEIGHTED_NORMAL').keep_sharp = True
    return o

def cermin(pts):
    return pts + [(-x, z) for x, z in reversed(pts) if abs(x) > 1e-6]

def pipa(titik, jari, m, seg=10):
    """Tabung melengkung meruncing; titik [(x,y,z)], jari per titik."""
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = 6; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(titik) - 1)
    for i, (p, r) in enumerate(zip(titik, jari)):
        bp = sp.bezier_points[i]; bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.radius = r
    sp.resolution_u = seg
    cu.materials.append(M[m]); o = bpy.data.objects.new('c', cu); bpy.context.scene.collection.objects.link(o); return o

def kerucut(p0, p1, r0, r1, m, n=20):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r0, radius2=r1, depth=d.length)
    me = bpy.data.meshes.new('k'); bm.to_mesh(me); bm.free(); me.materials.append(M[m])
    for p in me.polygons: p.use_smooth = len(p.vertices) == 4
    o = obj('k', me); o.location = (p0 + p1) / 2; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); return o

def bola(p, r, m, skala=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r)
    me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); me.materials.append(M[m])
    for f in me.polygons: f.use_smooth = True
    o = obj('s', me); o.location = p; o.scale = skala; return o

def cincin(p, R, r, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=96, minor_segments=16, location=p, rotation=rot)
    o = bpy.context.object; o.data.materials.append(M[m])
    for f in o.data.polygons: f.use_smooth = True
    return o

def paku(x, y, z, r, m='terang'):
    bola((x, y, z), r, m)

def cahaya(p, warna, daya, ukuran=1.0, jenis='POINT'):
    l = bpy.data.lights.new('l', jenis); l.color = warna; l.energy = daya
    if jenis == 'POINT': l.shadow_soft_size = ukuran
    o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o); o.location = p; return o

def matahari(arah, warna, daya, sudut=0.2):
    l = bpy.data.lights.new('s', 'SUN'); l.color = warna; l.energy = daya; l.angle = sudut
    o = bpy.data.objects.new('s', l); bpy.context.scene.collection.objects.link(o)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(arah).to_track_quat('Z', 'Y'); return o

def panggung(x0, x1, z0, z1, ppu, nama, sampel=48, naik=0.0, rim=True):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
    lebar, tinggi = x1 - x0, z1 - z0
    cam.ortho_scale = max(lebar, tinggi)
    o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o)
    tengah = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2))
    o.location = tengah + Vector((0, -400 * math.cos(naik), 400 * math.sin(naik)))
    o.rotation_euler = (math.pi / 2 - naik, 0, 0); sc.camera = o
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -0.6; mr.inputs['From Max'].default_value = 0.9; nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.01, 0.045, 0.03, 1); e[1].position = 1.0; e[1].color = (0.55, 0.68, 0.85, 1)
    a = rp.color_ramp.elements.new(0.46); a.color = (0.05, 0.065, 0.085, 1)
    b = rp.color_ramp.elements.new(0.6); b.color = (0.42, 0.47, 0.55, 1)
    nt.links.new(mr.outputs['Result'], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.85
    matahari((-0.55, -0.65, 0.62), (1.0, 0.93, 0.84), 3.6)        # kunci: kiri-atas-depan
    if rim:
        matahari((0.85, 0.45, 0.1), (0.02, 1.0, 0.08), 4.2)         # pinggiran hijau dari belakang-kanan
        matahari((-0.8, 0.5, -0.2), (0.25, 0.45, 1.0), 1.4)        # pinggiran biru
    sc.render.engine = 'CYCLES'; sc.cycles.samples = sampel; sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = round(lebar * ppu); sc.render.resolution_y = round(tinggi * ppu)
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 90
    sc.render.filepath = os.path.abspath(os.path.join(OUT, nama + '.webp'))
    bpy.ops.render.render(write_still=True)
    print('jadi', nama, sc.render.resolution_x, sc.render.resolution_y, os.path.getsize(sc.render.filepath))

# ---------------- lentera: sangkar besi bermahkota duri (titik asal = bibir lentera) ----------------
def lentera():
    bersih(); bahan()
    R, Rb, zb = 8.4, 4.6, -10.0
    cincin((0, 0, 0), R, 1.15, 'besi'); cincin((0, 0, -1.9), R - 0.35, 0.45, 'kuningan'); cincin((0, 0, zb), Rb, 0.9, 'besi')
    for i in range(12):
        a = i / 12 * math.tau + 0.13; c, s = math.cos(a), math.sin(a)
        t = 6.4 if i % 2 == 0 else 3.6
        pipa([(R * c, R * s, 0.4), (R * 1.13 * c, R * 1.13 * s, t * 0.55), (R * 1.08 * c, R * 1.08 * s, t)], [0.85, 0.5, 0.02], 'besi')
        paku(R * 1.14 * c, R * 1.14 * s, -0.1, 0.5, 'kuningan')
    for i in range(8):
        a = i / 8 * math.tau + 0.39; c, s = math.cos(a), math.sin(a)
        pipa([(R * c, R * s, -0.4), (R * 1.02 * c, R * 1.02 * s, -4.6), (Rb * c, Rb * s, zb)], [0.62, 0.55, 0.5], 'besi')
    kerucut((0, 0, zb - 0.2), (0, 0, zb - 3.2), Rb + 0.3, 1.9, 'gelap')
    bola((0, 0, zb - 4.0), 1.7, 'kuningan')
    kerucut((0, 0, zb - 4.8), (0, 0, zb - 11.0), 1.3, 0.02, 'besi')
    for sx in (-1, 1):
        pipa([(sx * 1.4, 0, zb - 3.8), (sx * 5.4, 0, zb - 4.6), (sx * 6.6, 0, zb - 1.6)], [0.75, 0.45, 0.02], 'besi')
    # tiga rantai ke cincin gantung
    atas = Vector((0, 0, 21))
    for i in range(3):
        a = i / 3 * math.tau - math.pi / 2 + 0.5; kaki = Vector((R * math.cos(a), R * math.sin(a), 1.0))
        d = atas - kaki; n = 11
        for k in range(n):
            p = kaki + d * ((k + 0.5) / n); q = d.to_track_quat('X', 'Z')
            o = cincin(tuple(p), 0.95, 0.27, 'terang'); o.scale = (1.45, 1, 1)
            o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q if k % 2 == 0 else q @ Vector((1, 0, 0)).rotation_difference(Vector((1, 0, 0))) @ __import__('mathutils').Quaternion((1, 0, 0), math.pi / 2)
    cincin(tuple(atas + Vector((0, 0, 1.6))), 1.8, 0.55, 'besi', (math.pi / 2, 0, 0))
    bola((0, 0, -4.6), 3.1, 'redup', (1, 1, 1.25))
    cahaya((0, 0, -1.5), (0.02, 1.0, 0.08), 5200, 2.5)
    panggung(-12, 12, -23, 25, 9, 'lentera', 64, naik=0.17)

# ---------------- haluan: kepala naga besi (titik asal = pangkal leher, moncong ke +x) ----------------
def naga():
    bersih(); bahan()
    # leher bersisik: lempeng bertindih
    for i in range(7):
        x = -20 + i * 4.1; z = -9 + i * 2.05 - (i * i) * 0.12; r = 9.6 - i * 0.55
        lempeng([(x - 3, z - r * 0.85), (x + 4.6, z - r * 0.55), (x + 7.4, z + r * 0.15), (x + 3.4, z + r * 0.95), (x - 2.4, z + r * 0.72), (x - 0.4, z)], -0.4 - i * 0.16, 3.6 + i * 0.1, 'besi' if i % 2 else 'gelap', 1.3)
        kerucut((x, -2, z + r * 0.8), (x - 7.5, -2, z + r * 0.8 + 6.5 - i * 0.2), 1.5, 0.02, 'terang')
        paku(x + 2.6, -4.6 - i * 0.2, z, 0.7, 'kuningan')
    # rongga mulut menyala
    lempeng([(4, 1.2), (24, 3.2), (23, -6.2), (8, -5.2)], 0.2, 0.8, 'redup', 0.2)
    bola((9, 0.4, -1.6), 2.6, 'api', (1.3, 0.4, 0.8))
    cahaya((14, -6, -1.5), (0.02, 1.0, 0.08), 2600, 2)
    # tengkorak & moncong atas
    lempeng([(-5, 3), (-4, 10), (2, 14), (9, 13), (14, 9.4), (22, 8.2), (28, 5.4), (29.4, 1.0), (27.2, -1.4), (25.4, 2.2), (17, 2.6), (10, 1.0), (3, -1.2)], -2.2, 4.4, 'besi', 1.5, 4)
    lempeng([(6, 10.4), (13, 8.6), (22, 7.4), (26.6, 4.8), (20, 4.6), (12, 4.8), (6, 6.4)], -6.4, 1.3, 'gelap', 0.6)
    lempeng([(14.5, 9.2), (21.5, 8.6), (27, 5.8), (20.5, 7.0)], -7.4, 0.9, 'kuningan', 0.35)
    # rahang bawah
    lempeng([(-3, -2), (6, -5.6), (15, -8.4), (23.4, -7.4), (24.6, -9.2), (20, -12.4), (10, -12.6), (1, -10.4), (-5, -6.4)], -2.0, 3.8, 'besi', 1.3, 4)
    lempeng([(1, -6), (10, -9.4), (19, -10.2), (10, -11.4), (2, -9.4)], -5.6, 1.0, 'kuningan', 0.4)
    # sendi rahang
    cincin((0.4, -6.6, -1.8), 3.2, 0.9, 'kuningan', (math.pi / 2, 0, 0)); bola((0.4, -6.2, -1.8), 1.8, 'terang')
    # alis menukik + mata
    lempeng([(1.5, 9.6), (7, 12.6), (16.6, 8.2), (15.4, 6.8), (8.4, 8.2)], -6.6, 2.4, 'gelap', 0.8)
    lempeng([(6.2, 6.4), (8.2, 7.9), (14.2, 6.6), (10.4, 5.3)], -6.9, 0.7, 'inti', 0.25)
    cahaya((10, -9.5, 6.4), (0.04, 1.0, 0.1), 260, 0.6)
    # taring
    for x, z, p, w in [(10.5, 1.2, 4.4, 1.0), (14.5, 2.2, 3.0, 0.8), (19, 2.8, 5.6, 1.15), (23.2, 2.6, 3.0, 0.8), (26.4, 1.2, 6.4, 1.2)]:
        pipa([(x, -5.2, z), (x + 0.3, -5.6, z - p * 0.55), (x - 0.8, -5.6, z - p)], [w, w * 0.62, 0.02], 'tulang')
    for x, z, p, w in [(9, -6.4, 3.4, 0.85), (13.6, -7.8, 4.6, 1.0), (18, -8.0, 3.0, 0.8), (22.8, -7.6, 5.2, 1.05)]:
        pipa([(x, -5.0, z), (x + 0.2, -5.4, z + p * 0.55), (x - 0.7, -5.4, z + p)], [w, w * 0.62, 0.02], 'tulang')
    # cula moncong
    pipa([(24, -3, 7.0), (27, -3, 10.5), (26, -3, 14.4)], [1.5, 0.9, 0.02], 'tulang')
    # tanduk utama & kedua
    for y, sk, m in [(-5.4, 1.0, 'tulang'), (2.6, 0.86, 'gelap')]:
        pipa([(3 , y, 11.6), (-4 * sk, y, 19.6 * sk), (-15 * sk, y, 21.4 * sk), (-24 * sk, y, 18.4 * sk)], [2.7, 2.0, 1.15, 0.03], m)
        pipa([(0, y, 7.2), (-8 * sk, y, 9.4), (-17 * sk, y, 8.0)], [1.7, 1.05, 0.03], m)
        for k in range(4):
            cincin((1.2 - k * 2.3, y, 13.4 + k * 1.75), 2.55 - k * 0.3, 0.32, 'kuningan', (0, -0.82 + k * 0.17, 0))
    # sirip pipi
    for a in [(-12, -3.4), (-11, -9.4), (-7, -13.6)]:
        pipa([(-1, -4, -4), ((a[0] - 1) / 2, -5, (a[1] - 3) / 2), (a[0], -4, a[1])], [1.3, 0.8, 0.02], 'terang')
    for x, z in [(4, 4), (18.6, 5.8), (23.6, 4.2), (5, -8), (16, -10.4)]:
        paku(x, -7.4 if z > 0 else -6.0, z, 0.55, 'terang')
    panggung(-27, 32, -18, 25, 8, 'naga', 56)

# ---------------- penghuni: penjaga zirah tinggi bertanduk, memegang tongkat sihir (kaki di z=0) ----------------
def penjaga():
    bersih(); bahan()
    # jubah compang-camping di belakang
    lempeng([(-7, 41), (7, 41), (11, 26), (13.4, 3), (10, 7), (8.6, 0.6), (5.6, 6), (2.6, 1.4), (0, 7), (-3.4, 0.8), (-6, 6.4), (-9.6, 1.6), (-11, 8), (-14.4, 4), (-11.6, 26)], 3.4, 0.7, 'kain', 0.3)
    for s in (-1, 1):
        lempeng([(s * 1.4, 22), (s * 5.6, 22), (s * 6.0, 13), (s * 4.2, 11.4), (s * 2.0, 13)], 0.6, 3.2, 'gelap', 1.1)      # paha
        lempeng([(s * 2.0, 12), (s * 6.4, 12), (s * 6.0, 3), (s * 3.2, 2.4)], 0.2, 3.6, 'besi', 1.2)                          # tulang kering
        kerucut((s * 4.2, -3.6, 12.4), (s * 6.6, -5.4, 16.4), 1.5, 0.02, 'terang'); bola((s * 4.2, -3.4, 12.2), 1.6, 'kuningan')
        lempeng([(s * 2.4, 3), (s * 6.6, 3.2), (s * 8.8, 0), (s * 2.2, 0)], -0.4, 4.6, 'gelap', 0.9)                        # sepatu
    # pinggul: pelat bertindih
    for i, (w, z) in enumerate([(6.0, 24.6), (6.8, 22.0), (7.6, 19.2)]):
        lempeng(cermin([(0, z + 2.2), (w, z + 1.4), (w + 0.9, z - 2.0), (1.6, z - 2.6), (0, z - 4.2)]), -1.8 + i * 0.7, 2.6, 'besi' if i != 1 else 'gelap', 0.7)
    lempeng(cermin([(0, 27), (5.4, 26.4), (5.2, 24.4), (0, 23.4)]), -4.6, 1.2, 'kuningan', 0.4)
    lempeng([(-2.2, 24), (2.2, 24), (3.2, 10), (0, 6.6), (-3.2, 10)], -4.4, 0.6, 'kain', 0.25)
    # dada
    lempeng(cermin([(0, 26.4), (4.6, 27), (8.6, 35), (9.0, 40), (4.0, 42.6), (0, 41.4)]), -1.0, 4.2, 'besi', 1.8, 4)
    lempeng(cermin([(0, 29), (2.2, 31), (6.6, 38.6), (4.6, 40.4), (0, 36.4)]), -5.4, 0.8, 'gelap', 0.45)
    cincin((0, -6.4, 35.0), 2.5, 0.55, 'kuningan', (math.pi / 2, 0, 0))
    bola((0, -6.0, 35.0), 1.7, 'api', (1, 0.5, 1)); cahaya((0, -10, 35), (0.02, 1.0, 0.08), 520, 1)
    # leher & helm
    lempeng(cermin([(0, 40.4), (3.8, 41.6), (3.0, 45), (0, 45)]), -3.4, 2.0, 'gelap', 0.6)
    lempeng(cermin([(0, 43.0), (2.2, 43.6), (4.2, 46.6), (4.3, 51.2), (2.6, 53.6), (0, 54.6)]), -2.6, 4.2, 'besi', 1.5, 4)
    lempeng([(-3.7, 50.6), (-0.5, 48.9), (-0.45, 45.2), (0.45, 45.2), (0.5, 48.9), (3.7, 50.6), (3.3, 49.0), (0, 47.4), (-3.3, 49.0)], -6.9, 0.4, 'hitam', 0.1)
    for s in (-1, 1):
        lempeng([(s * 0.7, 48.8), (s * 3.3, 50.2), (s * 2.8, 49.1)], -7.35, 0.25, 'inti', 0.05)
        pipa([(s * 3.4, -3.4, 51.4), (s * 8.4, -3.2, 54), (s * 9.4, -2.6, 59.4), (s * 7.2, -2.4, 63.6)], [1.6, 1.1, 0.65, 0.02], 'tulang')
        pipa([(s * 3.9, -3.6, 47.4), (s * 6.4, -4.0, 46.4), (s * 7.4, -4.0, 49.6)], [0.85, 0.5, 0.02], 'tulang')
    lempeng([(-0.9, 51.6), (0, 58.4), (0.9, 51.6)], -5.6, 1.2, 'kuningan', 0.35)
    cahaya((0, -10, 49.4), (0.04, 1.0, 0.1), 90, 0.5)
    # bahu berlapis berduri
    for s in (-1, 1):
        for i, (dx, dz) in enumerate([(0, 0), (1.5, -3.0), (2.7, -5.8)]):
            lempeng([(s * (5.6 + dx), 42.6 + dz), (s * (10.0 + dx), 44.0 + dz), (s * (13.8 + dx), 40.6 + dz), (s * (13.2 + dx), 37.2 + dz), (s * (8.4 + dx), 39.0 + dz)], -4.6 + i * 1.0, 3.4, 'besi' if i == 0 else 'gelap', 1.0)
        pipa([(s * 10.4, -5, 43.4), (s * 13.0, -5, 48.0), (s * 12.6, -5, 52.6)], [1.35, 0.75, 0.02], 'terang')
        pipa([(s * 12.6, -4.6, 41.4), (s * 16.6, -4.6, 43.8), (s * 18.4, -4.6, 47.6)], [1.1, 0.6, 0.02], 'terang')
        paku(s * 10.6, -8.3, 41.2, 0.8, 'kuningan')
    # lengan kiri turun dengan cakar
    pipa([(-12, -2, 37), (-15, -2.4, 29.4), (-14.4, -3.6, 22)], [2.3, 1.9, 1.7], 'gelap')
    lempeng([(-17, 27.4), (-12.6, 28), (-12.2, 21), (-16.6, 20.6)], -4.0, 2.6, 'besi', 0.9)
    for k in range(4):
        x = -16.6 + k * 1.45
        pipa([(x, -5, 20.4), (x - 0.7, -5.4, 17.4), (x + 0.5, -5.6, 15.0)], [0.66, 0.45, 0.02], 'terang')
    # lengan kanan memegang tongkat
    pipa([(12, -2, 37), (16.2, -3, 31), (16.6, -5.4, 27.4)], [2.3, 1.9, 1.7], 'gelap')
    pipa([(16.8, -6.4, 1), (16.8, -6.4, 27), (16.8, -6.4, 52)], [0.85, 0.9, 0.85], 'besi', 4)
    for z in (6, 22, 33, 46): cincin((16.8, -6.4, z), 1.15, 0.4, 'kuningan')
    lempeng([(14.6, 29.6), (19.0, 29.8), (19.2, 25.2), (14.8, 25.0)], -7.2, 2.2, 'besi', 0.9)
    kerucut((16.8, -6.4, 1.4), (16.8, -6.4, -0.6), 1.2, 0.1, 'terang')
    bola((16.8, -6.4, 58), 3.0, 'api'); bola((16.8, -8.8, 58.6), 1.25, 'inti')
    for s in (-1, 1):
        pipa([(16.8, -6.4, 51.6), (16.8 + s * 4.6, -6.6, 55.4), (16.8 + s * 4.0, -6.8, 60.6), (16.8 + s * 1.2, -6.8, 63.6)], [1.1, 0.8, 0.55, 0.02], 'terang')
    cahaya((16.8, -11, 57), (0.02, 1.0, 0.08), 1500, 1.5)
    panggung(-20, 24, -1.5, 66, 7, 'penjaga', 56)

# ---------------- lambang layar: tengkorak besi bertanduk dalam gelang ritual (pusat di 0,0; jari-jari 20) ----------------
def lambang():
    bersih(); bahan()
    cincin((0, 0, 0), 17.6, 1.5, 'kuningan', (math.pi / 2, 0, 0)); cincin((0, 0, 0), 13.6, 0.55, 'kuningan', (math.pi / 2, 0, 0))
    for i in range(8):
        a = i / 8 * math.tau + math.pi / 8; c, s = math.cos(a), math.sin(a)
        kerucut((c * 18.2, 0, s * 18.2), (c * 23.6, 0, s * 23.6), 1.9, 0.02, 'terang')
        paku(c * 17.6, -1.6, s * 17.6, 1.0, 'terang')
    random.seed(4)
    for i in range(16):
        a = i / 16 * math.tau; c, s = math.cos(a), math.sin(a); tx, tz = -s, c
        p = lambda u, v: (c * (15.6 + u) + tx * v, s * (15.6 + u) + tz * v)
        d = random.choice((-1, 1))
        for A, B in [((-1.1, 0), (1.1, 0)), ((0.2, 0), (1.0, d * 0.85)), ((-0.5, 0), (-1.1, -d * 0.7))]:
            pipa([(p(*A)[0], -0.6, p(*A)[1]), (p(*B)[0], -0.6, p(*B)[1])], [0.19, 0.19], 'api', 2)
    lempeng(cermin([(0, 9.6), (3.0, 8.0), (7.6, 7.2), (9.4, 2.6), (6.4, -0.8), (7.0, -4.0), (4.0, -4.6), (3.6, -10.4), (1.6, -9.0), (0, -12.4)]), 0.4, 3.4, 'tulang', 1.3, 4)
    lempeng(cermin([(0, 9.4), (1.7, 7.0), (0.9, 1.0), (0, -0.6)]), -3.2, 0.9, 'terang', 0.45)
    for s in (-1, 1):
        lempeng([(s * 1.0, -0.6), (s * 7.6, 3.8), (s * 6.4, -0.4), (s * 2.8, -2.6)], -3.05, 0.5, 'hitam', 0.15)
        lempeng([(s * 2.0, -0.9), (s * 6.4, 2.1), (s * 5.4, -0.2), (s * 3.1, -1.4)], -3.65, 0.3, 'api', 0.1)
        lempeng([(s * 0.8, 3.2), (s * 7.4, 6.4), (s * 8.4, 4.2), (s * 1.0, 0.8)], -3.4, 1.4, 'gelap', 0.55)
        pipa([(s * 6.0, -1.0, 6.0), (s * 13.4, -1.4, 7.4), (s * 15.0, -1.8, 14.0), (s * 11.6, -1.8, 21.4)], [2.5, 1.8, 1.05, 0.03], 'tulang')
        pipa([(s * 7.6, -0.6, 1.0), (s * 12.2, -1.0, -1.2), (s * 13.2, -1.0, -6.4)], [1.4, 0.85, 0.02], 'tulang')
    lempeng([(0, -2.6), (1.3, -5.8), (0, -5.0), (-1.3, -5.8)], -3.05, 0.5, 'hitam', 0.1)
    for k in range(-2, 3):
        lempeng([(k * 1.35 - 0.5, -6.9), (k * 1.35 + 0.5, -6.9), (k * 1.35, -9.0 + abs(k) * 0.25)], -3.1, 0.45, 'hitam', 0.08)
    cahaya((0, -9, 0.6), (0.02, 1.0, 0.08), 320, 1)
    panggung(-25, 25, -25, 25, 9, 'lambang', 56)

# ---------------- zirah lambung (koordinat kapal: x -72..72, z -22..48 = y -48..22) ----------------
def zirah():
    bersih(); bahan(); random.seed(11)
    lempeng([(-76, -26), (76, -26), (76, 52), (-76, 52)], 2.0, 0.5, 'hitam', 0)
    def baris(z0, z1, lebar, geser, y, m):
        x = -78 + geser
        while x < 78:
            lempeng([(x + 0.25, z1), (x + lebar - 0.25, z1), (x + lebar - 0.25, z0 + 2.6), (x + lebar / 2, z0), (x + 0.25, z0 + 2.6)], y, 1.7, m, 0.75)
            for px in (x + 1.7, x + lebar - 1.7):
                paku(px, y - 1.9, z1 - 1.7, 0.55, 'terang')
            x += lebar
    baris(28, 50, 13, 0, 0.6, 'gelap')
    baris(14.2, 29, 10.5, 4, -0.2, 'besi')
    baris(1.4, 15.4, 10.5, 9, -1.0, 'gelap')
    baris(-11.4, 2.8, 10.5, 3, -1.8, 'besi')
    baris(-24, -9.4, 10.5, 8, -2.6, 'gelap')
    # gelagar kuningan + taji
    for z, t, m in [(29, 1.5, 'kuningan'), (2.6, 1.0, 'kuningan'), (-10.4, 0.7, 'terang')]:
        pipa([(-78, -5.0, z), (0, -5.0, z), (78, -5.0, z)], [t, t, t], m, 2)
        x = -74
        while x < 76:
            paku(x, -5.0 - t, z, t * 0.62, 'terang'); x += 6.4
    # tulang rusuk tegak bertaring
    for x in (-52, -26, 0, 26, 52):
        lempeng([(x - 1.9, 29), (x + 1.9, 29), (x + 1.3, -6), (x, -12), (x - 1.3, -6)], -4.4, 2.6, 'besi', 0.9)
        for z in (24, 14, 6, -2): paku(x, -7.4, z, 0.8, 'kuningan')
    # alur rune tertanam menyala
    for i, x in enumerate([-39, -13, 13, 39]):
        lempeng([(x - 8, 26), (x + 8, 26), (x + 10, 17.6), (x + 8, 9.2), (x - 8, 9.2), (x - 10, 17.6)], -3.6, 1.6, 'gelap', 0.8)
        cincin((x, -6.0, 17.6), 6.0, 0.55, 'kuningan', (math.pi / 2, 0, 0))
        d = random.choice((-1, 1))
        for A, B in [((0, -4.4), (0, 4.4)), ((0, 3.0), (d * 2.9, 0.4)), ((0, -0.6), (-d * 2.6, -3.0)), ((d * 2.9, 0.4), (d * 2.9, -2.4))]:
            pipa([(x + A[0], -5.8, 17.6 + A[1]), (x + B[0], -5.8, 17.6 + B[1])], [0.42, 0.42], 'api', 2)
        cahaya((x, -10, 17.6), (0.02, 1.0, 0.08), 150, 1)
    panggung(-72, 72, -22, 48, 6, 'zirah', 40, rim=False)

# ---------------- mata terkutuk: gelang armila berputar mengelilingi bola mata (12 bingkai) ----------------
def mata():
    for f in range(12):
        bersih(); bahan()
        p = f / 12 * math.pi
        cincin((0, 0, 0), 14.0, 1.05, 'kuningan', (math.pi / 2 - 0.25, p, 0))
        cincin((0, 0, 0), 11.6, 0.8, 'besi', (p, 0.5, 0.4))
        cincin((0, 0, 0), 9.4, 0.65, 'terang', (0.6, -0.7, p + 0.3))
        for i in range(8):
            a = i / 8 * math.tau + p / 4
            kerucut((math.cos(a) * 15.0, 2, math.sin(a) * 15.0), (math.cos(a) * 19.6, 2, math.sin(a) * 19.6), 1.3, 0.02, 'terang')
        bola((0, 0, 0), 6.4, 'redup')
        bola((0, -5.0, 0), 3.2, 'inti', (1.0, 0.6, 1.25))
        bola((0, -7.3, 0), 1.5, 'hitam', (0.45, 0.4, 2.0))
        for s in (1, -1):
            lempeng([(-8.4, 0), (-4, s * 5.2), (0, s * 6.4), (4, s * 5.2), (8.4, 0), (4, s * 3.0), (0, s * 3.9), (-4, s * 3.0)], -5.2, 1.6, 'besi', 0.6)
        cahaya((0, -13, 0), (0.02, 1.0, 0.08), 650, 1.5)
        panggung(-20, 20, -20, 20, 4.4, 'mata_%02d' % f, 32)
    from PIL import Image
    nama = [os.path.join(OUT, 'mata_%02d.webp' % f) for f in range(12)]
    lembar = Image.new('RGBA', (176 * 12, 176))
    for f, n in enumerate(nama):
        lembar.paste(Image.open(n).convert('RGBA'), (176 * f, 0)); os.remove(n)
    lembar.save(os.path.join(OUT, 'mata.webp'), quality=88, method=6)

SEMUA = {'lentera': lentera, 'naga': naga, 'penjaga': penjaga, 'lambang': lambang, 'zirah': zirah, 'mata': mata}
os.makedirs(OUT, exist_ok=True)
for n in (sys.argv[1:] or SEMUA):
    SEMUA[n]()
