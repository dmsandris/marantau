# Tokoh dek 3D: Maung, Kelinci Pesulap, Tuan Bangsawan Malam, Penjaga Ninja Bulan, dan pelindung Penjaga Bulan (rusuk bilah, raksasa bertopeng, sayap bangau).
# Desain orisinal, gaya render naga.
# Butuh: pip install bpy numpy pillow. Pakai: python3 tools/render-maung.py [nama...]  -> web/gambar/dek/*.webp
# UJI=1 hanya merender bingkai 0 ke /tmp/md.
import os, sys, math, random, shutil, tempfile

_DIR = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_DIR, 'render-naga-langit.py')).read().split('# ---------------- naga Eropa')[0])
from mathutils import noise

OUT = '/tmp/md' if UJI else os.path.join(_DIR, '..', 'web', 'gambar', 'dek')
_lembar_asli.__globals__['OUT'] = OUT

def halus_(o):
    for f in o.data.polygons: f.use_smooth = True

def lebur(objs, voxel, nama_mat):
    """Gabung beberapa bentuk jadi satu kulit mulus (remesh voxel)."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target='MESH'); bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o = bpy.context.view_layer.objects.active
    md = o.modifiers.new('r', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = voxel; md.use_smooth_shade = True
    sm = o.modifiers.new('s', 'SMOOTH'); sm.factor = 0.6; sm.iterations = 4
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.view_layer.objects.active
    o.data.materials.clear(); o.data.materials.append(M[nama_mat]); halus_(o)
    return o

def baru(fungsi):
    """Jalankan pembuat bentuk, kembalikan objek yang baru muncul."""
    lama = set(bpy.context.scene.collection.objects)
    fungsi()
    return [o for o in bpy.context.scene.collection.objects if o not in lama]

def ik(a, b, l1, l2, depan):
    """Sendi tengah dua ruas di bidang x-z; depan=+1 menekuk ke depan, -1 ke belakang."""
    d = b - a; j = min(d.length, l1 + l2 - 0.05); u = d.normalized()
    p = (l1 * l1 - l2 * l2 + j * j) / (2 * j); h = math.sqrt(max(0.0, l1 * l1 - p * p))
    n = Vector((-u.z, 0, u.x))
    if n.x * depan < 0: n = -n
    return a + u * p + n * h

def warna_titik(o, fungsi):
    at = o.data.color_attributes.new('w', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(o.data.vertices): at.data[i].color = (*fungsi(v.co), 1)

def bahan_bulu():
    m = mat('bulu', (0.5, 0.5, 0.5), 0.05, 0.55, noda=False)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'w'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(a.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.16
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 3
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6; bp.inputs['Distance'].default_value = 0.5
    nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

# ---------------- Maung: harimau berjalan, 12 bingkai ----------------
BULU = (0.011, 0.082, 0.36); LORENG = (0.0015, 0.003, 0.012); PUTIH = (0.55, 0.72, 0.92)
def maung():
    global P
    P = dict(tepi=[(0.3, 0.75, 1.0), (0.05, 0.3, 1.0), (0.05, 0.4, 1.0)], tanah=(0.03, 0.16, 0.55))
    for f in range(1 if UJI else 12):
        bersih(); _bahan_asli(); random.seed(4)
        M['bulu'] = bahan_bulu()
        M['hidung'] = mat('hidung', (0.02, 0.012, 0.02), 0.1, 0.35, noda=False)
        M['iris'] = mat('iris', (0.1, 0.6, 1.0), 0, 0.2, pancar=(0.25, 0.85, 1.0), kuat=2.2)
        M['gading'] = mat('gading_', (0.75, 0.74, 0.68), 0.0, 0.35, noda=False)
        M['kumis'] = mat('kumis', (0.8, 0.88, 1.0), 0.0, 0.4, pancar=(0.3, 0.5, 0.8), kuat=0.4)
        M['lidah'] = mat('lidahM', (0.45, 0.04, 0.07), 0, 0.45, noda=False)
        fz = f / 12; bob = math.sin(fz * math.tau * 2) * 0.7
        kaki = []   # (x pangkal, sisi y, fase, belakang)
        def tubuh():
            prof = [(-27, 22.5, 3.0, 2.6), (-24, 23, 7.4, 6.0), (-18, 23, 9.6, 7.6), (-10, 21.8, 8.6, 6.8), (-2, 21.4, 8.8, 7.0), (6, 22.6, 10.6, 8.2), (12, 24.5, 9.8, 7.6), (17, 28, 7.4, 6.2), (22, 30.5, 6.0, 5.2)]
            rows = []
            for q in mulus([Vector(p) for p in prof], 6):
                x, zc, rz, ry = q
                rows.append([(x, ry * math.sin(t), zc + bob * (1 if x < 14 else 0.6) + rz * math.cos(t)) for t in [j / 32 * math.tau for j in range(32)]])
            for ujung in (0, -1):      # tutup kedua ujung agar bisa dilebur
                pusat = [sum(p[i] for p in rows[ujung]) / len(rows[ujung]) for i in range(3)]
                cincinan = [tuple(pusat[i] + (p[i] - pusat[i]) * 0.02 for i in range(3)) for p in rows[ujung]]
                if ujung == 0: rows.insert(0, cincinan)
                else: rows.append(cincinan)
            jala(rows, 'bulu', tutup=True)
            # tulang belikat & paha
            bola((8, -4.6, 24.5 + bob), 5.6, 'bulu', (0.9, 0.8, 1.15)); bola((8, 4.6, 24.5 + bob), 5.6, 'bulu', (0.9, 0.8, 1.15))
            bola((-18, -4.4, 22.5 + bob), 6.6, 'bulu', (1.05, 0.8, 1.15)); bola((-18, 4.4, 22.5 + bob), 6.6, 'bulu', (1.05, 0.8, 1.15))
            for belakang, sy, fase in [(True, -5.4, 0.0), (False, -5.2, 0.25), (True, 5.4, 0.5), (False, 5.2, 0.75)]:
                p = (fz + fase) % 1.0; duty = 0.64; S = 17.0
                if p < duty: fx, lift = S / 2 - S * p / duty, 0.0
                else:
                    s = (p - duty) / (1 - duty); fx, lift = -S / 2 + S * (s * s * (3 - 2 * s)), 5.2 * math.sin(math.pi * s)
                x0 = -16.5 if belakang else 10.5
                telapak = Vector((x0 + fx, sy, 1.9 + lift))
                if belakang:
                    pangkal = Vector((-18, sy * 0.9, 22 + bob)); tumit = telapak + Vector((-3.6, 0, 6.4)); lutut = ik(pangkal, tumit, 11.0, 10.6, 1)
                    pipa([tuple(pangkal), tuple(lutut), tuple(tumit), tuple(telapak + Vector((0, 0, 0.6)))], [5.6, 3.7, 2.4, 2.5], 'bulu', 12)
                else:
                    pangkal = Vector((9, sy * 0.95, 22 + bob)); gelang = telapak + Vector((-0.6, 0, 3.4)); siku = ik(pangkal, gelang, 11.2, 10.4, -1)
                    pipa([tuple(pangkal), tuple(siku), tuple(gelang), tuple(telapak + Vector((0, 0, 0.4)))], [5.4, 3.5, 2.7, 2.8], 'bulu', 12)
                bola(tuple(telapak + Vector((1.3, 0, 0))), 3.0, 'bulu', (1.3, 0.95, 0.66))
            ay = math.sin(fz * math.tau) * 2.0
            pipa([(-25, 0, 26 + bob), (-33, ay * 0.3, 22), (-40, ay, 15), (-46, ay * 1.3, 14.5), (-50, ay, 20 + ay), (-49, ay * 0.6, 26 + ay * 1.4)], [3.4, 2.9, 2.6, 2.4, 2.2, 1.7], 'bulu', 14)
        kulit = lebur(baru(tubuh), 0.55, 'bulu')

        hz = 32 + bob * 0.7 + math.sin(fz * math.tau * 2 + 0.8) * 0.4
        yaw = -0.42   # wajah sedikit menoleh ke penonton
        C = Vector((25, 0, hz))
        def H_(x, y, z):
            v = Matrix.Rotation(yaw, 3, 'Z') @ Vector((x, y, z)); return tuple(C + v)
        def kepala():
            bola(H_(0, 0, 0), 7.2, 'bulu', (1.0, 0.98, 0.95))
            bola(H_(-1.2, -4.0, -2.4), 4.4, 'bulu'); bola(H_(-1.2, 4.0, -2.4), 4.4, 'bulu')   # pipi berbulu
            bola(H_(5.4, 0, -1.4), 3.9, 'bulu', (1.15, 1.0, 0.82))     # batang hidung
            bola(H_(6.6, -2.0, -3.3), 2.9, 'bulu'); bola(H_(6.6, 2.0, -3.3), 2.9, 'bulu')     # bantalan kumis
            bola(H_(5.0, 0, -6.4), 2.7, 'bulu', (1.35, 1.1, 0.72))     # dagu
            bola(H_(3.6, -3.6, 2.6), 2.0, 'bulu', (1.2, 1.0, 0.7)); bola(H_(3.6, 3.6, 2.6), 2.0, 'bulu', (1.2, 1.0, 0.7))   # alis
            for sy in (-1, 1):
                bola(H_(-2.4, sy * 5.0, 6.4), 2.9, 'bulu', (0.62, 0.9, 1.1))
        kpl = lebur(baru(kepala), 0.36, 'bulu')

        ci = Matrix.Rotation(-yaw, 3, 'Z')
        def lokal(co): return ci @ (co - C)
        def rn(v, s): return noise.noise(Vector((v.x * s, v.y * s, v.z * s)))
        def loreng(co):
            x, y, z = co.x, co.y, co.z
            n = rn(co, 0.16)
            if x < -26:                                   # ekor: cincin
                return LORENG if (math.sin(x * 0.95 + z * 0.55 + n * 2) > 0.35 or (x < -45 and z > 20)) else BULU
            if z < 2.8: return PUTIH                      # telapak
            if ((x + 3) / 9.5) ** 2 + ((z - 12.6) / 3.0) ** 2 < 1 + 0.35 * rn(co, 0.6): return PUTIH    # perut
            if z < 15:                                    # kaki: gelang loreng
                if math.sin(z * 1.25 + x * 0.18 + n * 2.6) > 0.55: return LORENG
                return PUTIH if z < 6 else BULU
            bawah = 22.0 - 8.2 + 0.5 * rn(co, 0.5)
            if x > 10 and z < 24.5 + (x - 10) * 0.35 and abs(y) < 5.5: return PUTIH     # dada
            v = x + 1.7 * n + abs(z - 22) * 0.16 * (1 if x < -6 else -1) + 0.9 * rn(co, 0.42)
            tebal = 0.6 - 0.28 * max(0.0, min(1.0, (z - 20) / 9.0))
            if math.sin(v * 0.92) > tebal and z > bawah + 2: return LORENG
            return BULU
        warna_titik(kulit, loreng)
        def muka(co):
            q = lokal(co); x, y, z = q.x, q.y, q.z
            n = rn(q, 0.45)
            if x > 3.2 and z < -1.6: return PUTIH
            if x > 1.5 and z < -5: return PUTIH
            if (Vector((x, abs(y), z)) - Vector((5.0, 3.2, 2.9))).length < 2.1: return PUTIH    # bintik alis
            if x < 2 and z < -1.8 and abs(y) > 2.5: return PUTIH if math.sin(z * 2.0 + x * 0.7) < 0.55 else LORENG
            if x < 0 and z > 6.5 and abs(y) > 3: return LORENG                                   # punggung telinga
            if z > 3.0 and math.sin(z * 1.75 + abs(y) * 0.35 + n) > 0.55 and abs(y) < 5.5: return LORENG   # dahi
            if abs(y) > 3.2 and math.sin(z * 1.5 + x * 0.55 + n * 1.5) > 0.6: return LORENG
            return BULU
        warna_titik(kpl, muka)
        for sy in (-1, 1):
            bola(H_(5.9, sy * 3.0, 0.9), 1.45, 'hitam', (0.55, 1.1, 0.95))
            bola(H_(6.45, sy * 2.98, 0.95), 1.02, 'iris', (0.55, 1.05, 0.92))
            bola(H_(6.95, sy * 2.96, 0.95), 0.42, 'hitam', (0.5, 0.8, 1.5))
            tanduk([Vector(H_(6.2, sy * 1.2, 2.0)), Vector(H_(6.0, sy * 3.2, 2.7)), Vector(H_(4.6, sy * 4.9, 3.0))], 0.6, 'hitam', False)
            bola(H_(-1.5, sy * 5.0, 6.3), 1.7, 'kumis', (0.45, 0.8, 1.0))     # dalam telinga
            for k, (dz, pj) in enumerate([(-2.6, 8.5), (-3.5, 9.5), (-4.4, 7.5)]):
                pipa([H_(8.2, sy * 2.6, dz), H_(7.6, sy * (2.6 + pj * 0.6), dz - 0.3 - k * 0.2), H_(5.8, sy * (2.6 + pj), dz - 1.6 - k * 0.5)], [0.16, 0.12, 0.04], 'kumis', 6)
            kerucut(H_(8.0, sy * 1.5, -4.4), H_(8.2, sy * 1.5, -6.5), 0.5, 0.03, 'gading', 8)
        bola(H_(9.0, 0, -1.6), 1.25, 'hidung', (0.8, 1.35, 0.8))
        pipa([H_(8.9, 0, -2.4), H_(8.8, 0, -4.1)], [0.25, 0.22], 'hidung', 6)
        pipa([H_(6.4, -2.8, -5.0), H_(8.4, 0, -4.4), H_(6.4, 2.8, -5.0)], [0.22, 0.3, 0.22], 'hidung', 8)
        bola(H_(6.8, 0, -5.1), 1.3, 'lidah', (1.3, 1.1, 0.45))
        latar(-54, 39, -1, 44, 5.0, 'maung_%02d' % f)
    if UJI: os.replace(os.path.join(OUT, 'maung_00.webp'), os.path.join(OUT, 'maung.webp'))
    else: _lembar_asli('maung', 12, 3, 88)

# ---------------- Tuan Bangsawan Malam: jubah berkibar, 8 bingkai ----------------
def bangsawan():
    global P
    P = dict(tepi=[(0.75, 0.08, 0.16), (0.3, 0.14, 0.75), (0.5, 0.05, 0.2)], tanah=(0.14, 0.01, 0.04))
    for f in range(1 if UJI else 8):
        bersih(); _bahan_asli(); random.seed(8)
        M['hitam_kain'] = mat('hk', (0.006, 0.006, 0.01), 0.2, 0.42, noda=False)
        M['jas'] = mat('jas', (0.012, 0.011, 0.018), 0.35, 0.34, noda=False)
        M['merah'] = mat('mr', (0.16, 0.004, 0.012), 0.25, 0.36, pancar=(0.5, 0.02, 0.04), kuat=0.18)
        M['kulit'] = mat('kl', (0.62, 0.52, 0.5), 0.0, 0.5, noda=False)
        M['rambut'] = mat('rb', (0.008, 0.006, 0.01), 0.45, 0.3, noda=False)
        M['perak'] = mat('pk', (0.6, 0.62, 0.7), 1.0, 0.22, noda=False)
        M['rubi'] = mat('rubi', (0.5, 0.0, 0.02), 0.2, 0.15, pancar=(1.0, 0.03, 0.06), kuat=1.8)
        M['putih'] = mat('pt', (0.6, 0.6, 0.66), 0.0, 0.5, noda=False)
        fz = f / 8 * math.tau
        yaw = Matrix.Rotation(-0.9, 3, 'Z')
        def T(x, y, z): return tuple(yaw @ Vector((x, y, z)))
        def loft(prof, nama):
            rows = []
            for q in mulus([Vector(p) for p in prof], 5):
                z, xc, rx, ry = q
                rows.append([T(xc + rx * math.cos(t), ry * math.sin(t), z) for t in [j / 28 * math.tau for j in range(28)]])
            jala(rows, nama, tutup=True)
        for sy in (-3.0, 3.0):
            pipa([T(0, sy, 26), T(0.6, sy * 1.05, 13), T(0.2, sy * 1.1, 3)], [3.6, 2.8, 2.4], 'hitam_kain', 12)
            bola(T(1.8, sy * 1.1, 1.7), 2.0, 'jas', (1.7, 0.95, 0.85))
        loft([(21, 0, 4.4, 6.0), (27, 0, 3.8, 4.9), (34, 0.2, 4.7, 6.6), (40, 0.3, 5.4, 8.2), (44, 0, 4.4, 7.6), (46.5, 0, 2.0, 3.0)], 'jas')
        for sy in (-1, 1):
            jala([[T(3.9, sy * 0.2, 45.4), T(4.0, sy * 2.6, 44.6)], [T(5.7, sy * 0.2, 40), T(5.6, sy * 2.0, 40)], [T(5.1, sy * 0.1, 32.5), T(5.1, sy * 0.3, 32.5)]], 'putih', tebal=0.3)
        pipa([T(4.9, 0, 43.4), T(6.4, 0, 39), T(5.8, 0, 33)], [1.0, 0.9, 0.25], 'merah', 8)     # dasi merah
        bola(T(5.2, 0, 43.6), 1.15, 'rubi')
        for z in (30.5, 27): bola(T(4.6, -1.6, z), 0.5, 'perak')
        pipa([T(0, -4.4, 24.5), T(3.4, 0, 24.2), T(0, 4.4, 24.5)], [0.6, 0.6, 0.6], 'perak', 8)
        # lengan: satu di pinggang belakang, satu memegang tongkat
        pipa([T(0, -6.6, 42), T(1.2, -8.2, 34), T(6.4, -7.4, 29)], [3.0, 2.3, 1.9], 'jas', 12)
        bola(T(7.3, -7.2, 28.6), 1.5, 'kulit')
        pipa([T(7.6, -7.2, 30), T(9.6, -7.0, 0.4)], [0.55, 0.45], 'hitam_kain', 8)
        bola(T(7.4, -7.2, 30.8), 1.5, 'perak'); bola(T(7.4, -7.2, 32.4), 0.9, 'rubi')
        pipa([T(0, 6.6, 42), T(-2.0, 7.8, 34), T(-0.5, 6.2, 27)], [3.0, 2.3, 1.9], 'jas', 12)
        # leher, kepala
        pipa([T(0.3, 0, 45), T(0.6, 0, 49)], [1.9, 1.7], 'kulit', 10)
        bola(T(0.9, 0, 52.2), 4.3, 'kulit', (0.95, 0.88, 1.12))
        bola(T(2.2, 0, 49.4), 2.4, 'kulit', (1.0, 0.9, 0.85))
        kerucut(T(4.6, 0, 52.4), T(6.0, 0, 50.8), 0.8, 0.1, 'kulit', 8)
        for sy in (-1.55, 1.55):
            bola(T(4.6, sy, 52.8), 0.8, 'putih', (0.45, 1.15, 0.7))
            bola(T(5.0, sy, 52.8), 0.42, 'rubi', (0.5, 1.0, 1.0))
            pipa([T(4.7, sy * 0.4, 54.0), T(4.4, sy * 1.6, 54.8), T(3.4, sy * 2.4, 54.6)], [0.35, 0.3, 0.1], 'rambut', 6)
        pipa([T(4.7, -1.4, 49.4), T(5.0, 0, 49.1), T(4.7, 1.4, 49.4)], [0.12, 0.2, 0.12], 'merah', 6)
        # rambut hitam disisir ke belakang, ujung lancip di dahi
        bola(T(-0.4, 0, 54.0), 4.5, 'rambut', (1.02, 0.98, 0.9))
        kerucut(T(3.4, 0, 56.8), T(4.9, 0, 54.6), 1.3, 0.05, 'rambut', 10)
        for i, (y, z, pj) in enumerate([(-3.4, 55.5, 9), (-1.2, 57.6, 10), (1.4, 57.5, 9), (3.4, 55.3, 8), (-3.8, 52.5, 7), (3.8, 52.5, 7)]):
            pipa([T(1.5, y * 0.8, z), T(-3.5, y, z - 0.6), T(-3.5 - pj * 0.45, y * 0.9, z - pj * 0.55 + math.sin(fz + i) * 0.4)], [1.6, 1.3, 0.1], 'rambut', 8)
        # kerah tinggi
        for sy in (-1, 1):
            rows = []
            for i in range(8):
                u = i / 7
                rows.append([T(1.5 - 6.5 * u, sy * (2.4 + 5.0 * math.sin(u * math.pi * 0.8)), 44.0), T(2.6 - 11.5 * u, sy * (2.8 + 7.4 * math.sin(u * math.pi * 0.72)), 48.5 + 7.5 * math.sin(u * math.pi * 0.62))])
            jala(rows, 'merah', tebal=0.45)
            jala([[(p[0] - 0.35, p[1] + sy * 0.45, p[2]) for p in r] for r in rows], 'hitam_kain', tebal=0.35)
        # jubah panjang berkibar ke belakang
        NI, NJ = 22, 25
        def jubah(geser):
            rows = []
            for i in range(NI):
                u = i / (NI - 1); baris = []
                for j in range(NJ):
                    v = j / (NJ - 1) * 2 - 1
                    lebar = 6.8 + 12.5 * u
                    lengkung = math.cos(v * 1.25)
                    x = -2.0 - 3.0 * u - 19 * u * u - 5.0 * lengkung * (0.4 + u) + math.sin(u * 7.5 - fz + v * 1.6) * 2.6 * u + geser
                    y = v * lebar + math.sin(u * 5 - fz + v * 4) * 1.1 * u
                    z = 44.5 - 42.5 * u + abs(v) ** 2 * 2.2 * (1 - u) + math.sin(u * 6 - fz + v * 2.4) * 2.2 * u * u
                    if i == NI - 1: z += 3.6 * abs(math.sin(v * math.pi * 2.5))     # tepi bawah bergerigi seperti sayap
                    baris.append(T(x, y, max(0.6, z)))
                rows.append(baris)
            return rows
        jala(jubah(0.0), 'merah', tebal=0.3)
        jala(jubah(-0.55), 'hitam_kain', tebal=0.4)
        for sy in (-6.4, 6.4):
            bola(T(0, sy, 44.6), 1.3, 'perak')
        pipa([T(0, -6.4, 44.6), T(3.8, 0, 41.5), T(0, 6.4, 44.6)], [0.35, 0.35, 0.35], 'perak', 8)
        latar(-38, 22, -1, 63, 5.0, 'bangsawan_%02d' % f)
    if UJI: os.replace(os.path.join(OUT, 'bangsawan_00.webp'), os.path.join(OUT, 'bangsawan.webp'))
    else: _lembar_asli('bangsawan', 8, 4, 88)

# ---------------- Kelinci Pesulap: berjalan sambil melempar bunga, 12 bingkai ----------------
def kelinci():
    global P
    P = dict(tepi=[(1.0, 0.8, 0.9), (0.7, 0.55, 1.0), (1.0, 0.7, 0.5)], tanah=(0.3, 0.12, 0.2))
    for f in range(1 if UJI else 12):
        bersih(); _bahan_asli(); random.seed(2)
        M['bulu_p'] = mat('bp', (0.8, 0.78, 0.82), 0.0, 0.75, pancar=(0.5, 0.48, 0.55), kuat=0.12, noda=False)
        M['pink'] = mat('pinkK', (0.82, 0.22, 0.34), 0.0, 0.5, pancar=(0.8, 0.2, 0.3), kuat=0.1, noda=False)
        M['mata'] = mat('mataK', (0.012, 0.006, 0.012), 0.3, 0.08, noda=False)
        M['putih'] = mat('ptK', (1.0, 1.0, 1.0), 0.0, 0.4, pancar=(1.0, 1.0, 1.0), kuat=1.2)
        M['topi'] = mat('topi', (0.012, 0.01, 0.022), 0.35, 0.3, noda=False)
        M['rompi'] = mat('rompi', (0.075, 0.025, 0.16), 0.25, 0.42, noda=False)
        M['merah'] = mat('mrK', (0.55, 0.012, 0.035), 0.15, 0.38, pancar=(0.6, 0.02, 0.05), kuat=0.14, noda=False)
        M['emas'] = mat('emK', (0.85, 0.55, 0.12), 1.0, 0.28, noda=False)
        M['rotan'] = mat('rotan', (0.28, 0.13, 0.035), 0.05, 0.6, noda=False)
        for n_, w in [('b1', (0.95, 0.2, 0.35)), ('b2', (1.0, 0.72, 0.1)), ('b3', (0.55, 0.3, 0.95))]:
            M[n_] = mat(n_, w, 0, 0.5, pancar=w, kuat=0.18, noda=False)
        u = f / 12; fz = u * math.tau
        bob = abs(math.sin(fz)) * 1.3
        yaw = Matrix.Rotation(-0.72, 3, 'Z')
        def T(x, y, z): return tuple(yaw @ Vector((x, y, z)))
        Tb = lambda x, y, z: T(x, y, z + bob)
        for sy, fase in ((-3.4, 0.0), (3.4, math.pi)):   # kaki
            fx = 4.2 * math.cos(fz + fase); angkat = max(0.0, -math.sin(fz + fase)) * 3.2
            pipa([Tb(0, sy, 9), T(fx * 0.6, sy, 5 + angkat), T(fx, sy, 2.2 + angkat)], [2.9, 2.3, 1.9], 'bulu_p', 12)
            bola(T(fx + 1.8, sy, 1.7 + angkat), 2.5, 'bulu_p', (1.55, 0.95, 0.72))
        bola(Tb(0, 0, 13.5), 7.2, 'bulu_p', (0.95, 0.92, 1.12))       # badan
        bola(Tb(-7.2, 0, 9.5), 3.1, 'bulu_p')                          # ekor kapas
        def loft(prof, nama):
            rows = []
            for q in mulus([Vector(p) for p in prof], 5):
                z, xc, rx, ry = q
                rows.append([Tb(xc + rx * math.cos(t), ry * math.sin(t), z) for t in [j / 28 * math.tau for j in range(28)]])
            jala(rows, nama)
        loft([(9.5, 0, 6.6, 6.4), (13.5, 0, 7.25, 7.0), (18, 0, 6.3, 6.1), (20.5, 0, 4.4, 4.3)], 'rompi')
        for z in (12.2, 15.4): bola(Tb(7.35, -1.7, z), 0.62, 'emas')
        for sy in (-1, 1):                                            # kerah putih
            jala([[Tb(5.4, sy * 0.3, 20.8), Tb(5.0, sy * 3.0, 20.4)], [Tb(7.6, sy * 0.4, 18.2), Tb(6.8, sy * 2.6, 17.2)]], 'putih', tebal=0.35)
        bola(Tb(7.0, 0, 19.6), 1.15, 'merah')                          # simpul dan dasi
        jala([[Tb(7.3, -0.6, 19.0), Tb(7.3, 0.6, 19.0)], [Tb(8.4, -1.8, 13.4), Tb(8.4, 1.8, 13.4)], [Tb(8.1, -0.1, 11.0), Tb(8.1, 0.1, 11.0)]], 'merah', tebal=0.5)
        # tangan jauh memegang keranjang bunga
        pipa([Tb(0.5, 5.8, 18.5), Tb(4.2, 8.0, 15), Tb(8.2, 7.0, 14.2)], [2.0, 1.6, 1.5], 'bulu_p', 10)
        kx, ky, kz = 9.4, 6.4, 9.0
        kerucut(Tb(kx, ky, kz), Tb(kx, ky, kz + 4.6), 2.6, 3.9, 'rotan', 18)
        pipa([Tb(kx - 3.6, ky, kz + 4.4), Tb(kx, ky, kz + 9.2), Tb(kx + 3.6, ky, kz + 4.4)], [0.45, 0.45, 0.45], 'rotan', 8)
        for i in range(9):
            a = i / 9 * math.tau
            bola(Tb(kx + 2.4 * math.cos(a), ky + 2.4 * math.sin(a), kz + 5.0 + 0.6 * (i % 2)), 1.25, ['b1', 'b2', 'b3'][i % 3])
        # tangan dekat melempar (kunci gerak per bingkai)
        KUNCI = [(0.00, (3.6, -9.0, 12.5)), (0.22, (-4.5, -10.0, 15.5)), (0.40, (-6.0, -10.0, 23.0)), (0.55, (10.0, -11.0, 20.0)), (0.70, (11.5, -10.0, 16.0)), (1.00, (3.6, -9.0, 12.5))]
        for (ua, pa), (ub, pb) in zip(KUNCI, KUNCI[1:]):
            if ua <= u <= ub:
                s = (u - ua) / (ub - ua); s = s * s * (3 - 2 * s); tangan = Vector(pa).lerp(Vector(pb), s); break
        bahu = Vector((0.3, -5.8, 18.6)); siku = bahu.lerp(tangan, 0.5) + Vector((-0.8, -1.8, -1.6))
        pipa([Tb(*bahu), Tb(*siku), Tb(*tangan)], [2.1, 1.7, 1.5], 'bulu_p', 10)
        bola(Tb(*tangan), 2.0, 'bulu_p')
        if u < 0.48:
            for i, (dx, dz) in enumerate([(0.9, 1.9), (-0.9, 1.5), (0.1, 2.9)]):
                bola(Tb(tangan.x + dx, tangan.y - 0.4, tangan.z + dz), 1.15, ['b1', 'b2', 'b3'][i])
        # kepala
        hz = 29.0
        bola(Tb(1.0, 0, hz), 9.2, 'bulu_p', (0.98, 1.04, 0.93))
        bola(Tb(5.8, -2.6, hz - 3.6), 3.5, 'bulu_p', (1.05, 1.0, 0.85)); bola(Tb(5.8, 2.6, hz - 3.6), 3.5, 'bulu_p', (1.05, 1.0, 0.85))
        bola(Tb(9.6, 0, hz - 2.0), 1.15, 'pink', (0.8, 1.3, 0.85))
        pipa([Tb(9.5, -1.6, hz - 4.4), Tb(9.6, 0, hz - 3.6), Tb(9.5, 1.6, hz - 4.4)], [0.22, 0.3, 0.22], 'mata', 6)
        bola(Tb(9.0, 0, hz - 5.0), 0.8, 'putih', (0.5, 1.1, 1.0))
        for sy in (-1, 1):
            bola(Tb(8.4, sy * 3.6, hz + 0.6), 2.15, 'mata', (0.62, 0.9, 1.15))
            bola(Tb(9.75, sy * 3.2, hz + 1.7), 0.66, 'putih')
            bola(Tb(9.5, sy * 4.0, hz - 0.3), 0.32, 'putih')
            bola(Tb(6.6, sy * 6.2, hz - 2.6), 1.9, 'pink', (0.5, 1.0, 0.65))      # pipi merona
        ay = math.sin(fz * 2) * 0.7
        for sy, tekuk in ((-1, False), (1, True)):                    # telinga
            a0 = (-0.5, sy * 5.2, hz + 7.0); a1 = (-2.4, sy * 8.0, hz + 14.5 + ay)
            a2 = (-3.0 + (3.6 if tekuk else 0), sy * (9.0 + (2.6 if tekuk else 0)), hz + (19.0 if tekuk else 22.0) + ay)
            pipa([Tb(*a0), Tb(*a1), Tb(*a2)], [2.3, 3.0, 1.5], 'bulu_p', 14)
            pipa([Tb(a0[0] + 2.1, a0[1], a0[2] + 1), Tb(a1[0] + 2.6, a1[1], a1[2]), Tb(a2[0] + 1.2, a2[1], a2[2] - 1.5)], [0.6, 1.6, 0.4], 'pink', 14)
        # topi sulap
        alas = Vector((-0.6, 0, hz + 7.8)); ats = Vector((-0.12, 0, 1)).normalized()
        K = lambda h: Tb(*(alas + ats * h))
        kerucut(K(0.0), K(0.9), 8.2, 8.2, 'topi', 32)
        kerucut(K(0.8), K(10.4), 5.0, 5.9, 'topi', 32)
        kerucut(K(1.0), K(3.3), 5.25, 5.35, 'merah', 32)
        bola(Tb(*(alas + ats * 2.2 + Vector((5.2, -1.4, 0)))), 0.9, 'emas')
        latar(-19, 21, -1, 55, 5.0, 'kelinci_%02d' % f)
    if UJI: os.replace(os.path.join(OUT, 'kelinci_00.webp'), os.path.join(OUT, 'kelinci.webp'))
    else: _lembar_asli('kelinci', 12, 4, 90)

# ---------------- Penjaga Bulan: raksasa bertudung bertopeng porselen + sayap bangau (digambar semi transparan) ----------------
def _bahan_jaga():
    M['perak'] = mat('pkJ', (0.55, 0.62, 0.82), 0.65, 0.28, pancar=(0.35, 0.45, 0.85), kuat=0.35, noda=False)
    M['putih'] = mat('ptJ', (0.82, 0.86, 0.98), 0.1, 0.35, pancar=(0.6, 0.68, 1.0), kuat=0.5, noda=False)
    M['gelap'] = mat('glJ', (0.014, 0.012, 0.035), 0.5, 0.34, pancar=(0.04, 0.03, 0.12), kuat=0.6, noda=False)
    M['nila'] = mat('niJ', (0.045, 0.03, 0.11), 0.35, 0.4, pancar=(0.1, 0.05, 0.26), kuat=0.7, noda=False)
    M['merah'] = mat('mrJ', (0.55, 0.008, 0.035), 0.2, 0.3, pancar=(1.0, 0.03, 0.1), kuat=1.3, noda=False)
    M['mata'] = mat('mtJ', (1.0, 0.3, 0.35), 0, 0.3, pancar=(1.0, 0.18, 0.25), kuat=4.0)
    M['topeng'] = mat('tpJ', (0.86, 0.86, 0.92), 0.05, 0.22, pancar=(0.55, 0.6, 0.85), kuat=0.22, noda=False)

def _halo(nama, rgb, lebar, kuat):
    """Pendar lembut di sekeliling siluet, dipanggang ke dalam gambar (HP tidak perlu memburamkan)."""
    from PIL import Image, ImageFilter
    berkas = os.path.join(OUT, nama + '.webp'); im = Image.open(berkas).convert('RGBA')
    a = im.getchannel('A').filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(lebar)).point(lambda v: min(255, int(v * kuat)))
    h = Image.new('RGBA', im.size, (*rgb, 0)); h.putalpha(a); h.alpha_composite(im)
    h.save(berkas, quality=86, method=6)

def _satu(nama, x0, x1, z0, z1, sampel):
    latar(x0, x1, z0, z1, 3.0, nama + '_00', sampel=sampel)
    os.replace(os.path.join(OUT, nama + '_00.webp'), os.path.join(OUT, nama + '.webp'))

def penjaga():
    global P
    P = dict(tepi=[(0.75, 0.82, 1.0), (1.0, 0.1, 0.2), (0.55, 0.4, 1.0)], tanah=(0.12, 0.03, 0.12))
    bersih(); _bahan_asli(); random.seed(11); _bahan_jaga()
    def cincin_(prof, nama, seg=40, dari=0.0, sampai=math.tau, tebal=0.0):
        rows = []
        for q in mulus([Vector(p) for p in prof], 6):
            z, rx, ry, yc = q
            rows.append([(rx * math.sin(t), yc - ry * math.cos(t), z) for t in [dari + (sampai - dari) * k / seg for k in range(seg + (0 if sampai - dari >= math.tau else 1))]])
        jala(rows, nama, tutup=sampai - dari >= math.tau, tebal=tebal)
    # badan: jubah meruncing ke kabut di bawah
    cincin_([(72, 16, 9, 44), (100, 24, 13, 44), (128, 31, 17, 44), (150, 42, 19, 44), (164, 30, 16, 44), (174, 11, 10, 42)], 'nila')
    for sd in (-1, 1):                                                # kerah jubah berlapis
        pipa([(sd * 3, 24, 112), (sd * 9, 23, 142), (sd * 15, 25, 166), (sd * 12, 30, 178)], [1.2, 2.4, 2.8, 0.8], 'perak', 16)
        pipa([(sd * 7, 23, 112), (sd * 14, 22, 142), (sd * 21, 24, 164)], [0.5, 1.1, 0.6], 'merah', 16)
    for k in range(3):                                                # bulan sabit di dada
        z = 148 - k * 13; r = 17 - k * 3
        pipa([(-r, 24, z + 5), (-r * 0.55, 22, z - 1), (0, 21, z - 3.4), (r * 0.55, 22, z - 1), (r, 24, z + 5)], [0.3, 2.0, 3.0, 2.0, 0.3], 'perak', 16)
        bola((0, 19, z + 1.5), 2.2, 'merah')
    # pelindung bahu: tiga bilah sabit bertumpuk
    for sd in (-1, 1):
        for k in range(3):
            z = 170 - k * 10; x1 = 58 + k * 9
            rows = []
            for i in range(21):
                u = i / 20
                c = Vector((sd * (14 + (x1 - 14) * u), 30 - 4 * math.sin(math.pi * u) - k, z + 7 * math.sin(math.pi * u * 0.85) - 20 * u ** 2.2))
                w = 12 * math.sin(math.pi * (u * 0.86 + 0.1)) ** 0.6 * (1 - 0.45 * u) + 0.3
                rows.append([tuple(c + Vector((0, 0, w * 0.55))), tuple(c + Vector((0, -3.2, 0))), tuple(c - Vector((0, 0, w * 0.55)))])
            jala(rows, 'nila' if k % 2 else 'gelap', tebal=0.8)
            pipa([r[2] for r in rows[::2]], [0.5] + [1.25] * 9 + [0.2], 'perak', 12)
            pipa([tuple(Vector(r[1]) + Vector((0, -0.8, -1.5))) for r in rows[::2]], [0.3] + [0.75] * 9 + [0.2], 'merah', 12)
            bola(tuple(Vector(rows[-1][1]) + Vector((0, -1, 0))), 2.0, 'merah')
    # leher, tudung, kepala
    pipa([(0, 42, 168), (0, 38, 188)], [9, 8], 'nila', 8)
    for z, r, n in ((184, 10.5, 'perak'), (178, 13.5, 'merah'), (172, 17, 'perak')):   # kalung bertingkat menutup leher
        pipa([(-r, 30, z + 4), (-r * 0.55, 24, z - 1), (0, 22, z - 2.6), (r * 0.55, 24, z - 1), (r, 30, z + 4)], [0.3, 1.2, 1.7, 1.2, 0.3], n, 16)
    cincin_([(180, 17, 16, 40), (192, 27, 23, 40), (208, 28, 24, 40), (222, 22, 21, 41), (232, 11, 13, 43), (236, 1, 2, 44)], 'nila', 36, math.radians(58), math.radians(302), tebal=1.4)
    for sd in (-1, 1):                                                # tepi tudung
        tp = [(sd * 14.5, 31, 180), (sd * 23, 27, 193), (sd * 23.8, 26, 209), (sd * 18.6, 29, 222), (sd * 9, 35, 232), (0, 40, 236)]
        pipa(tp, [1.0, 1.7, 1.9, 1.7, 1.3, 1.0], 'perak', 18)
        pipa([(x * 0.9, y - 1.5, z - 1.2) for x, y, z in tp], [0.4, 0.8, 0.9, 0.8, 0.6, 0.4], 'merah', 18)
    bola((0, 38, 206), 15.5, 'gelap', (1.0, 0.95, 1.15))
    # topeng porselen: wajah tenang, mata terpejam menyala tipis
    rows = []
    for i in range(29):
        v = -1 + 2 * i / 28; z = 205 + v * 19
        half = 14.2 * math.sqrt(max(0.0, 1 - v * v)) ** 0.9 * (1.0 if v > 0 else 1 - 0.48 * v * v)
        rows.append([(half * s_, 22.5 - 8.0 * math.cos(s_ * 1.35) * math.sqrt(max(0.05, 1 - v * v * 0.8)), z) for s_ in [-1 + 2 * k / 24 for k in range(25)]])
    jala(rows, 'topeng', tebal=0.8)
    def depan(x, z):                                                  # y permukaan topeng
        v = max(-0.98, min(0.98, (z - 205) / 19)); half = 14.2 * math.sqrt(1 - v * v) ** 0.9 * (1.0 if v > 0 else 1 - 0.48 * v * v)
        return 22.5 - 8.0 * math.cos(max(-1, min(1, x / half)) * 1.35) * math.sqrt(max(0.05, 1 - v * v * 0.8)) - 0.9
    def garis(pts, r, nama): pipa([(x, depan(x, z), z) for x, z in pts], r, nama, 14)
    for sd in (-1, 1):
        garis([(sd * 3.0, 207.6), (sd * 6.4, 206.2), (sd * 10.6, 209.4)], [0.35, 1.05, 0.25], 'mata')          # mata
        garis([(sd * 2.4, 211.4), (sd * 6.4, 212.0), (sd * 11.2, 214.6)], [0.3, 0.55, 0.15], 'gelap')          # alis
        garis([(sd * 10.8, 204), (sd * 8.4, 198), (sd * 4.6, 193.5)], [0.15, 0.8, 0.15], 'merah')              # guratan pipi
    garis([(-3.2, 195.4), (0, 194.6), (3.2, 195.4)], [0.15, 0.6, 0.15], 'merah')                               # bibir
    garis([(0, 216), (0, 209), (0, 200)], [0.9, 0.55, 0.15], 'merah')
    bola((0, depan(0, 218) - 0.6, 218), 2.3, 'merah')
    # mahkota bulan sabit
    pipa([(-19, 20, 245), (-16, 16, 231), (-8, 14, 222.5), (0, 13.5, 220.5), (8, 14, 222.5), (16, 16, 231), (19, 20, 245)], [0.2, 1.7, 3.0, 3.4, 3.0, 1.7, 0.2], 'perak', 18)
    pipa([(-15, 14, 232), (-7, 12, 224.5), (0, 11.5, 223.2), (7, 12, 224.5), (15, 14, 232)], [0.2, 0.7, 0.8, 0.7, 0.2], 'putih', 18)
    # rambut perak panjang berkibar
    for sd in (-1, 1):
        for i in range(7):
            x = 13 + i * 1.6
            pipa([(sd * x * 0.8, 30, 214 - i * 2), (sd * (x + 7 + i), 30, 192 - i * 3), (sd * (x + 5 + i * 3.4), 31, 166 - i * 4), (sd * (x + 17 + i * 4.4), 32, 140 - i * 2)], [1.6, 2.0, 1.3, 0.05], 'putih' if i % 3 == 0 else 'perak', 16)
    _satu('penjaga', -84, 84, 68, 250, 36)
    from PIL import Image, ImageChops      # bagian bawah jubah luruh menjadi kabut
    berkas = os.path.join(OUT, 'penjaga.webp'); im = Image.open(berkas).convert('RGBA')
    g = Image.new('L', (1, im.height))
    for y in range(im.height):
        z = 250 - (y + 0.5) / 3.0
        t = max(0.0, min(1.0, (z - 76) / 62.0)); g.putpixel((0, y), int(255 * t * t * (3 - 2 * t)))
    im.putalpha(ImageChops.multiply(im.getchannel('A'), g.resize(im.size))); im.save(berkas, quality=92, method=6)
    _halo('penjaga', (150, 40, 110), 6, 0.85)

def sayap():
    global P
    P = dict(tepi=[(0.8, 0.88, 1.0), (1.0, 0.12, 0.18), (0.65, 0.75, 1.0)], tanah=(0.1, 0.04, 0.08))
    bersih(); _bahan_asli(); random.seed(6); _bahan_jaga()
    kunci = [Vector((14, 6, 82)), Vector((42, 8, 122)), Vector((88, 6, 148)), Vector((134, 0, 150)), Vector((170, -6, 134)), Vector((192, -10, 104))]
    def tepi(u):
        i = min(len(kunci) - 2, int(u * (len(kunci) - 1))); s = u * (len(kunci) - 1) - i
        p0, p1, p2, p3 = kunci[max(0, i - 1)], kunci[i], kunci[i + 1], kunci[min(len(kunci) - 1, i + 2)]
        return 0.5 * ((2 * p1) + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s * s * s)
    pipa([tuple(tepi(u)) for u in (0, 0.2, 0.4, 0.6, 0.8, 1.0)], [8.5, 7.0, 5.6, 4.2, 2.8, 0.8], 'perak', 18)
    pipa([tuple(tepi(u) + Vector((0, -7.5, -2))) for u in (0.04, 0.2, 0.4, 0.6, 0.8, 0.96)], [0.8, 1.2, 1.1, 0.9, 0.7, 0.3], 'merah', 18)
    for i in range(30):                                               # bulu panjang berujung gelap
        u = (i + 0.5) / 30
        p = tepi(u)
        arah = Vector((0.04 + 0.62 * u, 0, -1 + 0.34 * u)).normalized()
        pj = 20 + 46 * math.sin(min(1.0, u * 0.9 + 0.08) * math.pi * 0.7)
        bulu(tuple(p + Vector((0, 4, 0))), tuple(arah), pj, 9.5, 'nila', lengkung=-0.12)
        bulu(tuple(p + Vector((0, 1.6, 0))), tuple(arah), pj * 0.72, 9.0, 'perak', lengkung=-0.12)
        bulu(tuple(p + Vector((0, -1.0, 0))), tuple(arah), pj * 0.4, 8.6, 'putih', lengkung=-0.12)
        if i % 3 == 1: bola(tuple(p + arah * (pj * 0.74) + Vector((0, -0.5, 0))), 1.3, 'merah')
    _satu('sayap', -4, 224, 26, 170, 30)
    _halo('sayap', (120, 70, 190), 5, 0.7)

# ---------------- Rusuk Bulan: kurungan pelindung dari bilah perak bertali merah (lapis belakang + depan) ----------------
# Lengkung tiap rusuk ditulis ulang di KedaiRupa.html (nbRusuk) untuk cahaya yang berjalan; ubah di kedua tempat.
RUSUK = [(112, 84), (94, 108), (73, 124), (51, 126), (29, 112)]      # (tinggi pangkal, lebar)
def titik_rusuk(sd, h, W, u):
    th = u * math.pi * 0.86
    return Vector((sd * (4 + W * max(0.0, math.sin(th)) ** 0.8), 30 * math.cos(th), h + 12 * math.sin(math.pi * min(1.0, u * 1.5)) - 34 * u ** 1.7))

def rusuk():
    global P
    P = dict(tepi=[(0.8, 0.9, 1.0), (1.0, 0.1, 0.16), (0.6, 0.72, 1.0)], tanah=(0.1, 0.05, 0.1))
    for nama, depan in (('rusukb', False), ('rusukd', True)):
        bersih(); _bahan_asli(); random.seed(3)
        M['perak'] = mat('pkR', (0.16, 0.002, 0.025), 0.4, 0.28, pancar=(0.5, 0.004, 0.07), kuat=0.75, noda=False)     # bilah energi merah tua
        M['putih'] = mat('ptR', (0.6, 0.66, 0.85), 0.8, 0.22, pancar=(0.45, 0.55, 0.9), kuat=0.45, noda=False)          # tepi perak tipis
        M['gelap'] = mat('glR', (0.006, 0.004, 0.012), 0.6, 0.3, pancar=(0.02, 0.0, 0.03), kuat=0.3, noda=False)
        M['merah'] = mat('mrR', (0.8, 0.01, 0.05), 0.1, 0.3, pancar=(1.0, 0.012, 0.06), kuat=1.5, noda=False)            # urat nyala
        M['tulang'] = mat('tlR', (0.5, 0.56, 0.78), 0.7, 0.24, pancar=(0.3, 0.36, 0.7), kuat=0.35, noda=False)
        for sd in (-1, 1):
            for k, (h, W) in enumerate(RUSUK):
                us = [i / 60 for i in range(61)]
                us = [u for u in us if (titik_rusuk(sd, h, W, u).y < 1.0) == depan]
                if len(us) < 3: continue
                lebar = lambda u: 8.4 * max(0.0, math.sin(math.pi * (u * 0.9 + 0.08))) ** 0.55 * (1 - 0.35 * u) + 0.35
                rows = []
                for u in us:
                    c = titik_rusuk(sd, h, W, u); d = titik_rusuk(sd, h, W, min(1, u + 0.01)) - titik_rusuk(sd, h, W, max(0, u - 0.01))
                    n = Vector((-d.z, 0, d.x)).normalized()
                    if n.z < 0: n = -n                                   # n = sisi atas bilah
                    w = lebar(u)
                    rows.append([c + n * w * 0.62, c + Vector((0, -w * 0.32, 0)), c - n * w * 0.5])
                jala([[tuple(p) for p in r] for r in rows], 'perak', tebal=0.7)
                pipa([tuple(r[0]) for r in rows[::3]] + [tuple(rows[-1][0])], [0.7 + 0.2 * lebar(u) for u in us[::3]] + [0.3], 'gelap', 10)
                pipa([tuple(r[2] + Vector((0, -0.6, 0))) for r in rows[::3]] + [tuple(rows[-1][2])], [0.25 + 0.04 * lebar(u) for u in us[::3]] + [0.15], 'putih', 10)
                pipa([tuple(r[1] + Vector((0, -0.7, 0.2))) for r in rows[::3]] + [tuple(rows[-1][1])], [0.55] * len(us[::3]) + [0.2], 'merah', 10)
                for i in range(6, len(rows) - 3, 7):                     # ikatan zirah
                    a, b_, c_ = rows[i]
                    pipa([tuple(a + Vector((0, -0.8, 0))), tuple(b_ + Vector((0, -1.2, 0))), tuple(c_ + Vector((0, -0.8, 0)))], [0.7, 0.9, 0.7], 'gelap', 8)
                    bola(tuple(b_ + Vector((0, -2.0, 0))), 0.75, 'putih')
                if depan:                                                # ujung: manik merah berumbai
                    t_ = titik_rusuk(sd, h, W, 1.0)
                    bola(tuple(t_), 2.3, 'tulang'); bola(tuple(t_ + Vector((0, -2.0, 0))), 1.2, 'merah')
        if not depan:                                                    # tulang belakang: susunan bulan sabit
            for i in range(9):
                z = 8 + i * 13.0; r = 8.6 - i * 0.28
                pipa([(-r, 30, z + 5), (-r * 0.55, 29, z - 0.6), (0, 28, z - 2.6), (r * 0.55, 29, z - 0.6), (r, 30, z + 5)], [0.4, 2.4, 3.1, 2.4, 0.4], 'tulang', 12)
                bola((0, 26, z + 2.4), 2.3, 'merah'); bola((0, 26.5, z + 7.2), 1.2, 'putih')
        _satu(nama, -160, 160, -22, 138, 40)
        from PIL import Image, ImageEnhance      # merah lebih pekat
        berkas = os.path.join(OUT, nama + '.webp'); im = Image.open(berkas).convert('RGBA'); a = im.getchannel('A')
        rgb = ImageEnhance.Contrast(ImageEnhance.Color(im.convert('RGB')).enhance(1.35)).enhance(1.12); rgb.putalpha(a); rgb.save(berkas, quality=92, method=6)
        _halo(nama, (185, 8, 46), 8, 1.05)

# ---------------- Penjaga Ninja Bulan: zirah hitam bertali merah, syal berkibar, 8 bingkai ----------------
def ninja():
    global P
    P = dict(tepi=[(0.8, 0.88, 1.0), (1.0, 0.12, 0.18), (0.55, 0.65, 1.0)], tanah=(0.1, 0.03, 0.05))
    for f in range(1 if UJI else 8):
        bersih(); _bahan_asli(); random.seed(9)
        M['kain'] = mat('knN', (0.012, 0.012, 0.018), 0.1, 0.62, noda=False)
        M['zirah'] = mat('zrN', (0.022, 0.022, 0.032), 0.65, 0.28, noda=False)
        M['merah'] = mat('mrN', (0.45, 0.008, 0.028), 0.2, 0.4, pancar=(0.7, 0.02, 0.06), kuat=0.22, noda=False)
        M['perak'] = mat('pkN', (0.62, 0.66, 0.76), 1.0, 0.2, noda=False)
        M['kulit'] = mat('klN', (0.56, 0.36, 0.26), 0.0, 0.55, noda=False)
        M['mata'] = mat('mtN', (0.012, 0.008, 0.012), 0.2, 0.15, noda=False)
        M['putih'] = mat('ptN', (0.9, 0.93, 1.0), 0, 0.4, pancar=(0.8, 0.86, 1.0), kuat=0.8)
        fz = f / 8 * math.tau; napas = math.sin(fz) * 0.35
        yaw = Matrix.Rotation(-0.8, 3, 'Z')
        def T(x, y, z): return tuple(yaw @ Vector((x, y, z)))
        def loft(prof, nama):
            rows = []
            for q in mulus([Vector(p) for p in prof], 5):
                z, xc, rx, ry = q
                rows.append([T(xc + rx * math.cos(t), ry * math.sin(t), z) for t in [j / 28 * math.tau for j in range(28)]])
            jala(rows, nama)
        def lingkar(z, rx, ry, r, nama, xc=0.0):
            pipa([T(xc + rx * math.cos(t), ry * math.sin(t), z) for t in [j / 16 * math.tau for j in range(17)]], [r] * 17, nama, 6)
        for sy, mx in ((-3.8, 1.6), (3.8, -1.6)):                     # kaki kuda-kuda
            pipa([T(0, sy * 0.8, 25), T(mx, sy * 1.25, 13), T(mx * 0.8, sy * 1.4, 3)], [3.9, 2.9, 2.2], 'kain', 12)
            pipa([T(mx + 1.0, sy * 1.28, 11.5), T(mx * 0.8 + 0.8, sy * 1.4, 3.6)], [2.9, 2.5], 'zirah', 12)
            for z in (10.6, 5.2): lingkar(z, 2.9, 2.9, 0.18, 'merah', mx + 0.7)
            bola(T(mx * 0.8 + 2.0, sy * 1.4, 1.8), 2.1, 'zirah', (1.7, 1.0, 0.85))
        loft([(23, 0, 4.6, 6.2), (28, 0, 4.0, 5.2), (35, 0.2, 5.2, 7.2), (41, 0.3, 5.6, 8.4), (44.5, 0, 4.2, 7.0), (46.5, 0, 2.0, 3.0)], 'zirah')
        for z, rx, ry in ((30.2, 4.6, 5.9), (33.6, 5.15, 6.95), (37.0, 5.6, 7.7), (40.4, 5.7, 8.45)): lingkar(z + napas * 0.3, rx + 0.1, ry + 0.1, 0.22, 'merah', 0.25)
        lingkar(26.2, 4.55, 5.75, 0.9, 'merah')
        for i in range(-2, 3):                                        # rok zirah (kusazuri)
            a = i * 0.55
            x, y = 4.6 * math.cos(a), 6.0 * math.sin(a)
            jala([[T(x, y - 1.6 * math.cos(a), 26), T(x, y + 1.6 * math.cos(a), 26)], [T(x * 1.35, y * 1.3 - 1.8 * math.cos(a), 17.5), T(x * 1.35, y * 1.3 + 1.8 * math.cos(a), 17.5)]], 'zirah', tebal=0.7)
            pipa([T(x * 1.38, y * 1.3 - 1.8 * math.cos(a), 18.3), T(x * 1.38, y * 1.3 + 1.8 * math.cos(a), 18.3)], [0.32, 0.32], 'merah', 4)
        kerucut(T(5.6, 0, 39), T(6.6, 0, 39), 2.2, 2.0, 'perak', 20); bola(T(6.8, 0, 39), 0.95, 'merah')
        for sy in (-1, 1):                                            # pelindung bahu
            for k in range(3):
                z = 45.0 - k * 2.7; y = sy * (8.6 + k * 1.1)
                jala([[T(-3.6, y - sy * 1.2, z + 1.4), T(3.6, y - sy * 1.2, z + 1.4)], [T(-4.0, y + sy * 0.8, z - 1.4), T(4.0, y + sy * 0.8, z - 1.4)]], 'zirah', tebal=0.7)
                pipa([T(-4.1, y + sy * 0.95, z - 1.4), T(4.1, y + sy * 0.95, z - 1.4)], [0.3, 0.3], 'merah', 4)
        # lengan bersedekap segel: tangan dekat di depan dada
        pipa([T(0, -8.2, 41), T(2.0, -10.4, 33), T(7.2, -3.4, 36 + napas)], [2.8, 2.3, 1.8], 'kain', 12)
        pipa([T(3.0, -9.6, 33.4), T(6.6, -4.4, 35.6 + napas)], [2.6, 2.2], 'zirah', 12)
        pipa([T(0, 8.2, 41), T(2.0, 10.4, 33), T(7.2, 2.4, 34.5 + napas)], [2.8, 2.3, 1.8], 'kain', 12)
        bola(T(7.8, -2.0, 36.6 + napas), 1.75, 'kulit'); bola(T(7.8, 0.8, 35.4 + napas), 1.75, 'zirah')
        for y in (-2.6, -1.4):
            pipa([T(8.1, y, 37.2 + napas), T(8.2, y, 41.0 + napas)], [0.62, 0.5], 'kulit', 6)
        # kepala: tudung, penutup mulut, pelindung dahi bulan
        pipa([T(0.3, 0, 45), T(0.6, 0, 49)], [2.4, 2.2], 'kain', 10)
        bola(T(0.9, 0, 52.4), 4.6, 'kulit', (0.95, 0.9, 1.05))
        bola(T(-0.3, 0, 53.4), 5.4, 'kain', (1.0, 1.02, 1.0))
        jala([[T(4.6 * math.cos(a) + 0.95, 4.35 * math.sin(a), 51.6) for a in [i / 12 * 2.6 - 1.3 for i in range(13)]], [T(3.6 * math.cos(a) + 0.9, 3.7 * math.sin(a), 47.8) for a in [i / 12 * 2.6 - 1.3 for i in range(13)]]], 'zirah', tebal=0.6)
        jala([[T(4.75 * math.cos(a) + 0.9, 4.5 * math.sin(a), 56.4) for a in [i / 12 * 2.8 - 1.4 for i in range(13)]], [T(4.95 * math.cos(a) + 0.9, 4.7 * math.sin(a), 54.2) for a in [i / 12 * 2.8 - 1.4 for i in range(13)]]], 'perak', tebal=0.6)
        jala([[T(5.0 * math.cos(a) + 0.8, 4.6 * math.sin(a), 53.9) for a in [i / 12 * 2.2 - 1.1 for i in range(13)]], [T(4.9 * math.cos(a) + 0.8, 4.55 * math.sin(a), 52.0) for a in [i / 12 * 2.2 - 1.1 for i in range(13)]]], 'kulit', tebal=0.3)
        for sy in (-1.7, 1.7):
            bola(T(5.6, sy, 52.9), 0.72, 'mata', (0.5, 1.25, 0.7)); bola(T(6.0, sy - 0.3, 53.1), 0.24, 'putih')
            pipa([T(5.9, sy * 0.45, 53.9), T(5.6, sy * 1.6, 54.3)], [0.3, 0.2], 'kain', 4)
        pipa([T(5.6, -3.4, 60.6), T(6.0, -1.8, 57.6), T(6.2, 0, 56.6), T(6.0, 1.8, 57.6), T(5.6, 3.4, 60.6)], [0.15, 0.75, 1.0, 0.75, 0.15], 'perak', 12)   # hiasan bulan sabit
        bola(T(6.4, 0, 55.4), 0.8, 'merah')
        # katana di punggung
        pipa([T(-6.6, 8.5, 18), T(-6.2, -2.0, 38), T(-5.8, -6.6, 47)], [0.9, 1.05, 1.0], 'zirah', 10)
        pipa([T(-5.8, -6.6, 47), T(-5.4, -9.8, 53.5)], [0.95, 0.85], 'merah', 8)
        for s in (0.25, 0.55, 0.85):
            bola(tuple(Vector(T(-5.8, -6.6, 47)).lerp(Vector(T(-5.4, -9.8, 53.5)), s)), 0.75, 'perak', (1.0, 1.0, 0.6))
        # syal merah berkibar
        lingkar(47.2, 3.1, 3.3, 1.35, 'merah', 0.4)
        for ekor, (z0, pj, fase) in enumerate([(47.6, 26, 0.0), (46.0, 20, 1.7)]):
            rows = []
            for i in range(16):
                u = i / 15
                x = -2.5 - pj * u; z = z0 - 9 * u + math.sin(u * 6 - fz + fase) * 3.0 * u; y = (2.0 if ekor else -2.0) + math.sin(u * 4 - fz + fase) * 2.0 * u
                w = 2.0 + 1.0 * u - (2.6 * max(0, u - 0.8) * 5)
                rows.append([T(x, y, z + w), T(x, y + 0.4, z - w)])
            jala(rows, 'merah', tebal=0.3)
        latar(-32, 20, -1, 63, 5.0, 'ninja_%02d' % f)
    if UJI: os.replace(os.path.join(OUT, 'ninja_00.webp'), os.path.join(OUT, 'ninja.webp'))
    else: _lembar_asli('ninja', 8, 4, 88)

os.makedirs(OUT, exist_ok=True)
SEMUA = {'maung': maung, 'bangsawan': bangsawan, 'kelinci': kelinci, 'penjaga': penjaga, 'sayap': sayap, 'rusuk': rusuk, 'ninja': ninja}
for n in (sys.argv[1:] or list(SEMUA)):
    SEMUA[n]()
