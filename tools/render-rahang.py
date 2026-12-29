# Bentuk Kapal "Rahang Palung": bangkai kapal yang menyatu dengan makhluk palung laut. Haluannya kepala berahang jarum
# dengan umpan lentera, lambung papan busuk bertambal besi karat, tiang miring, dan awak tengkorak.
# Desain orisinal Marantau. Butuh: pip install bpy numpy pillow.
# Pakai: python3 tools/render-rahang.py [badan tiang atas bawah mangsa arwah tangan awak]  -> web/gambar/rahang/*.webp   (UJI=1: awak hanya bingkai 0)
import os, sys, math, random

_DIR = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_DIR, 'render-naga-langit.py')).read().split('# ---------------- naga Eropa')[0])
from mathutils import noise

OUT = os.path.join(_DIR, '..', 'web', 'gambar', 'rahang')
os.makedirs(OUT, exist_ok=True)
lembar.__globals__['OUT'] = OUT

def bahan_palung():
    M['papan'] = mat('papan', (0.030, 0.024, 0.022), 0.0, 0.82)
    M['papan2'] = mat('papan2', (0.016, 0.013, 0.014), 0.0, 0.86)
    M['papan3'] = mat('papan3', (0.050, 0.038, 0.033), 0.0, 0.8)
    M['dalam'] = mat('dalam', (0.006, 0.004, 0.004), 0, 0.95, noda=False)
    M['karat'] = mat('karat', (0.052, 0.022, 0.014), 0.6, 0.6)
    M['karat2'] = mat('karat2', (0.034, 0.018, 0.014), 0.65, 0.55)
    M['besi'] = mat('besi', (0.05, 0.042, 0.04), 0.8, 0.5)
    M['kulit'] = bersisik('kulit', (0.052, 0.044, 0.040), 0.12, 0.6, 0.42, 1.1)
    M['kulit2'] = bersisik('kulit2', (0.036, 0.030, 0.030), 0.12, 0.62, 0.6, 0.9)
    M['tulang'] = mat('tulangR', (0.36, 0.325, 0.26), 0.0, 0.62)
    M['tulang2'] = mat('tulang2', (0.19, 0.165, 0.13), 0.0, 0.7)
    M['gigi'] = mat('gigiR', (0.40, 0.35, 0.25), 0.05, 0.38)
    M['gusi'] = mat('gusi', (0.045, 0.008, 0.010), 0.0, 0.5)
    M['teritip'] = mat('teritip', (0.115, 0.10, 0.078), 0.0, 0.8)
    M['ganggang'] = mat('ganggang', (0.022, 0.032, 0.016), 0.0, 0.6)
    TK.clear()
    for nama in ('tulang', 'tulang2', 'gigi'):
        nt = M[nama].node_tree; b = nt.nodes['Principled BSDF']; asal = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].is_linked else None
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 2.4; ao.samples = 8
        g = nt.nodes.new('ShaderNodeMath'); g.operation = 'POWER'; g.inputs[1].default_value = 1.6; nt.links.new(ao.outputs['AO'], g.inputs[0])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = (0.006, 0.004, 0.004, 1); nt.links.new(g.outputs[0], mx.inputs['Factor'])
        if asal: nt.links.new(asal, mx.inputs['B'])
        else: mx.inputs['B'].default_value = b.inputs['Base Color'].default_value
        nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    M['bara'] = mat('bara', (0, 0, 0), 0, 0.5, pancar=(0.45, 0.72, 0.78), kuat=0.05)
    M['mata'] = mat('mataR', (0, 0, 0), 0, 0.5, pancar=(1.0, 0.03, 0.02), kuat=2.6)
    M['matabara'] = mat('matabara', (0, 0, 0), 0, 0.5, pancar=(1.0, 0.02, 0.015), kuat=2.2)
    M['arwah'] = mat('arwah', (0, 0, 0), 0, 0.5, pancar=(0.62, 0.92, 0.95), kuat=1.5)
    M['kainR'] = mat('kainR', (0.012, 0.010, 0.012), 0, 0.92)
    M['kainB'] = mat('kainB', (0.007, 0.006, 0.008), 0, 0.92)

def potret(x0, x1, z0, z1, ppu, nama, sampel=32, kunci=2.5):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
    lebar, tinggi = x1 - x0, z1 - z0; cam.ortho_scale = max(lebar, tinggi)
    o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o)
    o.location = ((x0 + x1) / 2, -600, (z0 + z1) / 2); o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -0.7; mr.inputs['From Max'].default_value = 0.9; nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.02, 0.028, 0.035, 1); e[1].position = 1.0; e[1].color = (0.50, 0.56, 0.62, 1)
    a = rp.color_ramp.elements.new(0.45); a.color = (0.010, 0.011, 0.015, 1)
    b = rp.color_ramp.elements.new(0.68); b.color = (0.17, 0.20, 0.235, 1)
    nt.links.new(mr.outputs['Result'], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], bg.inputs['Color'])
    matahari((-0.3, -0.42, 0.86), (0.86, 0.93, 1.0), kunci)
    matahari((0.75, 0.55, 0.3), (0.55, 0.80, 0.92), 4.0); matahari((-0.72, 0.55, 0.3), (0.40, 0.55, 0.72), 4.6); matahari((0.25, -0.25, -0.93), (0.5, 0.05, 0.05), 0.7)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = sampel; sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = round(lebar * ppu); sc.render.resolution_y = round(tinggi * ppu)
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 88
    sc.render.filepath = os.path.abspath(os.path.join(OUT, nama + '.webp'))
    bpy.ops.render.render(write_still=True)
    print('jadi', nama, sc.render.resolution_x, sc.render.resolution_y, os.path.getsize(sc.render.filepath), flush=True)

def sip(x, xs, ys): return float(np.interp(x, xs, ys))
def teritip(x, y, z, n, sebar, s=1.0):
    for _ in range(n):
        px, pz = x + random.gauss(0, sebar), z + abs(random.gauss(0, sebar * 0.6)); r = random.uniform(0.6, 1.5) * s
        kerucut((px, y, pz), (px + random.uniform(-0.3, 0.3), y - r * 1.2, pz + r * 0.3), r, r * 0.45, 'teritip', 9)
        bola((px, y - r * 1.05, pz + r * 0.3), r * 0.24, 'papan2')
def juntai(x, y, z, pj, m='ganggang', r=0.45, condong=0.0):   # ganggang atau tali putus menggantung
    pts = [(x + condong * u * pj + math.sin(u * 5 + x) * 0.9 * u, y - 0.4 * math.sin(u * 3), z - pj * u) for u in (0, 0.33, 0.66, 1)]
    pipa(pts, [r, r * 1.15, r * 0.8, 0.06], m, 5)
def rantai(p0, p1, kendur, R=1.5, r=0.42):
    p0, p1 = Vector(p0), Vector(p1); n = max(3, int((p1 - p0).length / (R * 1.45)))
    for i in range(n + 1):
        u = i / n; p = p0.lerp(p1, u); p.z -= kendur * 4 * u * (1 - u)
        d = (p1 - p0); d.z -= kendur * 4 * (1 - 2 * u); ang = math.atan2(d.z, d.x)
        cincin(tuple(p), R, r, 'karat2', (math.pi / 2 if i % 2 else 0.35, -ang, 0)).scale = (1.25, 0.8, 1)

TK = {}
def _satu(objs):
    for o in bpy.context.scene.collection.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return bpy.context.view_layer.objects.active
def _kulit(objs, potong, voxel, nama_mat):
    """Lebur bentuk jadi satu tulang, lalu pahat rongganya."""
    o = _satu(objs); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = 0.5; m.iterations = 5
    if potong:
        c = _satu(potong); m = c.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel * 0.8; m = o.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = c; m.solver = 'EXACT'; m.use_self = False
        m = o.modifiers.new('r2', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m = o.modifiers.new('s2', 'SMOOTH'); m.factor = 0.5; m.iterations = 2
    for q in bpy.context.scene.collection.objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.convert(target='MESH')
    me = o.data.copy(); me.materials.clear(); me.materials.append(M[nama_mat])
    for f in me.polygons: f.use_smooth = True
    bpy.data.objects.remove(o)
    if potong: bpy.data.objects.remove(c)
    return me
def _bagian_tengkorak():
    b = lambda p, r_, k=(1, 1, 1), z=0.0: _putar(bola(p, r_, 'tulang', k), z)
    def _putar(o, a): o.rotation_euler = (0, a, 0); return o
    TK.clear()
    inti = [b((0, 0.9, 1.2), 2.6, (0.87, 1.2, 1.0)), b((0, -0.9, 1.5), 1.95, (1.02, 0.75, 0.86)), b((0, -1.6, -1.9), 1.25, (1.0, 0.9, 1.05)), b((0, -2.25, 0.1), 0.5, (0.7, 0.8, 1.7)), b((0, 0.2, -1.0), 1.5, (0.95, 1.1, 0.9))]
    for k in (-1, 1): inti += [b((k * 1.0, -2.0, 1.0), 0.86, (1.22, 0.75, 0.46), k * -0.3), b((k * 1.5, -1.55, -1.0), 0.72, (1.0, 0.9, 0.7), k * 0.45), pipa([(k * 1.7, -1.3, -0.95), (k * 2.12, -0.4, -0.85), (k * 2.05, 0.8, -0.7)], [0.42, 0.3, 0.36], 'tulang', 5)]
    potong = []
    for k in (-1, 1): potong += [b((k * 1.08, -2.75, -0.04), 1.08, (1.0, 1.6, 0.92), k * -0.42), b((k * 0.26, -2.7, -1.05), 0.44, (0.62, 1.6, 1.15), k * -0.3), b((k * 1.95, -2.1, -2.35), 0.92, (0.85, 1.1, 1.2)), b((k * 3.0, -1.1, 0.8), 1.05, (0.8, 1.3, 1.1))]
    TK['kepala'] = _kulit(inti, potong, 0.13, 'tulang')
    rahang = [b((0, -1.75, -2.3), 0.72, (1.35, 0.7, 0.8))]
    for k in (-1, 1): rahang.append(pipa([(0, -1.95, -2.35), (k * 1.25, -1.35, -2.2), (k * 1.75, -0.1, -1.6), (k * 1.8, 0.35, 0.1)], [0.62, 0.55, 0.55, 0.32], 'tulang', 8))
    TK['rahang'] = _kulit(rahang, [], 0.13, 'tulang')
    for nama, z, tb in (('gigiA', -2.72, 1), ('gigiB', -1.72, -1)):
        g = []
        for i in range(8):
            a = (i - 3.5) * 0.31; pj = 0.62 + 0.3 * ((i * 7) % 3 == 0)
            if (i, tb) in ((2, 1), (5, -1)): continue   # ompong
            g.append(kerucut((1.05 * math.sin(a), -1.5 - 0.98 * math.cos(a), z + 0.35 * tb), (1.05 * math.sin(a), -1.52 - 1.0 * math.cos(a), z - tb * (pj - 0.35)), 0.26, 0.15, 'gigi', 7))
        o = _satu(g); TK[nama] = o.data.copy(); bpy.data.objects.remove(o)
def tengkorak(x, y, z, s=1.0, hadap=0.0, miring=0.0, mata_='dalam', nganga=0.5):
    """Tengkorak manusia; hadap 0 = ke kamera, 1 = menyamping ke +x; nganga = seberapa lebar ia menjerit."""
    if 'kepala' not in TK: _bagian_tengkorak()
    dasar = Matrix.Translation((x, y, z)) @ Matrix.Rotation(-miring, 4, 'Y') @ Matrix.Rotation(hadap * math.pi / 2, 4, 'Z') @ Matrix.Scale(s, 4)
    sendi = Matrix.Translation((0, 0.4, -1.0)) @ Matrix.Rotation(0.05 + 0.62 * nganga, 4, 'X') @ Matrix.Translation((0, 0, -0.25 - 0.55 * nganga))
    for nama, m in (('kepala', dasar), ('gigiA', dasar), ('rahang', dasar @ sendi), ('gigiB', dasar @ sendi @ Matrix.Translation((0, -0.1, 0)))): o = obj('tk', TK[nama]); o.matrix_world = m
    o = bola((0, 0, 0), 1.75, 'dalam', (1, 1, 1)); o.matrix_world = dasar @ Matrix.Translation((0, -0.35, -0.6)) @ Matrix.Diagonal((1.05, 0.9, 1.25, 1))   # isi rongga hitam
    if mata_ != 'dalam':
        for k in (-1, 1): o = bola((0, 0, 0), 0.19, mata_); o.matrix_world = dasar @ Matrix.Translation((k * 1.0, -1.98, -0.05))
def tulang_panjang(a, b, r, m='tulang'):   # berbonggol di kedua ujung
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); q = Vector((-d.z, 0, d.x)) * r * 0.8
    pipa([tuple(a), tuple(a.lerp(b, 0.5) + q * 0.4), tuple(b)], [r, r * 0.7, r], m, 6)
    for p in (a, b):
        for k in (-1, 1): bola(tuple(p + q * k), r * 1.15, m)
def lengan(p, arah, pj, s=1.0, lekuk=0.35):   # lengan tulang meraih, jari mencengkeram
    p = Vector(p); d = Vector((math.cos(arah), 0, math.sin(arah))); q = Vector((-d.z, 0, d.x)); siku = p + d * pj * 0.5 + q * pj * lekuk * 0.5 + Vector((0, -2.5, 0)); t = p + d * pj + Vector((0, -3.5, 0))
    tulang_panjang(p, siku, 0.75 * s, 'tulang2'); tulang_panjang(siku, t, 0.6 * s, 'tulang')
    e = (t - siku).normalized(); w = Vector((-e.z, 0, e.x)); bola(tuple(t + e * 0.8 * s), 1.1 * s, 'tulang')
    for k in range(5):
        f = (k - 2) * 0.42; u = (e * math.cos(f) + w * math.sin(f)); z = t + e * 0.8 * s
        pipa([tuple(z), tuple(z + u * 2.4 * s + Vector((0, -0.4, 0))), tuple(z + u * 3.4 * s - w * 1.3 * s + Vector((0, -0.8, 0)))], [0.42 * s, 0.36 * s, 0.1 * s], 'tulang', 5)
def ruas(titik, r, taji=1.8, m='tulang'):   # tulang belakang raksasa sepanjang jalur
    P_ = mulus([Vector(p) for p in titik], 10); akhir = P_[0]
    for c in P_[1:]:
        if (c - akhir).length < r * 1.75: continue
        d = (c - akhir).normalized(); q = Vector((-d.z, 0, d.x)); akhir = c
        kerucut(tuple(c - d * r * 0.72), tuple(c + d * r * 0.72), r * 0.95, r * 0.78, m, 12); bola(tuple(c), r * 0.86, m, (0.9, 1.0, 0.9))
        tanduk([c + q * r * 0.5, c + q * r * (0.9 + taji * 0.5) - d * r * 0.5, c + q * r * (1.0 + taji) - d * r * 1.3], r * 0.5, m, False)
        pipa([tuple(c + Vector((0, -r * 0.8, 0))), tuple(c + Vector((0, -r * 1.35, 0)) - q * r * 1.0), tuple(c + Vector((0, -r * 1.1, 0)) - q * r * 2.0)], [r * 0.32, r * 0.3, r * 0.05], m, 5)

# ---------------- lambung ----------------
XS = [-74, -66, -50, -30, -8, 14, 32, 46]
ATAP = [50, 47, 37, 27, 22, 22, 27, 34]         # garis pagar
LUNAS = [10, 0, -8, -12, -13, -12, -9, -4]
LEBAR = [9, 13, 16, 18, 19, 18, 16, 14]
def kulit_lambung(x, v, susut=0.0):
    a, b, l = sip(x, XS, ATAP), sip(x, XS, LUNAS), sip(x, XS, LEBAR) - susut
    return Vector((x, -l * math.sqrt(max(0.0, 1 - (max(0.0, v - 0.25) / 0.75) ** 2.4)) + 2.2 * (1 - v) ** 2, a + (b - a) * v))
def papan_lambung(x0, x1, v0, v1, m, angkat, miring):
    n = 7; rows = []
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n; baris = []
        for v, d in ((v0, 0), (v0, 1), (v1, 1), (v1, 0)):
            p = kulit_lambung(x, min(1, max(0, v + miring * (i / n - 0.5))))
            if i in (0, n): p.x += random.uniform(-1.6, 1.6)
            p.y -= angkat + d * 1.1 + 0.25 * math.sin(i * 1.3 + x0)
            baris.append(tuple(p))
        baris.append(baris[0]); rows.append(baris)
    o = jala(rows, m, halus=False)
def tambal(x0, x1, v0, v1, m='karat'):   # pelat besi berpaku
    n = 5; rows = []
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n; baris = []
        for j in range(5):
            p = kulit_lambung(x, v0 + (v1 - v0) * j / 4); p.y -= 2.6 + 0.3 * math.sin(i * 2 + j); baris.append(tuple(p))
        rows.append(baris)
    jala(rows, m, halus=False, tebal=0.7)
    for i in range(n + 1):
        for v in (v0, v1):
            p = kulit_lambung(x0 + (x1 - x0) * (0.04 + 0.92 * i / n), v + (0.018 if v == v0 else -0.018)); bola((p.x, p.y - 3.1, p.z), 0.55, 'karat2')

def badan():
    bersih(); _bahan_asli(); bahan_palung(); random.seed(8)
    # kulit dalam gelap
    jala([[tuple(kulit_lambung(x, v / 14, 1.2)) for v in range(15)] for x in range(-74, 47, 4)], 'dalam')
    # bara di dalam lambung, terlihat dari celah papan
    for x, v in ((-52, 0.42), (-20, 0.45), (6, 0.42), (28, 0.45)):
        p = kulit_lambung(x, v, 1.0); bola((p.x, p.y - 0.4, p.z), 3.6, 'bara', (2.0, 0.12, 0.7))
    baris_ = 11
    for k in range(baris_):
        x = -76 + random.uniform(0, 8)
        while x < 45:
            pj = random.uniform(13, 27); x1 = min(47, x + pj)
            hilang = random.random() < 0.13 and 1 < k < 8
            if x1 - x > 3 and not hilang:
                papan_lambung(max(-74, x), x1, k / baris_ + 0.006, (k + 1) / baris_ - 0.004, random.choice(['papan', 'papan', 'papan2', 'papan3']), random.uniform(0, 0.9), random.gauss(0, 0.012) * (2.6 if random.random() < 0.18 else 1))
            x = x1 + 0.5
    # tiga jajar lis tebal
    for v, r in ((0.02, 1.5), (0.36, 1.1), (0.68, 1.0)):
        xs = list(range(-74, 47, 10)); pipa([tuple(kulit_lambung(x, v) + Vector((0, -1.8, random.uniform(-0.3, 0.3)))) for x in xs], [r] * len(xs), 'papan2', 6)
    tambal(-64, -46, 0.40, 0.66); tambal(-14, 2, 0.12, 0.34, 'karat2'); tambal(16, 36, 0.40, 0.72); tambal(-36, -24, 0.7, 0.92, 'karat2')
    # lubang meriam = tengkorak menjerit yang terbenam di papan
    for i in range(5):
        x = -44 + i * 17; p = kulit_lambung(x, 0.47); y = p.y - 1.6
        bola((x, y + 1.6, p.z - 0.6), 6.2, 'dalam', (1.0, 0.35, 1.0)); tengkorak(x, y + 0.6, p.z + 1.0, (1.75, 1.45, 1.8, 1.5, 1.7)[i], (0.3, -0.25, 0.45, 0.05, 0.4)[i], (-0.12, 0.2, 0.05, -0.22, 0.1)[i], 'dalam', (1.0, 0.8, 1.15, 0.9, 1.0)[i])
        for a in (0.5, 2.6): pipa([(x + math.cos(a) * 5.4, y - 1.4, p.z + math.sin(a) * 5.4), (x + math.cos(a) * 7.6, y - 2.4, p.z + 2.0), (x + math.cos(a) * 6.0, y - 1.4, p.z - 5)], [1.0, 1.1, 0.5], 'papan2', 6)
    # tengkorak dan tulang lain tersangkut di lambung, lengan-lengan meraih keluar dari celah
    for x, v, sk, h, m in ((-60, 0.30, 1.0, -0.5, 0.3), (-53, 0.56, 0.85, 0.7, -0.5), (-36, 0.30, 0.9, 0.3, 0.2), (-34, 0.68, 0.95, -0.6, 0.6), (-18, 0.66, 0.85, 0.8, -0.2), (-1, 0.26, 0.9, -0.3, -0.4), (0, 0.70, 1.0, 0.2, 0.5), (16, 0.68, 0.85, -0.7, -0.6), (33, 0.60, 0.95, 0.5, 0.2)):
        p = kulit_lambung(x, v); tengkorak(p.x, p.y - 0.4, p.z, sk, h, m, 'dalam', random.uniform(0.1, 0.9))
    for x, v, a, pj in ((-56, 0.66, -2.2, 12), (-37, 0.52, -1.1, 13), (-24, 0.24, 1.9, 11), (-19, 0.80, -1.9, 10), (-2, 0.52, -1.2, 12), (13, 0.30, 1.3, 11), (17, 0.86, -1.4, 9), (31, 0.36, -0.9, 13)):
        p = kulit_lambung(x, v); lengan((p.x, p.y - 0.5, p.z), a, pj, 0.95, random.choice((-0.4, 0.4)))
    for x, v, a in ((-48, 0.76, 0.3), (-27, 0.60, -0.5), (-9, 0.82, 0.2), (8, 0.62, 0.6), (26, 0.80, -0.3)):
        p = kulit_lambung(x, v); d = 6.5; tulang_panjang((p.x - d * math.cos(a), p.y - 2.2, p.z - d * math.sin(a)), (p.x + d * math.cos(a), p.y - 2.2, p.z + d * math.sin(a)), 0.95, 'tulang2')
    # tulang belakang makhluk palung menjadi pagar kapal
    ruas([kulit_lambung(x, 0.0) + Vector((0, -0.8, 1.6)) for x in (-50, -36, -20, -4, 12, 26, 40)], 2.5, 2.3)
    # pagar patah
    x = -46
    while x < 38:
        z = sip(x, XS, ATAP); t = random.uniform(3.0, 6.6)
        if random.random() > 0.62: lempeng([(x - 0.7, z), (x + 0.7, z), (x + 0.6 + random.uniform(-0.6, 0.6), z + t), (x - 0.4, z + t + random.uniform(-0.7, 0.7))], -15, 1.2, 'papan3', 0.1)
        x += 4.2
    # rumah buritan miring, atap bolong
    kiri = [(-79, 40), (-48, 34), (-46, 52), (-53, 53), (-53.5, 66), (-60, 64.4), (-66, 69), (-70, 65.4), (-80, 71)]
    lempeng(kiri, -4, 8, 'dalam', 0)
    for i in range(7):   # papan dinding
        z0 = 38 + i * 4.6; xa = -79 - i * 0.2; xb = -47 if z0 < 50 else -53.5
        if i == 6: xb = -64
        for (a, b) in ((xa, xa + (xb - xa) * random.uniform(0.4, 0.62)), (xa + (xb - xa) * 0.64, xb)):
            if random.random() < 0.1: continue
            s = random.uniform(-0.7, 0.7); lempeng([(a, z0 + s), (b + random.uniform(-1.4, 1.4), z0 - (b - a) * 0.05 - s), (b, z0 + 4.0 - (b - a) * 0.05), (a + random.uniform(-1, 1), z0 + 4.1)], -12.2 - random.uniform(0, 0.8), 1.0, random.choice(['papan', 'papan2', 'papan3']), 0.12)
    for cx, cz, w, h in ((-72, 45, 6.4, 7.6), (-61, 43.4, 6.4, 7.6), (-66, 57, 7, 6)):   # jendela remuk, cahaya redup
        lempeng([(cx - w / 2, cz), (cx + w / 2, cz - 0.4), (cx + w / 2, cz + h), (cx - w / 2, cz + h + 0.3)], -13.2, 0.4, 'bara', 0)
        for q in ((cx - w / 2, cx + w / 2, cz), (cx - w / 2, cx + w / 2, cz + h)): pipa([(q[0] - 0.8, -14.2, q[2]), (q[1] + 0.8, -14.2, q[2] + random.uniform(-0.5, 0.5))], [0.8, 0.8], 'papan2', 4)
        pipa([(cx, -14.2, cz - 0.5), (cx + 0.5, -14.2, cz + h)], [0.55, 0.55], 'papan2', 4)
        for k in range(3): z = cz + random.uniform(0.8, h - 1); pipa([(cx - w / 2 - 0.8, -14.6, z), (cx + w / 2 + 0.8, -14.6, z + random.uniform(-3, 3))], [0.5, 0.42], 'papan3', 4)
    pipa([(-81, -13.6, 71.5), (-67, -13.6, 68.6), (-60, -13.6, 65)], [1.2, 1.3, 0.8], 'papan2', 5)
    pipa([(-54, -13.6, 53.4), (-45, -13.6, 51.8)], [1.2, 0.8], 'papan2', 5)
    # duri punggung makhluk menembus geladak & buritan
    for x, z, pj, c in ((-77, 48, 12, -8), (-77, 59, 11, -9), (-74, 70, 15, -8), (-50, 52, 12, -6)):
        tanduk([Vector((x, -8, z - 4)), Vector((x + c * 0.25, -9, z + pj * 0.45)), Vector((x + c, -9.4, z + pj))], 2.1, 'tulang')
    for x, z, sk, h, m, n in ((-78, 38, 1.0, -0.6, 0.3, 0.2), (-74, 36.4, 1.25, 0.2, -0.25, 0.9), (-68.6, 39, 0.95, -0.3, 0.7, 0.1), (-64.6, 36, 1.2, 0.5, 0.1, 0.6), (-59, 38, 1.05, -0.4, -0.5, 0.3), (-54, 35.4, 1.2, 0.35, 0.2, 1.0), (-71, 41.6, 0.85, 0.6, -0.1, 0.4), (-56.6, 40.6, 0.8, -0.1, 0.4, 0.2)): tengkorak(x, -14.6, z, sk, h, m, 'dalam', n)
    tengkorak(-66.5, -13.6, 68, 2.1, 0.25, 0.08, 'matabara', 0.9)
    for a in ((-79, 52, -7, 13, -9), (-73, 70, -5, 17, -13), (-58, 63, 5, 14, -2)): tanduk([Vector((a[0], -9, a[1])), Vector((a[0] + a[2], -10, a[1] + a[3] * 0.55)), Vector((a[0] + a[4], -10.4, a[1] + a[3]))], 2.4, 'tulang')
    lengan((-66, -14, 60), 2.4, 13, 1.0, 0.5); lengan((-55, -14, 47), 0.7, 12, 1.0, 0.4)
    # kemudi karat, akar daging makhluk melilit haluan ke belakang
    for k in range(4): lempeng([(-82 + k * 2.4, 27 + random.uniform(-3, 2)), (-79.8 + k * 2.4, 27), (-78.6 + k * 2.6, -7 + random.uniform(-3, 3)), (-81 + k * 2.6, -8 + random.uniform(-3, 3))], -2 - 0.4 * (k % 2), 2, ('papan2', 'papan')[k % 2], 0.2)
    for z in (4, 18): pipa([(-83, -4.6, z), (-72, -6, z + 0.6)], [0.9, 0.9], 'karat', 4)
    for i in range(7):
        x0 = 47; v = 0.08 + i * 0.13; pj = random.uniform(16, 34); a = [kulit_lambung(x0 - pj * u, min(0.98, v + 0.10 * math.sin(u * 3 + i))) + Vector((0, -2.6, 0)) for u in (0, 0.35, 0.7, 1)]
        pipa([tuple(p) for p in a], [3.4 - 0.16 * i, 2.5, 1.5, 0.15], 'kulit2', 8)
    for x, v, n in ((-58, 0.85, 12), (-30, 0.8, 14), (0, 0.84, 14), (26, 0.86, 10), (-70, 0.62, 6), (8, 0.62, 5)):
        p = kulit_lambung(x, v); teritip(p.x, p.y - 1.4, p.z, n, 3.6)
    for x in (-72, -57, -40, -31, -11, -4, 11, 22, 35):
        p = kulit_lambung(x, random.uniform(0.02, 0.4)); juntai(p.x, p.y - 2.8, p.z, random.uniform(9, 20))
    rantai((-60, -18, 33), (-28, -22, 24), 9); rantai((-6, -23, 19), (24, -21, 21), 10)
    potret(-94, 54, -24, 92, 5.6, 'badan', 40)

def tiang():
    bersih(); _bahan_asli(); bahan_palung(); random.seed(21)
    def batang(p, r, m='papan'): pipa([tuple(q) for q in p], r, m, 7)
    # utama miring ke belakang, depan condong ke depan, belakang patah
    batang([(-10, 0, 14), (-14, 0, 80), (-20, 0, 146)], [3.0, 2.3, 1.2]); batang([(24, 0, 16), (29, 0, 70), (36, 0, 118)], [2.6, 2.0, 1.0])
    batang([(-44, 0, 24), (-47, 0, 60), (-48, 0, 92)], [2.3, 1.9, 1.6])
    for k in range(5): a = k * 1.3; kerucut((-48 + math.cos(a), math.sin(a), 90), (-48.4 + math.cos(a) * 1.8, math.sin(a), 95 + random.uniform(0, 6)), 0.9, 0.05, 'papan3', 5)
    batang([(-49, -2.5, 86), (-60, -3, 74), (-72, -3, 66)], [1.5, 1.3, 0.8], 'papan2')        # ujung tiang yang tumbang masih menggantung
    # andang (palang) miring
    for a, b in (((-52, 126), (16, 134)), ((-46, 76), (22, 81)), ((6, 100), (62, 104)), ((8, 60), (56, 58)), ((-68, 80), (-30, 84))):
        batang([(a[0], -3.4, a[1]), ((a[0] + b[0]) / 2, -3.6, (a[1] + b[1]) / 2 - 0.8), (b[0], -3.4, b[1])], [0.7, 1.7, 0.6], 'papan2')
    for x, z in ((-19, 130), (-13.5, 78.5), (34, 102), (28, 59), (-47.6, 82)): cincin((x, -1, z), 2.6, 0.8, 'karat', (0.2, 0.2, 0))
    # sarang pengintai: kurungan tulang rusuk, bocor cahaya
    cincin((-18.4, 0, 112), 6.4, 0.9, 'karat2'); cincin((-18.6, 0, 119), 7.6, 0.8, 'karat2')
    for k in range(12): a = k / 12 * math.tau; pipa([(-18.3 + 2.4 * math.cos(a), 2.4 * math.sin(a), 107), (-18.4 + 6.6 * math.cos(a), 6.6 * math.sin(a), 112.6), (-18.6 + 7.8 * math.cos(a), 7.8 * math.sin(a), 120 + random.uniform(-1.5, 1.5))], [0.5, 0.62, 0.3], 'tulang', 5)
    # rantai & ganggang
    rantai((-50, -4, 125), (-30, -4, 98), 10, 1.4, 0.4); rantai((58, -4, 103), (52, -4, 74), 2, 1.3, 0.4)
    for x, z in ((-44, 126), (-30, 128), (4, 132), (-40, 76), (14, 80), (12, 100), (50, 103), (18, 59), (46, 58), (-62, 80), (-38, 83)): juntai(x, -4.6, z, random.uniform(8, 19), random.choice(['ganggang', 'papan2']), 0.34)
    ruas([(-10, -3.0, 30), (-12.6, -3.0, 56), (-14, -2.8, 74)], 1.7, 1.3, 'tulang2'); ruas([(24.6, -2.8, 30), (27.6, -2.8, 54)], 1.5, 1.3, 'tulang2')
    for k in range(5): a = k * 1.26; kerucut((-20 + math.cos(a) * 0.7, math.sin(a), 144), (-20.6 + math.cos(a) * 1.8, math.sin(a), 149 + 4 * (k % 3)), 0.7, 0.04, 'papan3', 5)
    # kurungan besi berisi tulang, tergantung di palang depan
    rantai((44, -5, 102), (44.6, -5, 93), 0, 1.0, 0.3)
    for z, R in ((92, 2.2), (86, 4.0), (76, 4.0), (72, 2.4)): cincin((44.6, -5, z), R, 0.42, 'karat2')
    for k in range(8): a = k / 8 * math.tau; pipa([(44.6 + 2.2 * math.cos(a), -5 + 2.2 * math.sin(a), 92), (44.6 + 4.2 * math.cos(a), -5 + 4.2 * math.sin(a), 86), (44.6 + 4.2 * math.cos(a), -5 + 4.2 * math.sin(a), 76), (44.6 + 2.4 * math.cos(a), -5 + 2.4 * math.sin(a), 72)], [0.32] * 4, 'karat2', 5)
    tengkorak(44.8, -5, 84, 0.8, 0.6, 0.5, 'dalam', 0.5); lengan((45, -7, 79), -0.9, 9, 0.7); tulang_panjang((42.4, -6, 76), (47, -6, 78.4), 0.7, 'tulang2')
    potret(-80, 68, 12, 160, 5.0, 'tiang', 32)

# ---------------- haluan yang membelah: engsel di titik asal. Papan kapal di luar, gusi & gigi jarum di dalam ----------------
HX = [-22, -8, 8, 24, 38, 48, 54, 57]
A_ATAS = [19, 19.5, 21, 23.5, 26.5, 28, 26, 20]; A_LEBAR = [14.5, 14.5, 14, 12.4, 9.6, 6.2, 3.2, 1.0]
B_BAWAH = [-15, -17, -17, -15, -10.5, -5, 0.5, 5]; B_LEBAR = [14, 14, 13.4, 11.8, 9, 5.8, 3.0, 1.0]
def mulut_atas(x): return 1.5 + 0.0022 * max(0, x) ** 2
def mulut_bawah(x): return -0.8 + 0.0022 * max(0, x) ** 2
def sisi_atas(x, v, susut=0.0):
    a, b, l = sip(x, HX, A_ATAS), mulut_atas(x), sip(x, HX, A_LEBAR) - susut
    return Vector((x, -max(0.2, l) * min(1.0, 0.86 + 0.14 * math.sin(v * math.pi)), a + (b - a) * v))
def sisi_bawah(x, v, susut=0.0):
    a, b, l = mulut_bawah(x), sip(x, HX, B_BAWAH), sip(x, HX, B_LEBAR) - susut
    return Vector((x, -max(0.2, l) * math.sqrt(max(0.0, 1 - max(0.0, v - 0.1) ** 2.6)), a + (b - a) * v))
def papan_sisi(S, x0, x1, v0, v1, m, angkat, miring):
    n = 6; rows = []
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n; baris = []
        for v, d in ((v0, 0), (v0, 1), (v1, 1), (v1, 0)):
            p = S(x, min(1, max(0, v + miring * (i / n - 0.5))))
            if i in (0, n): p.x += random.uniform(-1.3, 1.3)
            p.y -= angkat + d * 1.0; baris.append(tuple(p))
        baris.append(baris[0]); rows.append(baris)
    jala(rows, m, halus=False)
def kulit_sisi(S, x0, x1, m):
    rows = [[tuple(S(x, v / 10, 0.8)) for v in range(11)] for x in np.linspace(x0, x1, 26)]
    jala(rows, m); jala([[(a, -b, c) for a, b, c in r] for r in rows], m); jala([[(r[0][0], r[0][1] * (1 - 2 * k / 6), r[0][2]) for k in range(7)] for r in rows], m); jala([[(r[-1][0], r[-1][1] * (1 - 2 * k / 6), r[-1][2]) for k in range(7)] for r in rows], m)
def pelat(S, x0, x1, v0, v1, m='karat'):
    rows = []
    for i in range(6):
        x = x0 + (x1 - x0) * i / 5; baris = []
        for j in range(5): p = S(x, v0 + (v1 - v0) * j / 4); p.y -= 2.2 + 0.25 * math.sin(i * 2 + j); baris.append(tuple(p))
        rows.append(baris)
    jala(rows, m, halus=False, tebal=0.7)
    for i in range(5):
        for v in (v0 + 0.03, v1 - 0.03): p = S(x0 + (x1 - x0) * (0.06 + 0.88 * i / 4), v); bola((p.x, p.y - 2.7, p.z), 0.52, 'besi')
def gigi_jarum(x, S, v, atas, pj, r, condong):
    p = S(x, v); a = -1 if atas else 1
    for y, k, m in ((-p.y * 0.72, 0.8, 'tulang'), (p.y - 0.6, 1.0, 'gigi')):
        z = p.z; tanduk([Vector((x, y, z - a * 1.4)), Vector((x + condong * 0.35, y * 1.12, z + a * pj * 0.55 * k)), Vector((x + condong, y * 1.02, z + a * pj * k))], r, m, False)
        bola((x, y, z - a * 0.3), r * 1.35, 'gusi', (1, 0.8, 0.8))
def pecahan(S, v, atas, n, x0, x1):   # serpihan papan patah di bibir mulut
    for _ in range(n):
        x = random.uniform(x0, x1); p = S(x, v); a = -1 if atas else 1; pj = random.uniform(2.5, 6)
        lempeng([(x - 1.1, p.z - a * 2), (x + 1.1, p.z - a * 2), (x + random.uniform(-0.8, 0.8), p.z + a * pj)], p.y - 1.2, 0.8, random.choice(['papan', 'papan3']), 0.08)

def atas():
    bersih(); _bahan_asli(); bahan_palung(); random.seed(5)
    kulit_sisi(sisi_atas, -22, 56.5, 'dalam')
    for k in range(6):   # papan lambung; renggang seperti sisik yang bernapas
        x = -24 + random.uniform(0, 5)
        while x < 54:
            x1 = min(55.5, x + random.uniform(11, 23))
            if x1 - x > 3 and random.random() > 0.07: papan_sisi(sisi_atas, max(-22, x), x1, k / 6 + 0.012, (k + 1) / 6 - 0.012, random.choice(['papan', 'papan', 'papan2', 'papan3']), random.uniform(0, 1.0), random.gauss(0, 0.03))
            x = x1 + 0.5
    pecahan(sisi_atas, 1.0, True, 16, -4, 52)
    pipa([tuple(sisi_atas(x, 1.0) + Vector((0, -1.0, 0.4))) for x in (-14, 0, 14, 28, 40, 50, 55)], [1.8, 1.9, 1.7, 1.5, 1.3, 1.0, 0.4], 'gusi', 6)
    for x, pj, r in ((2, 7, 1.0), (6, 9, 1.15), (10.5, 12, 1.3), (16.5, 7, 1.0), (21.5, 15, 1.5), (27.5, 9, 1.15), (33, 18.5, 1.7), (38, 9, 1.05), (42.5, 15.5, 1.45), (47, 10, 1.05), (51, 14, 1.1)): gigi_jarum(x, sisi_atas, 1.0, True, pj, r, -3.2)
    # linggi haluan melengkung dan lis pagar
    pipa([(57.5, 0, 9), (57.5, 0, 18), (55, 0, 26), (56, 0, 33), (60, 0, 37)], [1.4, 2.1, 2.2, 1.6, 0.5], 'papan2', 8)
    pipa([tuple(sisi_atas(x, 0.0) + Vector((0, -1.6, 0.8))) for x in (-22, -8, 8, 24, 38, 48, 54)], [1.5, 1.5, 1.5, 1.4, 1.3, 1.1, 0.8], 'papan2', 6)
    pipa([tuple(sisi_atas(x, 0.36) + Vector((0, -2.0, 0))) for x in (-20, 0, 20, 36, 48)], [0.9] * 5, 'papan2', 5)
    # lempeng tulang tengkorak raksasa menutup papan: pipi, dahi, moncong
    def kulit_tulang(x0, x1, atas_, bawah_, angkat=2.4, m='tulang'):
        rows = []
        for i in range(17):
            u = i / 16; x = x0 + (x1 - x0) * u; va, vb = atas_(u), bawah_(u); baris = []
            for j in range(11):
                v = va + (vb - va) * j / 10; p = sisi_atas(x, v); tb = angkat * math.sin(math.pi * min(1, max(0, 0.12 + 0.76 * j / 10))) * (0.55 + 0.45 * math.sin(math.pi * u))
                n = noise.noise(Vector((x * 0.22, v * 4, 3))) * 0.9; baris.append((p.x, p.y - 1.4 - tb - n, p.z + 0.4 * n))
            rows.append(baris)
        jala(rows, m, tebal=0.6)
    kulit_tulang(27, 55.5, lambda u: 0.10 + 0.10 * u + 0.05 * math.sin(u * 9), lambda u: 0.93 - 0.05 * math.sin(u * 14))          # moncong
    kulit_tulang(-13, 13, lambda u: 0.42 - 0.14 * u + 0.05 * math.sin(u * 11), lambda u: 0.88 - 0.10 * math.sin(u * 7) - 0.1 * (1 - u), 2.2, 'tulang2')   # pipi
    kulit_tulang(8, 31, lambda u: -0.02 + 0.03 * math.sin(u * 8), lambda u: 0.24 + 0.05 * math.sin(u * 6), 3.0)                # dahi
    kulit_tulang(11, 30, lambda u: 0.70, lambda u: 0.95, 2.6)                                                                    # lengkung pipi di bawah mata
    # rongga mata: dalam, kosong, setitik merah jauh di dasarnya
    p = sisi_atas(20.5, 0.46); bola((p.x, p.y - 2.6, p.z), 6.4, 'dalam', (1.22, 0.42, 0.84)); bola((p.x + 1.6, p.y - 5.4, p.z - 0.5), 0.95, 'matabara', (1.2, 0.5, 0.9)); cahaya((p.x + 1.6, p.y - 9, p.z - 0.6), (1.0, 0.02, 0.02), 26, 0.5)
    tanduk([Vector((33, p.y + 1.0, p.z + 0.6)), Vector((23, p.y - 4.6, p.z + 5.4)), Vector((10, p.y - 4.4, p.z + 9.4)), Vector((-4, p.y - 2.6, p.z + 19)), Vector((-13, p.y - 2, p.z + 33))], 3.3, 'tulang')     # alis menjadi tanduk
    tanduk([Vector((12, p.y - 2, p.z + 3)), Vector((-2, p.y - 4, p.z + 3.4)), Vector((-15, p.y - 4, p.z + 10)), Vector((-24, p.y - 3, p.z + 20))], 2.4, 'tulang2')
    q = sisi_atas(47.5, 0.36); bola((q.x, q.y - 3.0, q.z), 1.9, 'dalam', (1.7, 0.6, 0.75))                                       # lubang hidung
    for k in range(7):   # retak tulang
        x = 30 + k * 3.4; a = sisi_atas(x, 0.2 + 0.1 * (k % 3)); b = sisi_atas(x + random.uniform(-2.5, 2.5), 0.5 + 0.1 * (k % 2)); pipa([(a.x, a.y - 4.1, a.z), ((a.x + b.x) / 2 + 0.9, a.y - 4.2, (a.z + b.z) / 2), (b.x, b.y - 4.1, b.z)], [0.1, 0.24, 0.06], 'dalam', 4)
    for x, v, sk, h in ((-16, 0.30, 1.0, -0.4), (-10, 0.16, 0.9, 0.5), (3, 0.94, 0.8, 0.3)): p2 = sisi_atas(x, v); tengkorak(p2.x, p2.y - 2, p2.z, sk, h, 0.2, 'dalam', 0.6)
    ruas([(-18, -4, 21.5), (0, -4, 23), (16, -4, 25.5), (30, -4, 29)], 2.2, 3.0)                                                    # punggung berduri
    # cucur (tiang haluan) bengkok seperti tangkai umpan
    pipa([(16, -1, 23), (34, -1, 30), (52, -1, 40), (66, -1, 45), (77, -1, 43.5)], [2.7, 2.4, 1.9, 1.4, 0.7], 'papan', 9)
    for x, z in ((36, 31), (50, 39), (62, 44)): cincin((x, -1, z), 2.7, 0.7, 'karat', (0, 1.0, 0))
    for x, z in ((42, 34), (57, 42), (68, 44.6), (74, 44)): juntai(x, -1.8, z, random.uniform(6, 13), random.choice(['ganggang', 'papan2']), 0.32)
    for x in (-14, -7, 0, 7, 14, 21, 29, 37, 45):   # pagar patah
        z = sip(x, HX, A_ATAS); t = random.uniform(2.5, 6.5); lempeng([(x - 0.7, z), (x + 0.7, z), (x + random.uniform(-1, 1), z + t)], -sip(x, HX, A_LEBAR) - 0.6, 1.1, 'papan3', 0.1)
    for x, pj in ((-2, 11), (13, 9)): z = sip(x, HX, A_ATAS); tanduk([Vector((x, -3, z - 2)), Vector((x - 2, -3.4, z + pj * 0.5)), Vector((x - 7, -3.6, z + pj))], 1.8, 'tulang')
    teritip(14, -15.6, 10, 8, 2.2); teritip(-16, -16.6, 9, 7, 2.2); teritip(40, -10.6, 18, 5, 1.5, 0.8)
    for x in (12, 24, 33, 43): p = sisi_atas(x, 0.7); juntai(x, p.y - 2.4, p.z, random.uniform(9, 17), 'ganggang', 0.36, 0.05)
    potret(-34, 82, -16, 52, 6.0, 'atas', 40)

def bawah():
    bersih(); _bahan_asli(); bahan_palung(); random.seed(6)
    kulit_sisi(sisi_bawah, -22, 56.5, 'dalam')
    for k in range(5):
        x = -24 + random.uniform(0, 5)
        while x < 54:
            x1 = min(55.5, x + random.uniform(11, 23))
            if x1 - x > 3 and random.random() > 0.06: papan_sisi(sisi_bawah, max(-22, x), x1, k / 5 + 0.012, (k + 1) / 5 - 0.012, random.choice(['papan', 'papan2', 'papan2', 'papan3']), random.uniform(0, 1.0), random.gauss(0, 0.03))
            x = x1 + 0.5
    pecahan(sisi_bawah, 0.0, False, 14, -4, 52)
    pipa([(-8, 0, -1), (12, 0, 1.8), (30, 0, 2.4), (42, 0, 5.4)], [5.5, 5.0, 3.6, 0.6], 'gusi', 8)
    pipa([tuple(sisi_bawah(x, 0.0) + Vector((0, -1.0, -0.4))) for x in (-14, 0, 14, 28, 40, 50, 55)], [1.8, 1.9, 1.8, 1.6, 1.4, 1.0, 0.4], 'gusi', 6)
    for x, pj, r in ((8, 7, 1.1), (13.5, 11, 1.25), (19.5, 8, 1.05), (25, 17.5, 1.65), (30.5, 11, 1.2), (36, 16, 1.5), (40.5, 9, 1.05), (45, 16, 1.4), (49.5, 10, 1.05), (53.5, 12.5, 1.1)): gigi_jarum(x, sisi_bawah, 0.0, False, pj, r, -2.4)
    # linggi bawah + lunas besi
    pipa([(-20, 0, -15.4), (0, 0, -17.6), (20, 0, -15.8), (38, 0, -10.6), (50, 0, -3.4), (57.5, 0, 5.6), (60, 0, 10)], [1.8, 2.0, 2.0, 1.9, 1.8, 1.7, 0.5], 'karat2', 8)
    pelat(sisi_bawah, 2, 20, 0.22, 0.66); pelat(sisi_bawah, 32, 44, 0.2, 0.7, 'karat2')
    rows = []
    for i in range(23):   # tulang rahang bawah
        u = i / 22; x = -12 + 68 * u; baris = []
        for j in range(9): v = 0.06 + (0.62 - 0.08 * math.sin(u * 13)) * j / 8; p = sisi_bawah(x, v); baris.append((p.x, p.y - 1.4 - 2.2 * math.sin(math.pi * (0.12 + 0.76 * j / 8)) - 0.7 * noise.noise(Vector((x * 0.2, v * 5, 8))), p.z))
        rows.append(baris)
    jala(rows, 'tulang2', tebal=0.6)
    for x, v in ((10, 0.95), (22, 0.95), (33, 0.95), (43, 0.95)): p = sisi_bawah(x, v); tanduk([Vector((p.x, -4, p.z + 2)), Vector((p.x - 2.5, -5, p.z - 4)), Vector((p.x - 8, -5.5, p.z - 8))], 1.7, 'tulang')
    for x, v, a in ((-2, 0.5, -2.0), (18, 0.6, -1.0)): p = sisi_bawah(x, v); lengan((p.x, p.y - 1, p.z), a, 10, 0.95)
    for x in (12, 30, 46): p = sisi_bawah(x, 0.5); juntai(x, p.y - 2.4, p.z, random.uniform(6, 12), 'ganggang', 0.36, -0.1)
    potret(-34, 68, -30, 24, 6.2, 'bawah', 40)

def mangsa():   # perahu dagang yang ditelan (tanpa pemilik, cerita lama yang terseret arus)
    bersih(); _bahan_asli(); bahan_palung(); random.seed(3)
    M['kayuM'] = mat('kayuM', (0.13, 0.11, 0.095), 0, 0.8); M['layarM'] = mat('layarM', (0.36, 0.36, 0.35), 0, 0.9)
    prof = [(-24, 13, 1.0), (-20, 10, 5), (-8, 6.4, 7), (8, 6.2, 7), (19, 9.4, 5), (25, 14, 1.0)]
    rows = []
    for q in mulus([Vector(p) for p in prof], 5):
        x, zt, b = q; zb = -5.5 + 0.018 * x * x
        rows.append([(x, -b * math.sqrt(max(0, 1 - (j / 10) ** 2.2)), zt + (zb - zt) * j / 10) for j in range(11)])
    jala(rows, 'kayuM', halus=True, tebal=0.6)
    for v in (0.05, 0.4): pipa([(r[0][0], r[int(v * 10)][1] - 0.6, r[int(v * 10)][2]) for r in rows[::5]], [0.7] * len(rows[::5]), 'papan3', 4)
    lempeng([(-17, 9), (-7, 7.4), (-6.6, 14), (-17.6, 15.4)], -3, 3, 'papan3', 0.3); pipa([(2, 0, 4), (1, 0, 26), (-1, 0, 44)], [1.2, 1.0, 0.5], 'papan3', 6)
    pipa([(-14, -1.4, 38), (15, -1.4, 41)], [0.5, 0.6], 'papan3', 5)
    rows = []
    for i in range(12):
        u = i / 11; rows.append([(-13 + 27 * v - 2 * u + 1.2 * math.sin(v * 9 + u * 4), -2 - 4.4 * math.sin(v * math.pi) * math.sin(u * math.pi), 38.4 + 2.7 * v - 25 * u + (abs(math.sin(v * 17)) * 6 if i == 11 else 0)) for v in [j / 22 for j in range(23)]])
    jala(rows, 'layarM', tebal=0.2)
    potret(-30, 30, -10, 48, 5.0, 'mangsa', 24, 3.2)

# ---------------- awak tengkorak: 24 bingkai langkah terseret; a = pembawa lentera, b = penyeret pedang karat ----------------
def awak(jenis):
    n = 24
    for f in range(1 if UJI else n):
        bersih(); _bahan_asli(); bahan_palung(); random.seed(9)
        ph = f / n * math.tau; bob = abs(math.sin(ph)) * 1.0
        pinggul = Vector((-1.5, 0, 28 - 0.8 + bob * 0.8)); dada = pinggul + Vector((5.0 + 0.8 * math.sin(ph * 2), 0, 16.5)); leher = dada + Vector((4.4, 0, 5.4)); kepala = leher + Vector((3.8, 0, 5.4 + 0.5 * math.sin(ph * 2 + 1)))
        def tl(a, b, r, m='tulang'):
            a, b = Vector(a), Vector(b); pipa([tuple(a), tuple(a.lerp(b, 0.5)), tuple(b)], [r * 1.25, r * 0.8, r * 1.2], m, 6); bola(tuple(a), r * 1.55, m); bola(tuple(b), r * 1.45, m)
        # kaki
        for sisi, p in ((1, ph + math.pi), (-1, ph)):
            y = sisi * 3.4; paha = math.radians(4 + 21 * math.sin(p)); lutut = math.radians(9 + 32 * max(0, math.cos(p)) ** 1.5)
            h = pinggul + Vector((0, y, -1)); k = h + Vector((math.sin(paha) * 13.4, 0, -math.cos(paha) * 13.4)); g = k + Vector((math.sin(paha - lutut) * 13.4, 0, -math.cos(paha - lutut) * 13.4))
            if g.z < 1.6: g.z = 1.6
            tl(h, k, 1.15); tl(k, g, 0.95); a = max(-0.6, min(0.3, (paha - lutut) * 0.7))
            for d in (-0.9, 0, 0.9): pipa([(g.x, g.y + d, g.z), (g.x + 3 * math.cos(a), g.y + d * 1.5, g.z - 1.0 + 3 * math.sin(a)), (g.x + 6 * math.cos(a), g.y + d * 1.9, max(0.5, g.z - 1.3 + 6 * math.sin(a)))], [0.8, 0.65, 0.35], 'tulang', 4)
        # panggul, ruas punggung, rusuk
        bola(tuple(pinggul), 4.0, 'tulang', (0.8, 1.2, 0.75)); bola(tuple(pinggul + Vector((1.4, -2.2, 0))), 1.9, 'dalam')
        for i in range(7): u = i / 6; bola(tuple(pinggul.lerp(dada, u) + Vector((-1.4 * math.sin(u * 3.1), 0, 1))), 1.35, 'tulang', (1.1, 1.1, 0.8))
        tl(dada + Vector((-0.6, 0, 1)), leher, 1.0)
        for i in range(6):
            u = i / 5; c = pinggul.lerp(dada, 0.5 + 0.55 * u) + Vector((0.6, 0, 1)); R = (4.4, 5.2, 5.7, 5.7, 5.2, 4.2)[i]
            if i == 1: continue   # satu rusuk hilang
            for s in (-1, 1): pipa([(c.x - 2.2, s * 0.8, c.z + 0.8), (c.x - 1.2, s * R, c.z + 0.3), (c.x + 3.2, s * R * 0.9, c.z - 1.5), (c.x + 5.0, s * 1.4, c.z - 2.2)], [0.62, 0.72, 0.62, 0.4], 'tulang', 6)
        tl(dada + Vector((5.4, 0, -4)), dada + Vector((5.0, 0, 3)), 0.7)
        bola(tuple(dada + Vector((1.6, 0, -2.6))), 1.9, 'dalam')
        # tengkorak
        K = kepala
        bola(tuple(K + Vector((-0.6, 0, 1.4))), 5.1, 'tulang', (1.12, 0.86, 0.98)); bola(tuple(K + Vector((2.6, 0, -1.6))), 3.4, 'tulang', (0.95, 0.85, 0.9))
        for s in (-1, 1): bola(tuple(K + Vector((2.9, s * 2.7, 0.9))), 1.75, 'dalam', (0.95, 0.75, 1.0)); bola(tuple(K + Vector((3.3, s * 3.5, 0.9))), 0.62, 'mata')
        bola(tuple(K + Vector((5.5, -0.8, -1.2))), 0.9, 'dalam', (0.6, 1, 1.2))
        ng = 1.4 + 0.7 * math.sin(ph * 2)
        pipa([tuple(K + Vector((-0.4, -2.6, -3.4))), tuple(K + Vector((2.4, -2.5, -5.4 - ng))), tuple(K + Vector((5.4, -0.8, -4.9 - ng)))], [0.95, 0.9, 0.7], 'tulang', 6)
        for i in range(4): bola(tuple(K + Vector((2.4 + i * 1.0, -2.2 + i * 0.35, -4.4))), 0.48, 'gigi', (0.8, 0.8, 1.4)); bola(tuple(K + Vector((2.6 + i * 0.9, -2.3 + i * 0.4, -4.7 - ng))), 0.42, 'gigi', (0.8, 0.8, 1.3))
        # lengan
        bahu = dada + Vector((1.2, 0, 3.4)); ay = 0.35 * math.sin(ph)
        if jenis == 'a':   # lengan depan mengangkat lentera, topi lusuh
            s1 = bahu + Vector((0, 5.6, 0)); e1 = s1 + Vector((-3.6 - 5 * ay, 0.6, -10)); t1 = e1 + Vector((0.8 - 7 * ay, 0, -9.6)); tl(s1, e1, 0.95); tl(e1, t1, 0.8)
            s2 = bahu + Vector((0, -5.6, 0)); e2 = s2 + Vector((4.6, -1, -8.6)); t2 = e2 + Vector((9.6, -0.4, 3.2 + 0.5 * math.sin(ph * 2))); tl(s2, e2, 0.95); tl(e2, t2, 0.8); tangan = (t1, t2)
            ay2 = 0.9 * math.sin(ph * 2 + 0.6); L = t2 + Vector((1.4 + ay2, 0, -8.6))
            pipa([tuple(t2 + Vector((1.2, 0, 0.6))), tuple(L + Vector((0, 0, 4.6)))], [0.3, 0.3], 'karat2', 4)
            for z in (-3.2, 3.2): cincin((L.x, L.y, L.z + z), 2.5, 0.6, 'karat')
            for q in range(4): a = q / 4 * math.tau + 0.5; pipa([(L.x + 2.5 * math.cos(a), L.y + 2.5 * math.sin(a), L.z - 3.2), (L.x + 2.5 * math.cos(a), L.y + 2.5 * math.sin(a), L.z + 3.2)], [0.34, 0.34], 'karat2', 4)
            kerucut((L.x, L.y, L.z + 3.2), (L.x, L.y, L.z + 5.4), 2.7, 0.4, 'karat', 12); bola(tuple(L), 1.7, 'arwah', (0.9, 0.9, 1.3)); cahaya(tuple(L + Vector((0, -5, 0))), (0.6, 0.92, 1.0), 300, 1.0)
            rows = []
            for i in range(9):   # kerudung: terbuka di wajah, runcing ke belakang
                u = i / 8; c = K + Vector((-1.2 - 3.6 * u * u, 0, 6.8 - 15 * u ** 1.3)); r = 3.2 + 4.8 * math.sin(min(1, u * 1.25) * math.pi / 2) + 2.6 * max(0, u - 0.6)
                rows.append([(c.x + r * 1.05 * math.cos(t) + (1.6 if math.cos(t) > 0.8 else 0), r * 0.92 * math.sin(t), c.z + 1.2 * math.cos(t)) for t in [0.62 + (math.tau - 1.24) * j / 26 for j in range(27)]])
            jala(rows, 'kainB', tebal=0.4); kerucut(tuple(K + Vector((-1.0, 0, 6.4))), tuple(K + Vector((-7.5, 0, 9.4))), 3.4, 0.2, 'kainB', 14)
        else:   # menyeret pedang karat, ikat kepala, lengan satunya terjulur
            s1 = bahu + Vector((0, 5.6, 0)); e1 = s1 + Vector((5.6 + 2 * ay, 0.6, -8)); t1 = e1 + Vector((8.6, 0, 2.6 + 1.2 * math.sin(ph))); tl(s1, e1, 0.95); tl(e1, t1, 0.8)
            s2 = bahu + Vector((0, -5.6, 0)); e2 = s2 + Vector((-4.0 + 2.4 * ay, -1, -9.8)); t2 = e2 + Vector((-1.4 + 3.4 * ay, -0.4, -9.6)); tl(s2, e2, 0.95); tl(e2, t2, 0.8); tangan = (t1, t2)
            u = Vector((-15 , 0, 0.8 - t2.z + 1)); pipa([tuple(t2 + Vector((2.0, -1, 1.4))), tuple(t2 + Vector((-1.4, -1, -1)))], [0.8, 0.8], 'papan3', 5); cincin(tuple(t2 + Vector((-1.4, -1, -1))), 1.9, 0.5, 'karat2', (0.3, 1.0, 0))
            ujung = t2 + u; tg = t2.lerp(ujung, 0.55) + Vector((-1.6, 0, 2.2)); q0 = t2 + Vector((-1.6, 0, -1.2))
            lempeng([(q0.x, q0.z + 1.0), (tg.x, tg.z + 1.5), (ujung.x, ujung.z), (tg.x + 1.2, tg.z - 1.6), (q0.x + 1.0, q0.z - 1.0)], t2.y - 0.6, 0.7, 'karat', 0.2)
            pipa([(K.x - 5.4, -1.0, K.z + 2.6), (K.x - 1, -4.6, K.z + 3.6), (K.x + 4.6, -2.0, K.z + 3.6)], [1.2, 1.35, 1.0], 'kainR', 6); juntai(K.x - 5.6, -1.0, K.z + 2.6, 8, 'kainR', 0.9, -0.35)
        for t in tangan:
            for d in (-0.9, 0, 0.9): pipa([tuple(t), (t.x + 1.8, t.y + d, t.z - 0.6), (t.x + 2.6, t.y + d * 1.2, t.z - 2.4)], [0.6, 0.5, 0.25], 'tulang', 4)
        # sisa pakaian robek
        kn = 'kainB' if jenis == 'a' else 'kainR'; rows = []
        for i in range(12):
            u = i / 11; c = dada.lerp(pinggul, min(1.0, u * 1.25)); z = dada.z + 3.4 - 30 * u; baris = []
            for j in range(20):
                v = j / 19; a = math.pi * (0.52 + 0.72 * v); r = 6.4 + 1.0 * u + 0.5 * math.sin(v * 13 + u * 5)
                baris.append((c.x + r * math.cos(a) * 0.9 - 2.2 * u * math.sin(ph + u * 2) * 0.6, -r * math.sin(a) * 0.98, z + (abs(math.sin(j * 1.7)) * 9 if i == 11 else 0)))
            rows.append(baris)
        jala(rows, kn, tebal=0.3)
        pipa([(pinggul.x + 4.2, -2.4, pinggul.z + 1.6), (pinggul.x, -5.4, pinggul.z + 1.2), (pinggul.x - 4.4, -2.4, pinggul.z + 2)], [0.9, 1.0, 0.9], 'karat2', 5)
        potret(-32, 36, -2, 66, 2.6, 'awak_%s_%02d' % (jenis, f), 20, 3.4)
    if not UJI: lembar('awak_' + jenis, n, 6)

def arwah():
    """Arwah menjerit: tengkorak dan lengan terangkat, dikaburkan jadi asap pucat (olah gambar numpy/PIL)."""
    from PIL import ImageFilter
    bersih(); _bahan_asli(); bahan_palung(); random.seed(4)
    tengkorak(0, 0, 0, 2.1, 0.35, 0.16, 'dalam', 1.7)
    pipa([(0, 1, -9), (0.9, 1, -18), (-0.4, 1, -30)], [1.0, 0.8, 0.4], 'tulang2', 8)
    for i in range(4):
        for k in (-1, 1): pipa([(0, 2, -15 - i * 3.2), (k * (6.5 - i * 0.7), 0, -16.5 - i * 3.4), (k * 2.4, -3.5, -19.6 - i * 3.6)], [0.7, 0.75, 0.3], 'tulang2', 6)
    lengan((-4.5, 0, -11), 2.5, 17, 1.15, 0.8); lengan((4.5, 0, -11), 0.95, 21, 1.15, -0.8)
    potret(-26, 26, -50, 22, 6, 'arwah', 24, 1.5)
    f = os.path.join(OUT, 'arwah.webp'); im = Image.open(f).convert('RGBA'); A = np.asarray(im).astype(np.float32) / 255; H, W = A.shape[:2]
    terang = A[..., :3].max(-1) * A[..., 3]; lo, hi = np.percentile(terang[A[..., 3] > 0.9], [12, 97]); terang = np.clip((terang - lo) / (hi - lo), 0, 1) ** 1.25
    def kabur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
    seret = np.zeros_like(terang)   # tertarik ke bawah seperti asap
    for d in range(0, 150, 3): seret[d:] = np.maximum(seret[d:], terang[:H - d if d else H] * (1 - d / 150) ** 1.6)
    y = np.linspace(0, 1, H)[:, None]; x = np.linspace(-1, 1, W)[None]
    jubah = np.exp(-((x / (0.30 + 0.24 * y)) ** 2) * 2.2) * np.clip((y - 0.12) * 3.4, 0, 1) * (1 - y) ** 0.7
    lembut = np.clip((y - 0.42) * 3, 0, 1)   # makin ke bawah makin larut
    n1 = np.asarray(Image.fromarray((np.random.default_rng(5).random((14, 6)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255
    luar = np.clip(0.78 * (kabur(terang, 0.9) * (1 - lembut) + 0.7 * kabur(terang, 5) * lembut) + 1.0 * kabur(seret, 6) * (0.45 + 0.9 * n1) + 1.05 * kabur(jubah, 8) * (0.25 + 1.0 * n1) + 0.25 * kabur(terang, 14), 0, 1)
    gelap = kabur(np.clip(A[..., 3] - terang * 1.7, 0, 1), 1.2) * (y < 0.42)     # rongga mata & mulut tetap hitam
    pudar = np.clip((1 - y) * 1.9, 0, 1) * np.clip((1 - np.abs(x)) * 6, 0, 1) * np.clip(y * 14, 0, 1)
    al = np.clip(luar * 1.05 + gelap * 0.75, 0, 1) * pudar; w = np.clip(luar - gelap * 0.9, 0, 1)[..., None]
    rgb = np.array([0.02, 0.03, 0.05]) + w * (np.array([0.66, 0.84, 0.90]) - np.array([0.02, 0.03, 0.05]))
    Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255).astype(np.uint8)).resize((W * 2 // 3, H * 2 // 3), Image.LANCZOS).save(f, quality=86, method=6); print('jadi arwah', os.path.getsize(f))

def tangan():   # lengan yang meraih dari laut: 4 bingkai, dari terbuka sampai mencengkeram
    for f in range(4):
        bersih(); _bahan_asli(); bahan_palung(); g = f / 3
        for dx, m, r_ in ((-1.0, 'tulang', 0.8), (1.0, 'tulang2', 0.62)): tulang_panjang((dx * 1.3, 0.4 * dx, -14), (dx * 0.75, 0, 9), r_, m)
        for i in range(6): bola(((i % 3 - 1) * 1.25, -0.4, 10.4 + 1.5 * (i // 3)), 0.95, 'tulang' if i % 2 else 'tulang2')
        for k in range(5):
            jempol = k == 0; a = (-1.0 if jempol else (k - 2.6) * 0.23) * (1 - 0.25 * g); arah = Vector((math.sin(a), 0, math.cos(a))); p0 = Vector(((k - 2) * 0.95, -0.4, 12.4 - (1.6 if jempol else 0))); pj = (3.4, 5.4, 5.9, 5.5, 4.6)[k]
            p1 = p0 + arah * pj; tk = 0.25 + 1.15 * g; d2 = Vector((arah.x * math.cos(tk), -math.sin(tk), arah.z * math.cos(tk))); p2 = p1 + d2 * pj * 0.62; tk2 = tk + 0.35 + 0.8 * g; d3 = Vector((arah.x * math.cos(tk2), -math.sin(tk2), arah.z * math.cos(tk2))); p3 = p2 + d3 * pj * 0.5
            tulang_panjang(p0, p1, 0.52, 'tulang2'); tulang_panjang(p1, p2, 0.46, 'tulang'); pipa([tuple(p2), tuple(p2.lerp(p3, 0.6)), tuple(p3 + d3 * 0.8)], [0.48, 0.38, 0.06], 'tulang', 6)
        juntai(0.6, -1.4, 7, 13, 'ganggang', 0.5, 0.05); juntai(-1.2, -1.2, 2, 11, 'ganggang', 0.45, -0.06)
        potret(-10, 10, -12, 28, 4.4, 'tangan_%02d' % f, 20, 3.4)
    lembar('tangan', 4, 4)

SEMUA = {'arwah': arwah, 'tangan': tangan, 'badan': badan, 'tiang': tiang, 'atas': atas, 'bawah': bawah, 'mangsa': mangsa, 'awak': lambda: (awak('a'), awak('b')), 'awak_a': lambda: awak('a'), 'awak_b': lambda: awak('b')}
if __name__ == '__main__':
    for n in (sys.argv[1:] or ['badan', 'tiang', 'atas', 'bawah', 'mangsa', 'arwah', 'tangan', 'awak']): SEMUA[n]()
