# Render aset orisinal Set Naga Hitam (Blender sebagai modul Python: pip install bpy; api biru prosedural numpy).
# Pakai: python3 tools/render-naga.py [nama ...]   -> web/gambar/naga/*.webp
# Satuan model = satuan gambar kapal (x ke depan, z ke atas), kamera ortografis dari samping.
import bpy, bmesh, math, os, sys, random
import numpy as np
from PIL import Image
from mathutils import Vector, Matrix

_DIR = os.path.dirname(os.path.abspath(__file__))
# pinjam pembantu bentuk dari alat Set Penyihir Besi & Akademi Bintang (tanpa menjalankan modelnya)
exec(open(os.path.join(_DIR, 'render-akademi.py')).read().split('# ---------------- penghuni')[0])
OUT = os.path.join(_DIR, '..', 'web', 'gambar', 'naga')

BIRU = (0.02, 0.22, 1.0)

def bersisik(nama, warna, logam, kasar, skala=0.75, dalam=0.7, retak=0.0):
    """Kulit bersisik (benjol voronoi); retak > 0 = celah menyala biru di antara sisik."""
    m = mat(nama, warna, logam, kasar, noda=False)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    v = nt.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = skala
    nt.links.new(tc.outputs['Object'], v.inputs['Vector'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 1.0; bump.inputs['Distance'].default_value = dalam
    nt.links.new(v.outputs['Distance'], bump.inputs['Height']); bump.invert = True
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    if retak:
        e = nt.nodes.new('ShaderNodeTexVoronoi'); e.feature = 'DISTANCE_TO_EDGE'; e.inputs['Scale'].default_value = skala * 0.36
        nt.links.new(tc.outputs['Object'], e.inputs['Vector'])
        k = nt.nodes.new('ShaderNodeMath'); k.operation = 'LESS_THAN'; k.inputs[1].default_value = 0.018
        nt.links.new(e.outputs['Distance'], k.inputs[0])
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 0.09
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        kuat = nt.nodes.new('ShaderNodeMath'); kuat.operation = 'MULTIPLY'; nt.links.new(k.outputs[0], kuat.inputs[0])
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.46; mr.inputs['From Max'].default_value = 0.66; mr.inputs['To Max'].default_value = retak
        nt.links.new(n.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], kuat.inputs[1])
        b.inputs['Emission Color'].default_value = (0.05, 0.4, 1.0, 1)
        nt.links.new(kuat.outputs[0], b.inputs['Emission Strength'])
    return m

def bahan():
    M['sisik'] = bersisik('sisik', (0.016, 0.019, 0.028), 0.65, 0.34, 0.8, 0.8)
    M['sisikbesar'] = bersisik('sisikbesar', (0.02, 0.024, 0.036), 0.7, 0.3, 0.45, 0.9, 1.6)
    M['lempeng'] = mat('lempeng', (0.03, 0.035, 0.052), 0.75, 0.3)
    M['perut'] = mat('perut', (0.075, 0.07, 0.085), 0.55, 0.38)
    M['tanduk'] = mat('tanduk', (0.11, 0.095, 0.085), 0.25, 0.36)
    M['gigi'] = mat('gigi', (0.62, 0.56, 0.45), 0.1, 0.32, noda=False)
    M['selaput'] = bersisik('selaput', (0.012, 0.016, 0.045), 0.35, 0.45, 0.22, 0.5, 0.9)
    M['rongga'] = mat('rongga', (0.05, 0.006, 0.02), 0, 0.6, noda=False)
    M['zirah'] = mat('zirah', (0.028, 0.032, 0.045), 0.9, 0.3)
    M['emas'] = mat('emas', (0.3, 0.24, 0.16), 1, 0.3)
    M['kain'] = mat('kain', (0.01, 0.012, 0.03), 0.1, 0.65)
    M['mata'] = mat('mata', (0, 0, 0), 0, 0.5, pancar=(0.04, 0.55, 1.0), kuat=3.2)
    M['inti'] = mat('inti', (0, 0, 0), 0, 0.5, pancar=(0.6, 0.9, 1.0), kuat=2.4)
    M['biru'] = mat('biru', (0, 0, 0), 0, 0.5, pancar=BIRU, kuat=2.2)
    M['hitam'] = mat('hitam', (0.002, 0.002, 0.004), 0, 0.7, noda=False)

def latar(x0, x1, z0, z1, ppu, nama, sampel=48, rim=True):
    """Panggung malam dengan pinggiran cahaya biru dari bawah-belakang (seperti diterangi api biru)."""
    panggung(x0, x1, z0, z1, ppu, nama, 1, rim=False) if False else None
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
    lebar, tinggi = x1 - x0, z1 - z0; cam.ortho_scale = max(lebar, tinggi)
    o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o)
    o.location = ((x0 + x1) / 2, -400, (z0 + z1) / 2); o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -0.7; mr.inputs['From Max'].default_value = 0.9; nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.02, 0.12, 0.55, 1); e[1].position = 1.0; e[1].color = (0.6, 0.68, 0.85, 1)
    a = rp.color_ramp.elements.new(0.45); a.color = (0.012, 0.018, 0.045, 1)
    b = rp.color_ramp.elements.new(0.68); b.color = (0.22, 0.27, 0.4, 1)
    nt.links.new(mr.outputs['Result'], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1.0
    matahari((-0.3, -0.55, 0.78), (0.85, 0.9, 1.0), 3.0)
    if rim:
        matahari((0.75, 0.55, 0.3), (0.1, 0.55, 1.0), 6.5)
        matahari((-0.7, 0.55, 0.25), (0.05, 0.25, 1.0), 4.0)
        matahari((0.25, -0.2, -0.94), (0.01, 0.18, 1.0), 3.2)     # pantulan api dari bawah
    sc.render.engine = 'CYCLES'; sc.cycles.samples = sampel; sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = round(lebar * ppu); sc.render.resolution_y = round(tinggi * ppu)
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 90
    sc.render.filepath = os.path.abspath(os.path.join(OUT, nama + '.webp'))
    bpy.ops.render.render(write_still=True)
    print('jadi', nama, sc.render.resolution_x, sc.render.resolution_y, os.path.getsize(sc.render.filepath), flush=True)

def mulus(titik, n=8):
    """Catmull-Rom lewat daftar Vector (boleh berdimensi 4)."""
    P = [Vector(p) for p in titik]; h = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = [P[max(0, min(len(P) - 1, i + d))] for d in (-1, 0, 1, 2)]
        for k in range(n):
            u = k / n
            h.append(0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
    h.append(P[-1])
    return h

def tanduk(titik, jari, nama_mat='tanduk', gelang=True):
    pts = mulus(titik, 7); n = len(pts)
    rs = [jari * (1 - i / (n - 1)) ** 0.8 + 0.03 for i in range(n)]
    if gelang: rs = [r * (1.13 if i % 4 == 0 and i < n - 5 else 1.0) for i, r in enumerate(rs)]
    pipa([tuple(p) for p in pts], rs, nama_mat, 8)

# ---------------- kepala naga (engsel rahang di titik asal, moncong ke +x; T memindah/menskala) ----------------
ATAS = [(-7, 3.6, 6.4, 5.8), (-1, 5.0, 7.0, 6.4), (5, 5.0, 6.0, 5.4), (10, 3.6, 4.0, 3.9), (17, 2.8, 3.0, 3.2), (23, 3.2, 3.2, 2.7), (26.5, 2.2, 1.9, 1.8), (27.6, 1.4, 0.3, 0.4)]
BAWAH = [(-3, -1.0, 4.4, 5.2), (3, -2.4, 3.4, 4.4), (10, -2.5, 2.4, 3.2), (17, -2.1, 1.8, 2.5), (22.5, -1.6, 1.4, 1.6), (24.4, -1.2, 0.3, 0.3)]

def loft_kepala(prof, T, mulut, atas, nama_mat):
    rows = []
    for q in mulus([Vector(p) for p in prof], 5):
        x, zc, rz, ry = q
        baris = []
        for j in range(48):
            t = j / 48 * math.tau
            z = zc + rz * math.cos(t)
            z = max(z, mulut) if atas else min(z, mulut)
            baris.append(tuple(T((x, ry * math.sin(t) * (1 + 0.04 * math.sin(3 * t)), z))))
        rows.append(baris)
    jala(rows, nama_mat, tutup=True)

def kepala_atas(T, s):
    loft_kepala(ATAS, T, 0.2, True, 'sisik')
    random.seed(11)
    # rongga mulut & pangkal tenggorokan menyala
    bola(T((2.5, -2.0, 0.4)), 2.4 * s, 'biru', (1.3, 0.7, 0.7)); bola(T((8, -0.5, 0.5)), 3.0 * s, 'rongga', (2.2, 0.8, 0.45))
    # gigi atas
    for x, pj in [(6, 1.6), (8.6, 2.1), (11.2, 1.7), (13.6, 2.4), (16, 1.7), (18.4, 2.0), (20.8, 3.9), (23.4, 2.6), (25.6, 1.8)]:
        ry = np.interp(x, [p[0] for p in ATAS], [p[3] for p in ATAS])
        for sisi in (-1, 1):
            a = T((x, sisi * ry * 0.82, 0.8)); b = T((x - 0.5, sisi * ry * 0.9, 0.8 - pj))
            kerucut(tuple(a), tuple(b), (0.42 + pj * 0.09) * s, 0.02, 'gigi', 8)
    # bibir atas berduri
    pipa([tuple(T((x, -np.interp(x, [p[0] for p in ATAS], [p[3] for p in ATAS]) * 0.93, 0.7))) for x in (0, 6, 12, 18, 23, 26.6)], [0.75 * s] * 5 + [0.2 * s], 'lempeng', 6)
    # alis tebal & mata menyala bercelah
    bola(T((5.6, -5.0, 6.2)), 1.5 * s, 'hitam', (1.35, 0.55, 0.8))
    bola(T((5.8, -5.55, 6.2)), 1.08 * s, 'mata', (1.45, 0.55, 0.72))
    bola(T((6.0, -6.2, 6.2)), 0.55 * s, 'hitam', (0.36, 0.35, 1.25))
    tanduk([T((11.0, -3.4, 5.6)), T((7.4, -5.6, 8.0)), T((2.4, -6.2, 8.6)), T((-4.4, -6.4, 11.2))], 1.7 * s, 'lempeng', False)
    cahaya(tuple(T((6.4, -10, 5.8))), BIRU, 60 * s * s, 0.4)
    # lubang hidung & cula moncong
    bola(T((24.2, -2.3, 3.8)), 0.85 * s, 'hitam', (1.3, 0.6, 0.7)); bola(T((24.5, -2.55, 3.7)), 0.34 * s, 'biru')
    tanduk([T((23.4, -0.6, 5.6)), T((23.8, -0.8, 8.2)), T((22.0, -0.8, 10.2))], 1.15 * s)
    tanduk([T((19.4, -0.6, 5.2)), T((19.2, -0.8, 7.0)), T((17.4, -0.8, 8.2))], 0.8 * s)
    # tanduk utama menyapu ke belakang (dua sisi) + tanduk pipi
    for sisi, geser in [(-1, 0.0), (1, 3.4)]:
        tanduk([T((0.5 + geser, sisi * 4.2, 9.8)), T((-7 + geser, sisi * 5.4, 14.6)), T((-16 + geser, sisi * 6.2, 16.0)), T((-25 + geser, sisi * 6.0, 21.4))], 2.7 * s)
        tanduk([T((-2.6 + geser, sisi * 5.2, 6.4)), T((-10 + geser, sisi * 6.6, 8.0)), T((-18 + geser, sisi * 7.0, 7.4))], 1.7 * s)
    for x, z, pj in [(-3, 1.6, 8.5), (-0.5, -0.2, 6.0), (2.2, 9.6, 4.6)]:
        tanduk([T((x, -6.0, z)), T((x - pj * 0.55, -7.0, z - 0.4)), T((x - pj, -7.2, z + 1.2))], 1.15 * s)
    # lempeng sisik menumpuk di dahi & pipi
    for x, z, pj in [(13, 6.0, 3.4), (10, 6.6, 3.8), (7, 9.4, 4.0), (3, 10.6, 4.4), (-1.5, 10.6, 4.4), (16, 5.0, 2.8), (2, 3.2, 3.6), (-1, 4.4, 4.0), (-4, 6.6, 4.4), (-3.6, 2.6, 3.8), (6, 2.6, 3.0), (10, 2.4, 2.6)]:
        ry = np.interp(x, [p[0] for p in ATAS], [p[3] for p in ATAS])
        a = T((x + 1.2, -ry - 0.2, z)); b = T((x - pj, -ry - 0.5, z + 0.5))
        bulu(tuple(a), tuple(b - a), (b - a).length, pj * 0.62 * s, 'lempeng', 0.06)

def kepala_bawah(T, s):
    loft_kepala(BAWAH, T, -0.3, False, 'sisik')
    for x, pj in [(5, 1.4), (7.8, 1.9), (10.6, 1.5), (13.4, 2.1), (16.2, 1.6), (19, 3.0), (21.8, 2.2)]:
        ry = np.interp(x, [p[0] for p in BAWAH], [p[3] for p in BAWAH])
        for sisi in (-1, 1):
            a = T((x, sisi * ry * 0.82, -0.9)); b = T((x - 0.2, sisi * ry * 0.9, -0.9 + pj))
            kerucut(tuple(a), tuple(b), (0.38 + pj * 0.09) * s, 0.02, 'gigi', 8)
    pipa([tuple(T((x, -np.interp(x, [p[0] for p in BAWAH], [p[3] for p in BAWAH]) * 0.93, -0.7))) for x in (0, 6, 12, 18, 23)], [0.65 * s] * 4 + [0.2 * s], 'lempeng', 6)
    pipa([tuple(T((x, -1.0, -0.7))) for x in (3, 9, 15, 20)], [1.5 * s, 1.2 * s, 0.9 * s, 0.3 * s], 'rongga', 8)   # lidah
    for x, pj in [(1, 5.2), (5.6, 4.0), (10, 3.2), (15, 2.4), (20, 1.8)]:
        tanduk([T((x, -2.2, -4.0 + x * 0.09)), T((x - pj * 0.5, -2.6, -4.8 - pj * 0.5 + x * 0.09)), T((x - pj, -2.6, -4.6 - pj * 0.7 + x * 0.09))], 0.9 * s)

def badan(jalur, T, sisik_mat='sisik', duri=True, perut=True, langkah_duri=4):
    """Tabung bersisik sepanjang jalur (x, z, jari); duri di punggung, lempeng di perut."""
    h = mulus([Vector((x, 0, z, r)) for x, z, r in jalur], 9)
    rows, atas, bawah = [], [], []
    for i, q in enumerate(h):
        c = Vector((q.x, 0, q.z)); r = q.w
        a = h[min(i + 1, len(h) - 1)]; b = h[max(i - 1, 0)]
        d = Vector((a.x - b.x, 0, a.z - b.z)).normalized(); naik = Vector((-d.z, 0, d.x))
        rows.append([tuple(T(c + naik * (math.cos(t) * r) + Vector((0, math.sin(t) * r * 0.82, 0)))) for t in [j / 40 * math.tau for j in range(40)]])
        atas.append((c, d, naik, r))
    jala(rows, sisik_mat, tutup=True)
    s = (T((1, 0, 0)) - T((0, 0, 0))).length
    for i in range(2, len(atas) - 1, langkah_duri):
        c, d, naik, r = atas[i]; belakang = -d
        if duri:
            p = c + naik * r * 0.9
            tanduk([T(p), T(p + naik * r * 0.55 + belakang * r * 0.3), T(p + naik * r * 0.8 + belakang * r * 0.95)], r * 0.22 * s, 'tanduk', False)
    if perut:   # sisik perut: pita melintang rapat di sisi bawah
        for i in range(1, len(atas) - 1, 2):
            c, d, naik, r = atas[i]
            if r > 1.2:
                pipa([tuple(T(c - naik * r * 0.5 + Vector((0, -r * 0.7, 0)) + d * r * 0.12)), tuple(T(c - naik * r * 0.9 + Vector((0, -r * 0.45, 0)))), tuple(T(c - naik * r * 1.02 + Vector((0, 0, 0)) - d * r * 0.08))], [r * 0.085 * s, r * 0.16 * s, r * 0.1 * s], 'perut', 6)

# ---------------- haluan: leher & kepala (dua lembar: atas dan rahang bawah, bingkai sama) ----------------
def _geser(p):
    return Vector(p)

def _besar(p):
    return Vector(p) * 1.12

def kepala():
    for bagian in ('naga_atas', 'naga_rahang'):
        bersih(); bahan(); random.seed(4)
        if bagian == 'naga_atas':
            badan([(-17, -34, 9.6), (-31, -22, 8.6), (-30, -6, 7.0), (-18, 4.4, 6.2), (-5, 3.8, 6.0)], _geser)
            kepala_atas(_besar, 1.12)
        else:
            kepala_bawah(_besar, 1.12)
        latar(-44, 35, -38, 30, 7, bagian, 56)

# ---------------- penjaga di tiang: cakar naga menggenggam bola api ----------------
def cakar():
    bersih(); bahan(); random.seed(6)
    pusar = bpy.data.materials.new('pusar'); pusar.use_nodes = True
    nt = pusar.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tc = nt.nodes.new('ShaderNodeTexCoord')
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 0.22; n.inputs['Detail'].default_value = 6; n.inputs['Distortion'].default_value = 2.4
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.36; e[0].color = (0.001, 0.004, 0.08, 1); e[1].position = 0.7; e[1].color = (0.75, 0.95, 1.0, 1)
    a2 = rp.color_ramp.elements.new(0.52); a2.color = (0.01, 0.18, 1.0, 1)
    nt.links.new(n.outputs['Fac'], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], em.inputs['Color']); em.inputs['Strength'].default_value = 1.7
    nt.links.new(em.outputs[0], out.inputs['Surface']); M['pusar'] = pusar
    bola((0, 0, 4), 8.0, 'pusar'); bola((-3.0, -7.4, 7.6), 1.0, 'inti', (1.3, 0.4, 0.9))
    for ux, uz, y, tekuk in [(-13, 7, -4, 1), (-9, 16, -3, 1), (3, 19, 3, -1), (12.5, 8, -4, -1), (0, -3, -8, 1)]:
        jalur = [(ux * 0.28, y * 0.4, -10), (ux * 0.85, y, -6 + uz * 0.2), (ux, y, uz * 0.7), (ux * 0.72, y * 1.1, uz)]
        tanduk(jalur, 2.5, 'sisik', True)
        ujung = Vector(jalur[-1])
        tanduk([ujung, ujung + Vector((-ux * 0.22, -0.5, 1.6)), ujung + Vector((-ux * 0.42, -0.5, -0.6))], 1.35, 'tanduk', False)
    pipa([(0, 0, -19), (0, 0, -13), (0, 0, -9)], [2.6, 3.4, 4.6], 'sisik', 8)
    for z in (-17, -12.6): cincin((0, 0, z), 3.6, 0.75, 'emas')
    cahaya((0, -12, 4), BIRU, 900, 2)
    latar(-18, 18, -20, 22, 6.5, 'cakar', 48)

# ---------------- penghuni: Penunggang Naga (kaki di z=0, menghadap +x) ----------------
def penunggang():
    bersih(); bahan(); random.seed(12)
    # jubah robek berkibar
    rows = []
    for i in range(22):
        u = i / 21
        kiri = Vector((-3.0 - 23 * u ** 1.4, 4.0, 43 - 36 * u + 6 * u * u)); kanan = Vector((2.0 - 9.0 * u, 5.0, 43 - 42 * u))
        baris = []
        for j in range(26):
            v = j / 25; p = kiri.lerp(kanan, v)
            p.y += math.sin(v * math.pi * 4 + u * 3) * 1.6 * u + math.sin(v * math.pi) * 2.2
            p.x += math.sin(u * 7 + v * 5) * 1.0 * u
            if i == 21: p.z += abs(math.sin(j * 1.9)) * 5.5
            baris.append(tuple(p))
        rows.append(baris)
    jala(rows, 'kain', tebal=0.4)
    # kaki berzirah
    for x, y, kaki in [(-4.6, 2.0, -7.6), (3.8, -2.0, 8.0)]:
        pipa([(x * 0.45, y, 24), (kaki * 0.75, y * 1.2, 13), (kaki, y * 1.3, 2.4)], [2.9, 2.3, 1.5], 'zirah', 8)
        kerucut((kaki * 0.72, y * 1.2 - 1.4, 14.4), (kaki * 0.72 + 3.6, y * 1.2 - 2.6, 16.4), 1.5, 0.05, 'tanduk', 8)
        pipa([(kaki, y * 1.3, 2.6), (kaki + 1.0, y * 1.3, 1.0), (kaki + 4.6, y * 1.3, 0.8)], [1.9, 1.8, 0.7], 'zirah', 8)
    # badan: pelindung dada bersisik, rok lempeng, inti biru
    jala([[(rx * math.cos(t), rx * 0.68 * math.sin(t), z) for t in [j / 40 * math.tau for j in range(40)]] for z, rx in [(22, 5.2), (27, 4.2), (32, 5.6), (38, 7.4), (42, 6.4), (44, 3.0)]], 'sisik', tutup=True)
    for k, x in enumerate((-4.6, -1.6, 1.6, 4.6)):
        lempeng([(x - 1.7, 26), (x + 1.7, 26), (x + 1.2 + x * 0.3, 16.6), (x + x * 0.35, 14.6), (x - 1.2 + x * 0.3, 16.6)], -4.4 - (k % 2) * 0.5, 0.8, 'zirah', 0.3)
    cincin((0, 0, 26.4), 4.9, 0.8, 'emas')
    bintang((1.2, -5.6, 36.0), 3.4, 'zirah', 4, 0.4); bola((1.2, -6.3, 36.0), 1.25, 'mata')
    cahaya((1.4, -11, 36), BIRU, 80, 0.6)
    # bahu bertanduk
    for sx, y in [(-6.6, -4.2), (6.6, -4.2)]:
        bola((sx, y, 41.4), 3.7, 'zirah', (1.1, 0.9, 0.85))
        for k in range(3):
            a = math.radians(60 + k * 34) if sx > 0 else math.radians(120 - k * 34)
            tanduk([Vector((sx + math.cos(a) * 2.6, y - 1.4, 41.4 + math.sin(a) * 2.2)), Vector((sx + math.cos(a) * 5.4, y - 1.6, 42.6 + math.sin(a) * 4.0)), Vector((sx + math.cos(a) * 6.4 - 1.4, y - 1.6, 44.6 + math.sin(a) * 5.0))], 1.1)
    # lengan: kanan menggenggam tombak, kiri mengepal api
    pipa([(6.6, -5.0, 39.6), (8.8, -6.4, 31.6), (13.6, -7.4, 33.4)], [2.5, 2.0, 1.6], 'zirah', 8)
    pipa([(-6.6, -5.0, 39.6), (-11.4, -6.0, 32.4), (-13.0, -6.6, 37.6)], [2.5, 2.0, 1.5], 'zirah', 8)
    bola((14.4, -8.0, 33.6), 2.0, 'sisik'); bola((-13.2, -6.8, 39.2), 1.9, 'sisik')
    for dx in (-1.6, 0, 1.6):
        tanduk([Vector((-13.2 + dx, -7.6, 40.2)), Vector((-13.2 + dx * 1.7, -8.0, 42.4)), Vector((-13.2 + dx * 1.3, -8.0, 44.0))], 0.62, 'gigi', False)
    # helm naga: moncong runcing, mata menyala, dua tanduk panjang
    bola((0.6, -0.4, 48.4), 4.3, 'zirah', (1.0, 0.95, 1.1))
    lempeng([(1.0, 50.8), (8.4, 48.2), (9.6, 46.6), (4.6, 46.4), (2.0, 44.4), (0.0, 46.0)], -3.9, 1.3, 'zirah', 0.45)
    bola((3.6, -5.0, 49.2), 0.85, 'mata', (1.7, 0.5, 0.55))
    for k in range(3): kerucut((5.2 + k * 1.2, -4.6, 46.6), (5.0 + k * 1.2, -4.8, 45.0), 0.4, 0.02, 'gigi', 6)
    for y, g in [(-3.4, 0.0), (3.0, 2.2)]:
        tanduk([Vector((0.0 + g, y, 51.4)), Vector((-4.4 + g, y * 1.3, 56.4)), Vector((-10.6 + g, y * 1.4, 57.6)), Vector((-14.0 + g, y * 1.4, 63.0))], 1.6)
        tanduk([Vector((-2.2 + g, y * 1.2, 48.0)), Vector((-7.0 + g, y * 1.5, 49.4)), Vector((-11.0 + g, y * 1.5, 49.0))], 1.0)
    cahaya((5, -9, 49), BIRU, 45, 0.4)
    # tombak bermata taring dengan inti api
    pipa([(16.8, -8.6, 0.6), (14.4, -8.6, 33.6), (13.0, -8.6, 54.0)], [0.75, 0.8, 0.75], 'emas', 8)
    for z, x in [(12, 16.0), (44, 13.7), (52.6, 13.1)]: cincin((x, -8.6, z), 1.25, 0.42, 'zirah')
    lempeng([(13.0, 53.6), (15.6, 57.4), (14.0, 66.6), (11.6, 71.0), (11.4, 63.0), (9.8, 57.4)], -8.6, 1.0, 'zirah', 0.45)
    pipa([(13.0, -9.6, 55), (12.6, -9.6, 62), (11.8, -9.6, 68)], [0.45, 0.35, 0.05], 'biru', 8)
    for s in (-1, 1):
        tanduk([Vector((13.0, -8.6, 54)), Vector((13.0 + s * 4.6, -8.8, 55.6)), Vector((13.0 + s * 5.6, -8.8, 60.6))], 1.15, 'gigi', False)
    bola((13.0, -9.4, 54.4), 1.3, 'inti'); cahaya((13, -14, 58), BIRU, 700, 1.2)
    latar(-28, 24, -1.8, 72.6, 7, 'penunggang', 56)

# ---------------- lambung: sisik obsidian berlapis (koordinat kapal: x -72..72, z -22..48) ----------------
def sisik():
    bersih(); bahan(); random.seed(31)
    M['dasar'] = bersisik('dasar', (0.008, 0.01, 0.018), 0.4, 0.5, 0.5, 0.6, 1.4)
    M['sisikA'] = bersisik('sisikA', (0.045, 0.055, 0.085), 0.75, 0.3, 1.4, 0.25)
    M['sisikB'] = bersisik('sisikB', (0.022, 0.028, 0.047), 0.75, 0.34, 1.4, 0.25)
    M['tepi'] = mat('tepi', (0.16, 0.22, 0.36), 0.9, 0.28)
    lempeng([(-78, -28), (78, -28), (78, 54), (-78, 54)], 3.0, 0.5, 'dasar', 0)
    # sisik besar menumpuk bertepi terang (baris bawah dulu, baris atas menimpanya)
    baris = 0; z = -26.0
    while z < 36:
        x = -82 + (baris % 2) * 6.5
        while x < 84:
            y = -0.4 - baris * 0.5
            w, h = 6.4, 11.0
            bawah = [(x + w * math.cos(a), z + h * 0.15 - h * 0.62 * max(0, math.sin(a)) ** 0.8) for a in [i / 10 * math.pi for i in range(11)]]
            pts = [(x - w, z + h * 0.7), (x + w, z + h * 0.7)] + bawah
            lempeng(pts, y, 1.2, 'sisikA' if random.random() < 0.55 else 'sisikB', 0.6)
            pipa([(px, y - 0.95, pz) for px, pz in bawah[1:-1]], [0.12, 0.26, 0.34, 0.42, 0.45, 0.42, 0.34, 0.26, 0.12], 'tepi', 5)
            pipa([(x, y - 0.9, z + h * 0.45), (x, y - 1.0, z - h * 0.3)], [0.06, 0.34], 'tepi', 4)
            if random.random() < 0.09:
                pipa([(px, y - 1.3, pz - 0.7) for px, pz in bawah[2:-2]], [0.08, 0.3, 0.45, 0.5, 0.45, 0.3, 0.08], 'biru', 4)
            x += 13.0
        z += 6.4; baris += 1
    # rusuk tulang melengkung & lis atas bergerigi
    for x in (-52, -26, 0, 26, 52):
        tanduk([Vector((x + 6, -9, 30)), Vector((x + 2, -11, 16)), Vector((x - 3, -11, 0)), Vector((x - 6, -9.6, -18))], 2.6, 'tanduk', True)
        bola((x + 6, -11.4, 29.4), 3.2, 'zirah'); bola((x + 6, -14.0, 29.4), 1.5, 'mata')
        cahaya((x + 6, -20, 29), BIRU, 130, 1)
    pipa([(-80, -8, 31.6), (0, -8, 31.6), (80, -8, 31.6)], [2.0] * 3, 'zirah', 8)
    x = -74
    while x < 78:
        tanduk([Vector((x, -9, 32.6)), Vector((x - 0.8, -9.4, 36.4)), Vector((x - 4.2, -9.4, 39.0))], 1.5, 'tanduk', False); x += 7.2
    matahari((0.6, -0.3, -0.7), (0.02, 0.2, 1.0), 2.2)
    latar(-72, 72, -22, 48, 6, 'sisik', 40, rim=False)

# ---------------- kesaktian: naga hitam terbang utuh, 8 bingkai kepak ----------------
def sayap(bahu, sudut, lipat, s, y, gelap, tinggi=1.0):
    """Sayap: tulang lengan + 4 jari, selaput bergerigi di antaranya. tinggi: 1 = terangkat penuh, negatif = mengayun ke bawah."""
    def P(x, z):
        c, sn = math.cos(sudut), math.sin(sudut)
        return Vector((bahu[0] + (x * c - z * sn) * s, y, bahu[1] + (x * sn + z * c) * s * tinggi))
    siku = P(5, 21); gelang = P(14 - lipat * 4, 40)
    ujung = [P(2 - lipat * 10, 72), P(-24 - lipat * 6, 61), P(-40, 41 + lipat * 2), P(-43, 17 + lipat * 4)]
    pangkal = Vector((bahu[0] - 27, y, bahu[1] - 3))
    selaput = 'selaput' if not gelap else 'sisik'
    urut = [gelang] + ujung
    def panel(pusat, a, b, cekung, ya):
        rows = []
        for i in range(10):
            u = i / 9; baris = []
            for j in range(12):
                v = j / 11
                tepi = a.lerp(b, v)
                tepi = tepi.lerp(pusat, math.sin(v * math.pi) * cekung)
                p = pusat.lerp(tepi, u); p.y = y + ya + math.sin(v * math.pi) * u * 2.4
                baris.append(tuple(p))
            rows.append(baris)
        jala(rows, selaput, tebal=0.3)
        pipa([tuple(Vector(r)) for r in [rows[-1][j] for j in range(12)]], [0.35 * s] * 12, 'lempeng', 4)
    for a, b in zip(ujung, ujung[1:]): panel(gelang, a, b, 0.24, 0.8)
    panel(gelang, ujung[-1], pangkal, 0.2, 0.8)
    panel(Vector((bahu[0], y, bahu[1])), siku, pangkal, 0.04, 1.4)
    panel(siku, gelang, pangkal, 0.04, 1.2)
    tanduk([Vector((bahu[0], y - 0.6, bahu[1])), siku + Vector((0, -0.8, 0)), gelang + Vector((0, -0.8, 0))], 3.6 * s, 'sisik', False)
    pipa([tuple(Vector((bahu[0], y - 1, bahu[1]))), tuple(siku), tuple(gelang)], [3.4 * s, 2.6 * s, 1.9 * s], 'sisik', 8)
    for u in ujung:
        tengah = gelang.lerp(u, 0.55) + Vector((2.2 * s, -0.8, 1.6 * s))
        tanduk([gelang + Vector((0, -0.7, 0)), tengah, u + Vector((0, -0.7, 0))], 1.5 * s, 'lempeng', False)
    tanduk([gelang, gelang + Vector((5 * s, -1, 2.6 * s)), gelang + Vector((8 * s, -1, -1.4 * s))], 1.5 * s, 'gigi', False)

def terbang():
    for f in range(8):
        bersih(); bahan(); random.seed(9)
        k = math.sin((f + 0.5) / 8 * math.tau)
        tinggi = 0.15 + 0.95 * math.copysign(abs(k) ** 0.6, k)   # ayunan kepak: atas 1.1 .. bawah -0.75
        sudut = math.radians(12 - 8 * k)
        lipat = max(0.0, math.cos((f + 0.5) / 8 * math.tau)) * 0.7
        nz = -k * 2.6                                  # badan naik-turun berlawanan sayap
        tz = math.sin(f / 8 * math.tau - 1.4) * 5       # ekor mengayun
        sayap((24, 8 + nz), sudut - 0.16, lipat, 0.84, 9.0, True, tinggi * 0.96)
        badan([(-98, 6 + tz, 0.5), (-78, -8 + tz * 0.7, 2.0), (-54, -10 + tz * 0.3 + nz, 3.6), (-30, -3 + nz, 6.6), (-6, -1 + nz, 9.4), (16, 2 + nz, 10.4), (30, 8 + nz, 7.4), (38, 19 + nz, 5.0), (50, 23 + nz, 4.2), (56, 21.5 + nz, 4.0)], _geser, langkah_duri=3)
        s = 0.66
        def T(p, _nz=nz):
            return Vector((59 + p[0] * s, p[1] * s, 19.4 + _nz + p[2] * s))
        M_ = Matrix.Rotation(math.radians(19), 3, 'Y')
        def TB(p, _nz=nz):
            q = M_ @ Vector(p)
            return Vector((59 + q.x * s, q.y * s, 19.4 + _nz + q.z * s))
        kepala_atas(T, s); kepala_bawah(TB, s)
        # sirip ekor berbentuk mata tombak
        z = 6 + tz
        lempeng([(-96, z), (-101, z + 9), (-116, z + 6), (-107, z + 1), (-115, z - 8), (-101, z - 6)], 0, 1.4, 'lempeng', 0.6)
        # kaki terlipat
        for x, y, gel in [(16, -7.6, False), (-26, -6.4, False), (19, 6.0, True), (-22, 5.4, True)]:
            zk = nz + (-2 if x < 0 else 0)
            lutut = Vector((x - 8, y * 1.1, -11 + zk)); tapak = Vector((x + 1, y * 1.15, -17 + zk))
            tanduk([Vector((x, y, -2 + zk)), lutut + Vector((2, 0, -1)), lutut], 4.4, 'sisik', False)
            pipa([(x, y, -2 + zk), tuple(lutut), tuple(tapak)], [4.0, 2.6, 1.6], 'sisik', 8)
            for d in (-2.6, 0.4, 3.4):
                tanduk([tapak, tapak + Vector((d + 2, -0.6, -2.4)), tapak + Vector((d + 2.6, -0.6, -6.0))], 0.85, 'gigi', False)
        sayap((15, 5 + nz), sudut, lipat, 1.0, -10.0, False, tinggi)
        latar(-120, 82, -62, 90, 3.4, 'terbang_%02d' % f, 20)
    lembar('terbang', 8, 4, 86)

# ---------------- api biru: lidah api (aura) dan semburan napas, 16 bingkai ----------------
def _bising(x, y, g):
    h, w = g.shape
    xi = np.floor(x).astype(int); yi = np.floor(y).astype(int)
    fx = x - xi; fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    a = g[yi % h, xi % w]; b = g[yi % h, (xi + 1) % w]; c = g[(yi + 1) % h, xi % w]; d = g[(yi + 1) % h, (xi + 1) % w]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def _warna_api(panas, stop=None):
    stop = stop or [(0, (4, 6, 60, 0)), (0.12, (10, 26, 140, 80)), (0.32, (14, 74, 235, 200)), (0.56, (30, 165, 255, 245)), (0.8, (150, 230, 255, 255)), (1, (240, 252, 255, 255))]
    return Image.fromarray(np.stack([np.interp(panas, [s[0] for s in stop], [s[1][k] for s in stop]) for k in range(4)], -1).astype(np.uint8), 'RGBA')

def api():
    rng = np.random.default_rng(5)
    W, H, N, SS = 96, 160, 16, 2
    G = [rng.random((n, n)) for n in (4, 8, 16)]
    s = Image.new('RGBA', (W * 8, H * 2))
    yy, xx = np.mgrid[0:H * SS, 0:W * SS].astype(float)
    u = (xx / (W * SS) - 0.5) * 2; v = 1 - yy / (H * SS)
    for f in range(N):
        t = f / N
        nz = _bising(u * 1.6 + 2, v * 2.4 - t * 4, G[0]) * 0.55 + _bising(u * 3.4 + 5, v * 4.6 - t * 8, G[1]) * 0.3 + _bising(u * 7.5 + 1, v * 9 - t * 16, G[2]) * 0.15 - 0.5
        lidah = u + nz * 1.5 * (0.15 + v)
        lebar = 0.66 * np.clip(1 - v, 0, 1) ** 0.75 * np.clip(v * 5 + 0.35, 0, 1)
        d = 1 - np.abs(lidah) / (lebar + 1e-4)
        panas = np.clip(d * 1.15 + nz * 1.5 - v * 0.42 + 0.06, 0, 1) * np.clip(v * 9, 0, 1) * np.clip((0.99 - v) * 6, 0, 1)
        biru = [(0, (4, 6, 60, 0)), (0.14, (10, 24, 130, 60)), (0.4, (14, 66, 225, 165)), (0.68, (22, 130, 255, 220)), (0.9, (80, 200, 255, 240)), (1, (200, 240, 255, 250))]
        s.paste(_warna_api(panas, biru).resize((W, H), Image.LANCZOS), ((f % 8) * W, (f // 8) * H))
    s.save(os.path.join(OUT, 'api.webp'), quality=88, method=6); print('jadi api')

def napas():
    """Semburan: pangkal (mulut) di kiri-tengah, melebar ke kanan."""
    rng = np.random.default_rng(9)
    W, H, N, SS = 320, 160, 16, 2
    G = [rng.random((n, n)) for n in (4, 8, 16)]
    s = Image.new('RGBA', (W * 4, H * 4))
    yy, xx = np.mgrid[0:H * SS, 0:W * SS].astype(float)
    u = xx / (W * SS); v = (yy / (H * SS) - 0.5) * 2
    for f in range(N):
        t = f / N
        wv = v / (0.25 + u)
        nz = _bising(u * 4 - t * 4, wv * 1.4 + 2, G[0]) * 0.55 + _bising(u * 9 - t * 8, wv * 3 + 5, G[1]) * 0.3 + _bising(u * 20 - t * 16, wv * 6 + 1, G[2]) * 0.15 - 0.5
        lebar = 0.055 + 0.8 * u ** 0.85
        d = 1 - np.abs(v + nz * 0.9 * u) / lebar
        panas = np.clip(d * 0.95 + nz * 2.1 * (0.25 + u) - u * 0.5 + 0.22, 0, 1) * np.clip((1 - u) * 3.2 + nz * 1.6, 0, 1) * np.clip((0.99 - np.abs(v)) * 7, 0, 1) * np.clip((0.99 - u) * 14, 0, 1)
        s.paste(_warna_api(panas).resize((W, H), Image.LANCZOS), ((f % 4) * W, (f // 4) * H))
    s.save(os.path.join(OUT, 'napas.webp'), quality=86, method=6); print('jadi napas')

SEMUA = {'api': api, 'napas': napas, 'kepala': kepala, 'cakar': cakar, 'penunggang': penunggang, 'sisik': sisik, 'terbang': terbang}
os.makedirs(OUT, exist_ok=True)
for n in (sys.argv[1:] or SEMUA):
    SEMUA[n]()
