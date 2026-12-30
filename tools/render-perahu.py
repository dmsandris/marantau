# Perahu satu orang (Bentuk Kapal kecil): "gerhana" (gondola lak hitam berlayar gerhana) dan "sandeq" (perahu bercadik Mandar),
# "gagak" (perahu gagak pembawa maut) dan "jet" (perahu jet lapis baja berhidrofoil).
# Desain orisinal Marantau dari jenis perahu nyata. Butuh: pip install bpy numpy pillow.
# Pakai: python3 tools/render-perahu.py [gerhana sandeq gagak jet]  -> web/gambar/perahu/*.webp   (UJI=1: bingkai pertama ke /tmp/md)
import os, sys, math, random
import numpy as np

_DIR = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_DIR, 'render-lucu.py')).read().split('# ---------------- Kapibara')[0])
OUT = '/tmp/md/prh' if UJI else os.path.join(_DIR, '..', 'web', 'gambar', 'perahu')
os.makedirs(OUT, exist_ok=True); _lembar_asli.__globals__['OUT'] = OUT
N = 16; TAU = math.tau

def bahan_cat(nama, kasar=0.7, sinar=0.14, tenun=True):   # warna dari titik, serat kain halus
    m = mat(nama, (0.5, 0.5, 0.5), 0.0, kasar, noda=False); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'w'; nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(a.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = sinar
    if tenun:
        tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 0.5; n.inputs['Detail'].default_value = 6
        nt.links.new(tc.outputs['Object'], n.inputs['Vector']); bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.8
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    M[nama] = m
def awal(tepi, tanah):
    global P
    mulai(3); P = dict(tepi=tepi, tanah=tanah); bahan_cat('kain', 0.75, 0.16); bahan_cat('cat', 0.28, 0.06, False)
    def W(n, w, kasar=0.5, sinar=0.1, logam=0.0): M[n] = mat(n, w, logam, kasar, pancar=w, kuat=sinar, noda=False)
    W('kulitO', (0.60, 0.29, 0.14), 0.6, 0.26); W('rambut', (0.012, 0.009, 0.012), 0.4, 0.0); W('emasT', (0.95, 0.56, 0.13), 0.22, 0.10, 1.0); W('lak', (0.012, 0.010, 0.016), 0.16, 0.0)
    W('kayuT', (0.30, 0.145, 0.06), 0.55, 0.05); W('bambuT', (0.78, 0.55, 0.22), 0.45, 0.06); W('tali', (0.62, 0.48, 0.30), 0.8, 0.08); W('jubah', (0.030, 0.050, 0.085), 0.75, 0.22); W('selendang', (0.05, 0.42, 0.46), 0.7, 0.16)
    W('caping', (0.74, 0.54, 0.26), 0.8, 0.10); W('koral', (0.95, 0.20, 0.12), 0.5, 0.12); W('toska', (0.03, 0.50, 0.56), 0.35, 0.10); W('putihT', (0.92, 0.90, 0.84), 0.4, 0.08); W('sarung', (0.07, 0.10, 0.30), 0.75, 0.14)
    M['lampuT'] = mat('lampuT', (1, 0.7, 0.3), 0, 0.5, pancar=(1.0, 0.62, 0.20), kuat=2.6)
def miringkan(yaw, tunduk, pusat=(0, 0, 0)):   # kamera sedikit dari atas dan depan: isi perahu terlihat
    R = Matrix.Rotation(tunduk, 4, 'X') @ Matrix.Rotation(yaw, 4, 'Z'); bpy.context.view_layer.update()
    for o in bpy.context.scene.collection.objects:
        if o.type in ('MESH', 'CURVE', 'META', 'SURFACE'): o.matrix_world = R @ o.matrix_world
def tali(a, b, r=0.22, kendur=0.0, m='tali'): pipa([tuple(Vector(a).lerp(Vector(b), i / 6) - Vector((0, 0, kendur * 4 * (i / 6) * (1 - i / 6)))) for i in range(7)], [r] * 7, m, 6)

def lambung(X, atas, bawah, lebar, m, tajam=1.0, n=56, k=18, warna=None):
    """Kulit perahu: X(u), garis atas(u), garis bawah(u), setengah lebar(u). Kembalikan titik S(u, v): v -1 bibir dekat, 0 lunas, 1 bibir jauh."""
    def S(u, v, luar=0.0):
        a = v * math.pi / 2; w = lebar(u); h = atas(u) - bawah(u); s = math.copysign(abs(math.sin(a)) ** tajam, a); c = 1 - math.cos(a)
        return (X(u), s * (w + luar), bawah(u) + h * c - luar * (1 - c))
    us = [-1 + 2 * i / n for i in range(n + 1)]
    o = jala([[S(u, -1 + 2 * j / k) for j in range(k + 1)] for u in us], m, tebal=0.7)
    if warna: beri_warna(o, warna)
    return S, us
def bibir(S, us, m, r=0.75, v=1.0):
    for s in (-1, 1): pipa([S(u, s * v, 0.35) for u in us], [r * (0.55 + 0.45 * (1 - abs(u) ** 6)) for u in us], m, 8)

def orang(P0, hadap, condong, kaki, tanganA, tanganB, baju, bawahan, topi, f, tinggi=1.0, jubah=False):
    """Tokoh kecil. kaki, tangan = titik tujuan dunia; condong = geser bahu dari pinggul (x, y)."""
    ph = f / N * TAU; R = Matrix.Rotation(hadap, 3, 'Z'); H = Vector(P0); B = H + Vector((condong[0], condong[1], 8.6 * tinggi)); K = B + Vector((condong[0] * 0.22, condong[1] * 0.22, 5.4 * tinggi))
    def D(x, y, z): return Vector(R @ Vector((x, y, z)))
    for i, q in enumerate(kaki):
        q = Vector(q); s = -1 if i == 0 else 1; a = H + D(0, s * 1.5, 0); t_ = (a + q) / 2 + D(1.5, s * 0.5, 0); pipa([tuple(a), tuple(t_), tuple(q + Vector((0, 0, 1.0)))], [2.0, 1.55, 1.05], bawahan, 10); bola(tuple(q + D(0.8, 0, 0.7)), 1.25, 'kulitO', (1.5, 0.9, 0.7))
    pipa([tuple(H - Vector((0, 0, 1.0))), tuple(H.lerp(B, 0.5)), tuple(B)], [2.7, 2.6, 3.0], baju, 14); bola(tuple(B), 3.0, baju, (0.95, 1.12, 0.72))
    for s, q in ((-1, tanganA), (1, tanganB)):
        q = Vector(q); a = B + D(0.2, s * 2.9, -0.2); t_ = (a + q) / 2 + D(-0.6, s * 0.9, -1.4); pipa([tuple(a), tuple(t_)], [1.45, 1.15], baju, 10); pipa([tuple(t_), tuple(q)], [1.05, 0.8], 'kulitO', 10); bola(tuple(q), 1.05, 'kulitO')
    pipa([tuple(B + Vector((0, 0, 1))), tuple(K)], [1.1, 1.0], 'kulitO', 8); bola(tuple(K), 3.1, 'kulitO', (0.96, 0.92, 1.06)); bola(tuple(K + D(-0.7, 0, 0.75)), 3.2, 'rambut', (0.98, 0.98, 0.95))
    for s in (-1, 1): bola(tuple(K + D(2.75, s * 1.15, 0.0)), 0.42, 'hitam', (0.6, 0.8, 1.3))
    bola(tuple(K + D(3.0, 0, -0.7)), 0.5, 'kulitO')
    if topi == 'caping':
        c = K + Vector((0, 0, 1.5)); rows = [[tuple(c + D(r * math.cos(a), r * math.sin(a), 4.2 - 4.9 * (r / 7.0) ** 0.86)) for a in [k / 28 * TAU for k in range(28)]] for r in (0.05, 1.4, 2.8, 4.2, 5.6, 7.0)]; jala(rows, 'caping', tutup=True, tebal=0.3)
        for r in (2.6, 4.6, 6.8): pipa([tuple(c + D(r * math.cos(a), r * math.sin(a), 4.45 - 4.9 * (r / 7.0) ** 0.86)) for a in [k / 24 * TAU for k in range(25)]], [0.16] * 25, 'kayuT', 5)
    else:
        pipa([tuple(K + D(3.15 * math.cos(a), 3.15 * math.sin(a), 1.35)) for a in [k / 20 * TAU for k in range(21)]], [0.62] * 21, topi, 6)
        for d in (0, 1): pipa([tuple(K + D(-3.0 - 2.2 * i, 0.5 + d * 0.8, 1.2 - i * (0.5 + 0.5 * d) + 0.9 * math.sin(ph * 2 - i * 1.1 + d))) for i in range(5)], [0.6, 0.62, 0.55, 0.42, 0.15], topi, 6)
    if jubah:
        rows = []
        for i in range(11):
            v = i / 10; w = 3.2 + 2.6 * v; rows.append([tuple(B + D(-1.4 - 1.6 * v + (-1.2 - v * 1.1) * math.cos(a) - 4.2 * v * v - 0.8 * v * math.sin(ph + v * 3 + a), w * math.sin(a), 0.9 - 12.4 * v * tinggi + 1.2 * v * v * math.sin(ph + a * 2))) for a in [-1.55 + 3.1 * k / 12 for k in range(13)]])
        jala(rows, 'jubah', tebal=0.4)
        pipa([tuple(B + D(3.1 * math.cos(a), 3.4 * math.sin(a), 1.4)) for a in [k / 16 * TAU for k in range(17)]], [1.05] * 17, 'selendang', 8)
        for d in (0, 1):
            rows = []
            for i in range(14): u = i / 13; zz = 1.2 - 3.0 * u + (1.4 + d) * math.sin(ph - u * 5.5 + d * 0.9) * u; rows.append([tuple(B + D(-2.6 - 15 * u, 1.4 - 2.6 * d + 1.4 * math.sin(ph - u * 4), zz + s * (1.1 - 0.35 * u))) for s in (-1, 0, 1)])
            jala(rows, 'selendang', tebal=0.35)
    return B, K

# ---------------- Gondola Gerhana ----------------
GX, GZ, GR = 5.0, 57.0, 26.0
def gerhana():
    for f in daftar(list(range(N))):
        awal([(1.0, 0.66, 0.30), (0.42, 0.34, 0.70), (0.55, 0.30, 0.12)], (0.10, 0.06, 0.07)); ph = f / N * TAU
        X = lambda u: 50 * u * (1 - 0.05 * u ** 6); at = lambda u: 6.5 + 27 * abs(u) ** 3.6 + (4 if u > 0 else 0) * abs(u) ** 5; bw = lambda u: -2.0 + (at(1 if u > 0 else -1) + 0.6) * abs(u) ** 2.5; lb = lambda u: 0.5 + 8.6 * (1 - abs(u) ** 2.6)
        S, us = lambung(X, at, bw, lb, 'lak', 0.86); bibir(S, us, 'emasT', 0.8)
        pipa([S(u, -0.62, 0.3) for u in us[3:-3]], [0.34] * (len(us) - 6), 'emasT', 6)
        # sulur mega mendung emas di sisi dekat
        for c, sk, arah in ((-0.62, 0.7, 1), (-0.34, 0.95, 1), (-0.02, 1.1, 1), (0.30, 0.95, -1), (0.60, 0.7, -1)):
            pts = []
            for i in range(26): q = i / 25; a = q * 3.6 * math.pi; r = (1 - q) ** 0.8 * sk; pts.append(S(c + arah * 0.052 * r * math.cos(a), -0.54 + 0.24 * r * math.sin(a), 0.45))
            pipa(pts, [0.42 * (1 - 0.5 * i / 25) for i in range(26)], 'emasT', 6)
            pipa([S(c + arah * (0.052 * sk + 0.028 * k), -0.56 - 0.07 * math.sin(k * 1.1), 0.45) for k in range(6)], [0.40, 0.36, 0.32, 0.26, 0.2, 0.08], 'emasT', 6)
        # ujung haluan dan buritan: ikal emas
        for s in (-1, 1):
            x0, z0 = X(s), at(s); pts = []
            for i in range(24): q = i / 23; a = -0.35 + q * 5.2; r = 5.6 * (1 - 0.74 * q); pts.append((x0 - s * (5.2 - r * math.cos(a) * 1.0), 0, z0 + 1.6 + r * math.sin(a)))
            pipa(pts, [1.5 * (1 - 0.55 * i / 23) for i in range(24)], 'emasT', 10); bola(pts[-1], 1.25, 'emasT')
        for k in range(5): u = 0.80 + 0.035 * k; kerucut((X(u) + 0.6, 0, bw(u)), (X(u) + 4.6 - 0.3 * k, 0, bw(u) - 1.8), 0.8, 0.12, 'emasT', 8)   # sisir haluan
        # geladak, tikar, peti, gulungan
        for u0, u1, m, dz in ((-0.86, -0.36, 'kayuT', 1.4), (-0.36, 0.60, 'kayug', 3.6), (0.60, 0.74, 'kayug', 3.6)): jala([[(X(u), s * (lb(u) - 1.6), at(u) - dz) for s in (-1, 0, 1)] for u in [u0 + (u1 - u0) * i / 8 for i in range(9)]], m, tebal=0.6)
        for i in range(7): u = -0.40 + i * 0.165; pipa([(X(u), -lb(u) + 0.8, at(u) - 1.0), (X(u), lb(u) - 0.8, at(u) - 1.0)], [0.5, 0.5], 'kayuT', 6)
        kotak = lambda x, y, z, a, b, c, m: jala([[(x + sx * a, y + sy * b, z + h) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for h in (0, 0, c, c)], m, tutup=True, halus=False)
        kotak(20, 1, 4.0, 4.2, 2.8, 4.4, 'kayuT'); kotak(20, 1, 8.4, 4.5, 3.1, 1.7, 'kayug')
        for x in (17.4, 22.6): pipa([(x, -2.0, 4.2), (x, -2.3, 10.0), (x, 4.2, 10.2)], [0.42] * 3, 'emasT', 6)
        bola((20, -2.3, 8.2), 0.8, 'emasT')
        for k, y in enumerate((-2.2, 0.6, 3.0)): pipa([(-12, y, 6.6 + (k == 1) * 0.6), (-4, y, 6.6 + (k == 1) * 0.6)], [1.3, 1.3], 'kertas' if k != 1 else 'krem', 10); pipa([(-8.6, y, 6.6 + (k == 1) * 0.6), (-7.6, y, 6.6 + (k == 1) * 0.6)], [1.45, 1.45], 'selendang', 10)
        # tiang dan layar gerhana
        pipa([(GX - 2, 2.6, 3), (GX - 1, 2.6, 50), (GX, 2.6, 91)], [1.5, 1.25, 0.7], 'kayuT', 12); bola((GX, 2.6, 92), 1.5, 'emasT'); kerucut((GX, 2.6, 92.6), (GX, 2.6, 97.5), 0.9, 0.05, 'emasT', 10)
        nr, na = 110, 620; rows = []
        for i in range(nr + 1):
            r = max(0.004, i / nr); y = lambda a: -6.0 * (1 - r * r) + 0.95 * (1 - r ** 3) * math.sin(ph + r * 5 - math.sin(a) * 1.8) * r
            rows.append([(GX + GR * r * math.cos(a), y(a), GZ + GR * r * math.sin(a)) for a in [k / na * TAU for k in range(na)]])
        def w(c):
            dx, dz = (c.x - GX) / GR, (c.z - GZ) / GR; r = math.hypot(dx, dz); a = math.atan2(dz, dx); lipat = 0.86 + 0.14 * math.cos(a * 12)
            gelap = tuple(q * lipat for q in (0.020, 0.016, 0.034))
            if r < 0.60: return gelap
            if r < 0.635: return (1.0, 0.80, 0.42)
            ray = 0.5 + 0.5 * math.cos(a * 16 + 1.1 * math.sin((r - 0.63) * 15)); besar = 0.5 + 0.5 * math.cos(a * 8); pj = 0.655 + 0.12 * ray ** 1.5 + 0.17 * besar ** 3 * ray
            if r < pj: return campur((1.0, 0.50, 0.08), (0.62, 0.10, 0.02), (r - 0.635) / 0.26)
            return campur((0.085, 0.020, 0.030), gelap, (r - 0.66) / 0.3)
        beri_warna(jala(rows, 'kain', tutup=True, tebal=0.25), w)
        pipa([(GX + GR * math.cos(a), 0, GZ + GR * math.sin(a)) for a in [k / 64 * TAU for k in range(65)]], [0.95] * 65, 'emasT', 10)
        for k in range(24):
            a = k / 24 * TAU + 0.13; pj = 6.4 if k % 4 == 0 else 3.6 if k % 2 == 0 else 2.2; d = Vector((math.cos(a), 0, math.sin(a))); c = Vector((GX, 0, GZ)); kerucut(tuple(c + d * (GR + 0.4)), tuple(c + d * (GR + pj)), 0.95 if k % 4 == 0 else 0.7, 0.04, 'emasT', 8)
        for a in (0.5, math.pi - 0.5, -0.5, math.pi + 0.5): pipa([(GX + GR * math.cos(a) * q, 0.8 - 6.0 * (1 - q * q), GZ + GR * math.sin(a) * q) for q in (1, 0.8, 0.55, 0.3, 0.05)], [0.35] * 5, 'kayuT', 6)
        tali((GX, 2.6, 90), S(0.86, 0.9), kendur=2.0); tali((GX, 2.6, 90), S(-0.90, 0.9), kendur=2.0); tali((GX + GR * 0.72, 0, GZ - GR * 0.7), S(0.5, -1), kendur=0.6); tali((GX - GR * 0.72, 0, GZ - GR * 0.7), S(-0.42, -1), kendur=0.6)
        # lentera di haluan
        ay = 0.10 * math.sin(ph); lx, lz = X(1) - 9.6, at(1) + 0.6; tali((lx + 1.5, 0, lz + 2.0), (lx + ay * 6, 0, lz - 4), 0.25); L = lambda z: (lx + ay * (6 - z * 0.6), 0, lz - 4 + z)
        kerucut(L(0), L(-1.6), 0.5, 2.6, 'emasT', 12); pipa([L(-1.6), L(-3.4), L(-5.2), L(-6.6)], [2.0, 2.7, 2.7, 1.9], 'lampuT', 14); kerucut(L(-6.6), L(-7.4), 2.2, 1.2, 'emasT', 12); [pipa([L(-7.4), L(-9.0 - k)], [0.3, 0.2], 'koral', 5) for k in (0, 1.4)]
        # pendayung di buritan
        u = -0.60; dek = at(u) - 1.1; px = X(u); g = math.sin(ph); h = math.cos(ph); tgA = Vector((px + 6.2 + 2.6 * g, -5.2, dek + 17.2 + 1.2 * h)); poros = Vector(S(-0.44, -1)) + Vector((0, -0.6, 1.4)); arah = (poros - tgA).normalized(); ujung = tgA + arah * 38
        pangkal = tgA - arah * 6; pipa([tuple(pangkal), tuple(tgA), tuple(ujung - arah * 8)], [0.62, 0.62, 0.7], 'bambuT', 8); jala([[tuple(ujung - arah * (9 - 9 * q) + Vector((s * lw, 0, 0))) for s in (-1, 0, 1)] for q, lw in ((0, 0.6), (0.25, 1.7), (0.6, 2.2), (0.9, 1.8), (1.0, 0.7))], 'kayuT', tebal=0.6)
        orang((px + 0.4 + 0.8 * g, -0.5, dek + 9.4), -0.42, (1.6 + 1.5 * g, -0.6), [(px + 2.4, -2.6, dek), (px - 2.6, 1.6, dek)], tuple(tgA), tuple(tgA - arah * 4.6), 'jubah', 'jubah', 'caping', f, 0.98, True)
        miringkan(-0.20, 0.20); simpan('gerhana', f, -60, 60, -12, 100, 4.6)
    rangkai('gerhana', N, 4)

# ---------------- Sandeq Kilat ----------------
def sandeq():
    for f in daftar(list(range(N))):
        awal([(0.55, 0.95, 1.0), (1.0, 0.62, 0.42), (0.16, 0.36, 0.46)], (0.05, 0.16, 0.22)); ph = f / N * TAU
        X = lambda u: 3 + 52 * u; at = lambda u: 7.4 + (9.5 * u ** 3 if u > 0 else 5.0 * abs(u) ** 3); bw = lambda u: -1.8 + (at(1) + 0.8 if u > 0 else at(-1) + 0.8) * abs(u) ** (5 if u > 0 else 6); lb = lambda u: 0.35 + 4.9 * (1 - abs(u) ** 2.2)
        def w(c):
            u = (c.x - 3) / 52; v = (c.z - bw(u)) / max(0.6, at(u) - bw(u))
            if v < 0.24: return (0.02, 0.20, 0.30)
            if v < 0.36: return (0.95, 0.22, 0.12)
            if 0.60 < v < 0.84: return (0.02, 0.46, 0.54) if abs(((c.x * 0.16) % 1) - 0.5) * 2 < (v - 0.60) / 0.24 else (0.95, 0.93, 0.86)
            return (0.95, 0.93, 0.86)
        S, us = lambung(X, at, bw, lb, 'cat', 1.0, 120, 40, w); bibir(S, us, 'koral', 0.62)
        jala([[(X(u), s * (lb(u) - 0.5), at(u) - 1.0) for s in (-1, 0, 1)] for u in [-0.88 + 1.76 * i / 20 for i in range(21)]], 'bambuT', tebal=0.5)
        for i in range(12): u = -0.7 + i * 0.125; pipa([(X(u), -lb(u) + 0.4, at(u) - 0.5), (X(u), lb(u) - 0.4, at(u) - 0.5)], [0.34, 0.34], 'kayuT', 6)
        pipa([(X(0.96), 0, at(0.96) - 1), (X(1) + 5, 0, at(1) + 1.8), (X(1) + 9, 0, at(1) + 5.4)], [1.2, 0.9, 0.35], 'koral', 8); pipa([(X(-0.96), 0, at(-0.96) - 1), (X(-1) - 4, 0, at(-1) + 3.0), (X(-1) - 5, 0, at(-1) + 7.4)], [1.2, 0.9, 0.35], 'koral', 8)
        # cadik kiri dan kanan
        for s in (-1, 1):
            Y = s * 27; pipa([(x, Y, 1.2 + 3.4 * max(0, (abs(x - 2) - 26) / 14) ** 2) for x in [-38 + 82 * i / 20 for i in range(21)]], [0.7 + 1.1 * math.sin(math.pi * min(1, max(0, (i + 1.4) / 22.8))) ** 0.5 for i in range(21)], 'bambuT', 10)
            for i in range(8): x = -30 + i * 9.2; pipa([(x - 0.35, Y, 1.25), (x + 0.35, Y, 1.25)], [1.98, 1.98], 'kayuT', 10)
            for x in (-15, 21):
                pipa([(x, 0, 9.6), (x, s * 8, 10.6), (x, s * 16, 9.0), (x, s * 23, 5.4), (x, s * 26.6, 1.8)], [1.05, 1.0, 0.95, 0.85, 0.8], 'kayuT', 10)
                for q in ((x, s * 5.2, 10.4), (x, s * 26.2, 2.4)): bola(q, 1.5, 'koral', (0.8, 1.0, 0.9))
        # tiang, layar segitiga, layar depan
        T_ = Vector((9, 0, 95)); A_ = Vector((10, 0, 14.5)); C_ = Vector((-47, 0, 21)); pipa([(10, 0.8, 6), (9.8, 0.8, 50), (9, 0.8, 97)], [1.35, 1.15, 0.6], 'bambuT', 12)
        for z in range(20, 92, 12): pipa([(9.9 - (z - 14) * 0.01, 0.8, z), (9.9 - (z - 14) * 0.01, 0.8, z + 0.9)], [1.42 - z * 0.006] * 2, 'kayuT', 10)
        pipa([tuple(A_ + Vector((2, 0, -1))), tuple((A_ + C_) / 2 + Vector((0, 0, -1.4))), tuple(C_ + Vector((-3, 0, 0)))], [0.95, 0.95, 0.7], 'bambuT', 10)
        nv, nu = 150, 110; rows = []
        def titik(q, p):   # q: 0 bawah - 1 puncak, p: 0 tiang - 1 tepi belakang
            a = A_.lerp(T_, q); b = C_.lerp(T_, q); d = (a - b).length; perut = math.sin(math.pi * min(1, p * 0.92 + 0.04)) * (0.35 + 0.65 * math.sin(math.pi * min(1, q + 0.12)))
            c = a.lerp(b, p); return (c.x + 5.0 * math.sin(math.pi * q) * p * -1, -7.5 * perut * min(1, d / 26) + 1.1 * p ** 2 * (1 - q * 0.6) * math.sin(ph - p * 5 + q * 7), c.z + 0.8 * p * p * math.sin(ph - q * 6) * (1 - q))
        rows = [[titik(i / nv, j / nu) for j in range(nu + 1)] for i in range(nv + 1)]; o = jala(rows, 'kain', tebal=0.25)
        KREM = (0.96, 0.92, 0.80); BIRU = (0.015, 0.13, 0.30); TOS = (0.02, 0.50, 0.56); KOR = (0.96, 0.20, 0.10); KUN = (1.0, 0.66, 0.16); at_ = o.data.color_attributes.new('w', 'FLOAT_COLOR', 'POINT'); ki = nu + 1
        def corak(q, p):
            gar = abs(((p * 5.0) % 1) - 0.5) > 0.485; kil = q - (0.50 + 0.20 * (p - 0.5) + 0.050 * (abs((((p * 4.2) % 1) - 0.5) * 2) * 2 - 1) * 1.6)
            if p > 0.955 or p < 0.02: return KOR
            if q < 0.018: return KOR
            if q < 0.135:   # tenun belah ketupat Mandar di kaki layar
                m = (q - 0.018) / 0.117; a = abs(((p * 13) % 1) - 0.5) * 2; b = abs(m - 0.5) * 2; return BIRU if a + b > 1.0 else KUN if a + b < 0.38 else KREM if a + b < 0.62 else TOS
            if q < 0.150: return KOR
            if abs(kil) < 0.024: return KUN
            if abs(kil) < 0.050: return KOR
            w_ = KREM if kil < 0 else campur(TOS, BIRU, (q - 0.50) / 0.42); return tuple(x * 0.86 for x in w_) if gar else w_
        for i in range(nv + 1):
            for j in range(ki): at_.data[i * ki + j].color = (*corak(i / nv, j / nu), 1)
        A2, T2, C2 = Vector((X(1) + 4, 0, at(1) + 3)), Vector((9.6, 0, 82)), Vector((15, 0, 16)); rows = []
        for i in range(41): q = i / 40; a = A2.lerp(T2, q); b = C2.lerp(T2, q); rows.append([(a.lerp(b, j / 24).x, -4.4 * math.sin(math.pi * j / 24) * math.sin(math.pi * min(1, q + 0.15)) + 0.7 * j / 24 * math.sin(ph - j / 5 + q * 5) * (1 - q), a.lerp(b, j / 24).z) for j in range(25)])
        o = jala(rows, 'kain', tebal=0.25); at2 = o.data.color_attributes.new('w', 'FLOAT_COLOR', 'POINT')
        for i in range(41):
            for j in range(25): q = i / 40; at2.data[i * 25 + j].color = (*(KOR if j < 2 or j > 22 or q < 0.03 else TOS if 0.22 < q < 0.30 else KUN if 0.32 < q < 0.345 else KREM), 1)
        tali((9, 0.8, 96), (X(1) + 7, 0, at(1) + 4), 0.24); tali((9, 0.8, 96), (-15, 22, 8), 0.2); tali((9, 0.8, 96), (-15, -22, 6), 0.2); tali((9, 0.8, 96), (21, -22, 6), 0.2)
        # panji kecil di puncak
        jala([[(9 - 11 * i / 8, 0.8 + 0.6 * math.sin(ph - i * 0.9), 99.4 - 0.12 * i + s * (1.7 - 0.19 * i) + 0.6 * i / 8 * math.sin(ph - i * 0.9)) for s in (-1, 1)] for i in range(9)], 'koral', tebal=0.2); pipa([(9, 0.8, 96), (9, 0.8, 102)], [0.4, 0.3], 'kayuT', 6)
        # pelaut berdiri di cadik dekat, bersandar menahan angin
        g = 0.5 + 0.5 * math.sin(ph); fx, fy = -17, -15.5; tg = (fx + 10.2, -13.5 - 0.6 * g, 24.6 + 0.4 * g); tali((9.6, 0.4, 70), tg, 0.34, 0.4); tali(tg, (fx + 4.0, -15.6, 14.0), 0.34, -0.4)
        orang((fx - 2.6 - 1.4 * g, fy - 1.8, 18.8 - 0.5 * g), -0.36, (-3.4 - 2.0 * g, -1.2), [(fx + 3.6, fy - 1.0, 9.9), (fx - 1.0, fy + 1.4, 10.0)], tg, (fx + 5.6, -16.4, 21.0), 'putihT', 'sarung', 'koral', f, 1.0)
        miringkan(-0.20, 0.22); simpan('sandeq', f, -62, 74, -12, 108, 4.6)
    rangkai('sandeq', N, 4)

# ---------------- Gagak Maut ----------------
def helai_bulu(p, arah, pj, lb, m='gagak', y=0.0, lengkung=0.14):
    """Bulu gagak pipih di bidang gambar, ujung meruncing, tulang bulu di tengah."""
    p = Vector((p[0], y, p[2] if len(p) > 2 else p[1])); d = Vector((arah[0], 0, arah[1])).normalized(); s = Vector((-d.z, 0, d.x)); rows = []; tgh = []
    for i in range(15):
        q = i / 14; w = lb * (0.42 + 0.58 * min(1, q * 3.2)) * (1 - max(0, (q - 0.62) / 0.38) ** 1.8); c = p + d * pj * q - s * lengkung * pj * q * q; tgh.append(tuple(c + Vector((0, -0.55, 0))))
        rows.append([tuple(c + s * w * k + Vector((0, 0.9 * abs(k) - 0.4, 0))) for k in (-1, -0.5, 0, 0.5, 1)])
    jala(rows, m, tebal=0.3); pipa(tgh, [0.30 * (1 - 0.8 * i / 14) for i in range(15)], 'gagak2', 5)
def putaran(prof, y, z, m, n=40, halus=True):   # benda bubut sepanjang sumbu x: (x, r)
    return jala([[(x, y + r * math.cos(k / n * TAU), z + r * math.sin(k / n * TAU)) for k in range(n)] for x, r in prof], m, tutup=True, halus=halus)

def gagak():
    for f in daftar(list(range(N))):
        awal([(0.66, 0.70, 1.0), (0.52, 0.36, 0.95), (0.16, 0.14, 0.34)], (0.03, 0.03, 0.07)); ph = f / N * TAU
        def W(n, w, kasar=0.5, sinar=0.0, logam=0.0): M[n] = mat(n, w, logam, kasar, pancar=w, kuat=sinar, noda=False)
        W('gagak', (0.013, 0.013, 0.024), 0.34); W('gagak2', (0.045, 0.045, 0.075), 0.3); W('gagak3', (0.024, 0.020, 0.044), 0.4); W('hampa', (0.0, 0.0, 0.0), 1.0); W('jubahM', (0.010, 0.009, 0.015), 0.85); W('jubahM2', (0.022, 0.018, 0.034), 0.8)
        W('baja', (0.62, 0.66, 0.76), 0.16, 0.06, 1.0); W('besiM', (0.07, 0.07, 0.10), 0.3, 0.0, 0.9); W('tulangM', (0.155, 0.145, 0.175), 0.42, 0.03); W('tulangM2', (0.06, 0.055, 0.075), 0.5)
        M['mataM'] = mat('mataM', (0, 0, 0), 0, 0.5, pancar=(0.80, 0.72, 1.0), kuat=5.0); M['runa'] = mat('runa', (0, 0, 0), 0, 0.5, pancar=(0.42, 0.22, 1.0), kuat=1.5)
        # sayap jauh lalu sayap dekat: layarnya
        for sisi in (1, -1):
            Y = 6.5 * sisi; gs = 7 if sisi > 0 else 0; buka = 0.030 * math.sin(ph + (0.7 if sisi > 0 else 0)); bh, sk, pg, uj = Vector((-14 + gs, Y, 14)), Vector((-3 + gs, Y * 1.3, 42)), Vector((-11 + gs, Y * 1.4, 68)), Vector((-28 + gs * 1.4, Y * 1.3, 85))
            for i in range(11):   # bulu primer dari pergelangan ke ujung
                q = i / 10; a = math.radians(208 - 78 * q) + buka * (1.4 - q); p = pg.lerp(uj, q); helai_bulu(tuple(p), (math.cos(a), math.sin(a)), 45 - 17 * q, 3.7 - 0.7 * q, 'gagak3' if sisi > 0 else 'gagak', Y * 1.4 + sisi * (1.2 - i * 0.16), 0.10)
            for i in range(11):   # bulu sekunder dari siku ke pergelangan
                q = i / 10; a = math.radians(197 + 13 * q) + buka * (1 + 0.5 * math.sin(i)); p = sk.lerp(pg, q); helai_bulu(tuple(p), (math.cos(a), math.sin(a)), 40 + 4 * math.sin(i * 2.1), 3.4, 'gagak3' if sisi > 0 else 'gagak', Y * 1.35 + sisi * (1.8 - i * 0.12), 0.10)
            for i in range(9):   # bulu tersier dari bahu ke siku
                q = i / 8; a = math.radians(178 + 17 * q) + buka; p = bh.lerp(sk, q); helai_bulu(tuple(p), (math.cos(a), math.sin(a)), 27 + 11 * q, 3.2, 'gagak3' if sisi > 0 else 'gagak', Y * 1.2 + sisi * (2.0 - i * 0.1), 0.06)
            for bar, (A, B_) in enumerate(((bh, sk), (sk, pg), (pg, uj))):   # bulu penutup kecil
                for i in range(9): q = (i + 0.4) / 9; a = math.radians((180, 200, 190)[bar] + (12, 8, -30)[bar] * q); p = A.lerp(B_, q); helai_bulu(tuple(p + Vector((0.8, 0, 0))), (math.cos(a), math.sin(a)), 13 - bar * 1.5, 2.3, 'gagak2' if (i + bar) % 3 == 0 else 'gagak', Y * 1.35 + sisi * 3.0, 0.05)
            pipa([tuple(v + Vector((0, sisi * 2.4, 0))) for v in (bh, bh.lerp(sk, 0.5) + Vector((1.6, 0, 0)), sk, sk.lerp(pg, 0.5) + Vector((0.8, 0, 0)), pg, pg.lerp(uj, 0.6), uj)], [2.3, 2.1, 2.2, 1.7, 1.8, 1.2, 0.3], 'besiM', 12)
            for v in (sk, pg): bola(tuple(v + Vector((0, sisi * 2.6, 0))), 2.5, 'besiM'); kerucut(tuple(v + Vector((1, sisi * 2.6, 0.5))), tuple(v + Vector((8, sisi * 2.6, 5.5))), 1.5, 0.05, 'baja', 10)   # cakar sayap
        # lambung belati hitam
        X = lambda u: -4 + 46 * u; at = lambda u: 8.0 + 9 * abs(u) ** 3; bw = lambda u: -2.0 + (at(1) + 1.0) * abs(u) ** 4.5; lb = lambda u: 0.5 + 7.6 * (1 - abs(u) ** 2.4)
        S, us = lambung(X, at, bw, lb, 'gagak', 0.9); bibir(S, us, 'besiM', 0.85)
        jala([[(X(u), s * (lb(u) - 0.9), at(u) - 1.2) for s in (-1, 0, 1)] for u in [-0.86 + 1.70 * i / 14 for i in range(15)]], 'gagak3', tebal=0.6)
        for br, (v, pj) in enumerate(((-0.34, 15), (-0.70, 17))):   # sisik bulu di lambung
            for i in range(13): u = 0.86 - i * 0.135 - br * 0.06; c = S(u, v, 0.8 + br * 0.5); d = S(u - 0.10, v, 0.8); helai_bulu(c, (d[0] - c[0], d[2] - c[2] - (0.8 if br == 0 else 0.2)), pj * (0.9 if u < 0.6 else 0.7), 2.7, 'gagak2' if (i + br) % 4 == 0 else 'gagak', c[1], 0.03)
        pipa([S(u, -0.90, 0.9) for u in us[6:-6]], [0.30] * (len(us) - 12), 'runa', 6)
        for i in range(7):   # ekor buritan
            a = math.radians(196 - i * 13 + 1.5 * math.sin(ph + i * 0.4)); helai_bulu((-46, 0, 14.5), (math.cos(a), math.sin(a)), 25 - abs(i - 2) * 2.2, 3.2, 'gagak' if i % 2 else 'gagak3', 1.5 - i * 0.5, -0.12)
        # kepala haluan: tengkorak gagak
        hx, hz = 44, 24
        o = [bola((hx, 0, hz), 7.4, 'tulangM', (1.14, 0.84, 0.92)), bola((hx - 5, 0, hz - 0.8), 6.0, 'tulangM', (1.0, 0.85, 0.9)), bola((hx + 7, 0, hz - 0.4), 5.0, 'tulangM', (1.3, 0.8, 0.86)), pipa([(hx + 6, 0, hz + 0.4), (hx + 14, 0, hz + 0.6), (hx + 21, 0, hz - 2.0), (hx + 26, 0, hz - 7.6)], [4.6, 3.6, 2.4, 0.35], 'tulangM', 16)]
        lebur(o, 0.42, 'tulangM'); pipa([(hx + 1, 0, hz - 5.6), (hx + 9, 0, hz - 7.0), (hx + 17, 0, hz - 8.2), (hx + 21.5, 0, hz - 9.4)], [2.4, 2.1, 1.3, 0.2], 'tulangM2', 12)
        for s in (-1, 1):
            pipa([(hx - 2.4, s * 5.2, hz + 0.6), (hx + 1.4, s * 5.7, hz + 0.9), (hx + 6.2, s * 4.6, hz - 0.8)], [2.2, 2.9, 1.0], 'hampa', 14)   # rongga mata sipit
            pipa([(hx + 0.2, s * 8.2, hz + 1.1), (hx + 2.4, s * 8.1, hz + 0.6), (hx + 4.8, s * 6.6, hz - 0.5)], [0.35, 0.85, 0.12], 'mataM', 8)
            pipa([(hx - 5.0, s * 6.0, hz + 3.0), (hx + 0.4, s * 7.8, hz + 4.6), (hx + 5.2, s * 6.6, hz + 2.2), (hx + 9.0, s * 4.2, hz + 0.4)], [0.7, 1.7, 1.2, 0.3], 'tulangM', 10)   # tulang alis murka
            pipa([(hx + 11, s * 3.5, hz + 1.2), (hx + 14, s * 3.2, hz + 0.9)], [0.75, 0.3], 'hampa', 8); pipa([(hx - 4, s * 5.6, hz + 4.2), (hx - 6, s * 5.2, hz + 1.4), (hx - 4.4, s * 5.4, hz - 1)], [0.12, 0.26, 0.1], 'hampa', 6)
        for br in range(3):
            for i in range(9): a = math.radians(118 + i * 17 + br * 5 + 2 * math.sin(ph + i)); helai_bulu((hx - 4 - br * 3.6 + 3.4 * math.cos(a), 0, hz - 2 - br * 2.4 + 5.0 * math.sin(a)), (math.cos(a) - 0.55, math.sin(a) * 0.75), 12 + br * 1.5, 2.2, 'gagak2' if (i + br) % 4 == 0 else 'gagak', -4.6 + br * 1.2 if i % 2 else 2.0, 0.08)
        # sang pembawa maut
        px, dek, KP = 14.0, 7.0, 1.24; gy = 0.5 * math.sin(ph); yw = -0.62
        def D(x, y, z): v = Matrix.Rotation(yw, 3, 'Z') @ Vector((x, y, 0)); return (px + v.x, v.y, dek + z)
        lama_ = set(bpy.context.scene.collection.objects); rows = []
        for i in range(24):
            q = i / 23; r = 4.6 + 4.2 * q ** 1.25; z = 27.5 * (1 - q); rows.append([])
            for k in range(72): a = k / 72 * TAU; lp = 1 + (0.05 + 0.11 * q) * math.sin(a * 9 + 1.4 * math.sin(a * 2) + q * 1.2); rows[-1].append((px + r * lp * math.cos(a) * 0.96 - 4.6 * q ** 2.2 * (1 + 0.16 * math.sin(ph - q * 2.4)), r * lp * math.sin(a) * 0.8, dek + z + (1.3 * math.sin(a * 13 + 2) + 1.0 * math.sin(a * 5)) * max(0, q - 0.86) * 7 * 0.5))
        jala(rows, 'jubahM', tutup=True, tebal=0.4)
        for d in range(6):   # ekor jubah koyak tertiup ke belakang
            rows = []
            for i in range(16): q = i / 15; w = (2.7 - d * 0.16) * (1 - q ** 1.7) + 0.05; rows.append([(px - 4 - (24 - d * 2.2) * q, -4.4 + d * 1.7, dek + 21 - d * 3.4 - 5 * q + (2.3 + 0.4 * d) * q * math.sin(ph - q * 4.6 + d * 0.8) + s * w) for s in (-1, -0.33, 0.33, 1)])
            jala(rows, 'jubahM2' if d % 2 else 'jubahM', tebal=0.3)
        for br in range(2):   # mantel bulu di bahu
            for i in range(13): a = math.radians(168 + i * 17); helai_bulu((px + 5.0 * math.cos(a) * (1 - br * 0.25), 0, dek + 27.5 + br * 2.0 + 1.0 * math.sin(a)), (math.cos(a) * 0.9 - 0.15, -0.75 - 0.1 * math.sin(i * 2)), 9.5 - br * 1.8, 1.8, 'gagak2' if (i + br) % 3 == 0 else 'gagak', -5.6 - br * 0.6 + abs(i - 6) * 0.45, 0.05)
        lebur([pipa([D(-0.4, 0, 27), D(0.6, 0, 32), D(0.2, 0, 36.2), D(-3.4, 0, 39.6), D(-8.6, 0, 40.6 + gy)], [5.2, 5.4, 4.9, 2.9, 0.5], 'jubahM2', 22)], 0.4, 'jubahM2')
        bola(D(3.2, 0, 32.4), 3.75, 'hampa', (0.95, 0.95, 1.22)); pipa([D(5.0 - 1.1 * abs(math.sin(a)) - 0.8 * (math.sin(a) > 0) * math.sin(a), 4.05 * math.cos(a), 32.4 + 5.1 * math.sin(a)) for a in [k / 30 * TAU for k in range(31)]], [0.85] * 31, 'jubahM', 8)
        for s in (-1, 1): pipa([D(6.6, s * 2.5, 34.1), D(7.0, s * 1.5, 33.3), D(6.9, s * 0.7, 32.7)], [0.12, 0.55, 0.2], 'mataM', 8)
        # sabit besar
        sx, sy_ = px + 10.5, -7.2; t0, t1 = Vector((sx + 1.6, sy_, dek - 2)), Vector((sx - 1.4, sy_, dek + 52)); pipa([tuple(t0.lerp(t1, i / 8) + Vector((0.9 * math.sin(i / 8 * TAU), 0, 0))) for i in range(9)], [0.85] * 9, 'besiM', 10)
        for q in (0.30, 0.52, 0.92): pipa([tuple(t0.lerp(t1, q)), tuple(t0.lerp(t1, q + 0.022))], [1.35, 1.35], 'baja', 10)
        rows = []; tajam = []
        for i in range(26): q = i / 25; a = math.radians(112 - 100 * q); lx, lz = t1.x + 4 + 34 * math.sin(q * 1.45) , t1.z - 0.5 + 6.5 * math.sin(q * 2.6) - 17 * q ** 2.3; w = 6.6 * (1 - q) ** 0.72 * (0.55 + 0.45 * min(1, q * 6)) + 0.05; rows.append([(lx - 4 * (1 - q), sy_, lz + w * 0.45), (lx - 4 * (1 - q), sy_ - 0.75, lz - w * 0.12), (lx - 4 * (1 - q), sy_, lz - w)]); tajam.append((lx - 4 * (1 - q), sy_ - 0.25, lz - w))
        jala(rows, 'baja', tebal=0.45); pipa(tajam, [0.26] * 26, 'runa', 6); kerucut(tuple(t1 + Vector((0, 0, -2))), tuple(t1 + Vector((-9.5, 0, 3.4))), 1.7, 0.05, 'baja', 10); bola(tuple(t1), 2.1, 'besiM')
        for z, y0 in ((18.5, -3.4), (24.5, -4.4)):
            q = (z + 2) / 54; c = t0.lerp(t1, q); pipa([(px + 2.5, y0, dek + z + 2.0), ((px + c.x) / 2 + 1.5, y0 - 2.4, dek + z - 1.0), tuple(c)], [2.6, 2.3, 1.5], 'jubahM2', 12); [pipa([tuple(c + Vector((-1.2, -0.9, 0.9 - k * 0.75))), tuple(c + Vector((1.1, -1.0, 0.8 - k * 0.75)))], [0.42, 0.36], 'tulangM', 6) for k in range(4)]
        bpy.context.view_layer.update(); G = Matrix.Translation((px, 0, dek)) @ Matrix.Scale(KP, 4) @ Matrix.Translation((-px, 0, -dek))   # sosoknya lebih besar dari manusia
        for o in set(bpy.context.scene.collection.objects) - lama_: o.matrix_world = G @ o.matrix_world
        miringkan(-0.16, 0.16); simpan('gagak', f, -84, 76, -14, 114, 4.4)
    rangkai('gagak', N, 4)

# ---------------- Jet Bara ----------------
def jet():
    for f in daftar(list(range(N))):
        awal([(1.0, 0.72, 0.46), (1.0, 0.34, 0.14), (0.60, 0.26, 0.12)], (0.14, 0.06, 0.04)); ph = f / N * TAU
        def W(n, w, kasar=0.5, sinar=0.0, logam=0.0): M[n] = mat(n, w, logam, kasar, pancar=w, kuat=sinar, noda=False)
        W('merahJ', (0.27, 0.003, 0.004), 0.36, 0.05); M['merahJ'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.22; W('merahP', (0.17, 0.0015, 0.002), 0.6, 0.10); M['merahP'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.0; W('merahJ2', (0.050, 0.044, 0.050), 0.38, 0.0, 0.5); W('bajaJ', (0.17, 0.17, 0.20), 0.36, 0.01, 0.9); W('gelapJ', (0.035, 0.034, 0.040), 0.35, 0.0, 0.7); W('kromJ', (0.80, 0.80, 0.84), 0.12, 0.04, 1.0); W('tembagaJ', (0.72, 0.30, 0.12), 0.25, 0.06, 1.0)
        W('kulitJ', (0.13, 0.060, 0.030), 0.45, 0.06); W('celanaJ', (0.05, 0.05, 0.07), 0.6, 0.04); W('syalJ', (0.025, 0.024, 0.032), 0.7, 0.05); W('kacaJ', (0.10, 0.34, 0.44), 0.05, 0.2); W('rambutJ', (0.62, 0.62, 0.68), 0.45, 0.12); W('rambutJ2', (0.95, 0.30, 0.08), 0.45, 0.3)
        W('hitamP', (0.016, 0.014, 0.018), 0.6, 0.0); M['hitamP'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.1
        M['bara'] = mat('bara', (0.1, 0.02, 0), 0, 0.5, pancar=(1.0, 0.24, 0.03), kuat=3.2); M['baraT'] = mat('baraT', (0.1, 0.05, 0), 0, 0.5, pancar=(1.0, 0.62, 0.22), kuat=4.5)
        A = 7.0   # hidrofoil mengangkat badan dari air
        stasiun = [(-48, 7, 11, 7, 17, 11, 4, 2), (-22, 8.4, 13, 8, 19, 12, 3, 0), (6, 8, 12.6, 7.6, 18, 12, 3, 0), (28, 6, 9.4, 5.2, 16.4, 12, 5, 2), (47, 3.8, 6.0, 3.2, 15.2, 12, 5.4, 3), (64, 0.8, 1.2, 0.7, 13.6, 12.2, 9.8, 9.0)]
        def T(x): return [float(np.interp(x, [q[0] for q in stasiun], [q[k] for q in stasiun])) for k in range(1, 8)]
        def titik(x, k, luar=0.0):   # k: 0 tepi geladak, 1 dagu, 2 bawah, 3 lunas
            w1, w2, w3, zt, zm, zl, zb = T(x); y, z = ((w1, zt), (w2, zm), (w3, zl), (0, zb))[k]; return y + (luar if k < 3 else 0), z + A + (luar * 0.4 if k == 0 else -luar * 0.5 if k > 1 else 0)
        def jalur(s, k0, k1, x0, x1, m, luar, tebal=0.8, n=5, u0=0.0, u1=1.0):
            rows = []
            for i in range(n + 1): x = x0 + (x1 - x0) * i / n; a, b = titik(x, k0, luar), titik(x, k1, luar); rows.append([(x, s * (a[0] + (b[0] - a[0]) * q), a[1] + (b[1] - a[1]) * q) for q in (u0, u1)])
            return jala(rows, m, halus=False, tebal=tebal)
        for s in (-1, 1):
            for k in range(3): jalur(s, k, k + 1, -48, 63.5, 'bara' if k == 0 else 'gelapJ', 0.0, 0.5, 24)
            for x0, x1, m in ((-47, -27, 'merahP'), (-26, -6, 'merahP'), (-5, 13, 'hitamP'), (14, 31, 'merahP'), (32, 48, 'merahP'), (49, 63, 'gelapJ')): jalur(s, 0, 1, x0, x1, m, 0.7, 1.1, 6, 0.05, 0.93)
            for x0, x1, m in ((-47, -34, 'bajaJ'), (-33, -14, 'bajaJ'), (-13, 9, 'gelapJ'), (10, 29, 'bajaJ'), (30, 46, 'bajaJ'), (47, 62, 'kromJ')): jalur(s, 1, 2, x0, x1, m, 0.7, 1.1, 6, 0.09, 0.93)
            for x0, x1 in ((-46, -20), (-19, 8), (9, 34)): jalur(s, 2, 3, x0, x1, 'gelapJ', 0.6, 0.9, 6, 0.05, 0.95)
            pipa([(x, s * (titik(x, 1, 0.9)[0]), titik(x, 1)[1]) for x in [-47 + 110 * i / 30 for i in range(31)]], [0.55] * 31, 'tembagaJ', 6)
            for i in range(26): x = -45 + i * 3.6; y, z = titik(x, 0, 0.8); y2, z2 = titik(x, 1, 0.8); bola((x, s * (y * 0.86 + y2 * 0.14 + 0.6), z * 0.86 + z2 * 0.14), 0.42, 'kromJ')
            for i in range(4): x = -10 + i * 4.6; y, z = titik(x, 1, 1.1); y2, z2 = titik(x, 2, 1.1); pipa([(x + 1.6, s * (y * 0.78 + y2 * 0.22), z * 0.78 + z2 * 0.22), (x - 1.0, s * (y * 0.28 + y2 * 0.72), z * 0.28 + z2 * 0.72)], [0.95, 0.95], 'bara', 8)   # insang panas
            pipa([(47, s * 6.6, 14.6 + A), (57, s * 4.0, 13.4 + A)], [0.95, 0.4], 'baraT', 8)   # mata haluan
        jala([[(x, s * titik(x, 0)[0], titik(x, 0)[1]) for s in (-1, 0, 1)] for x in [-48 + 111 * i / 24 for i in range(25)]], 'gelapJ', halus=False, tebal=0.6)
        for x0, x1 in ((24, 40), (41, 60)): jala([[(x, s * titik(x, 0)[0] * 0.86, titik(x, 0)[1] + 0.9 + (0.9 if s == 0 else 0)) for s in (-1, 0, 1)] for x in [x0 + (x1 - x0) * i / 5 for i in range(6)]], 'merahJ', halus=False, tebal=0.9)
        # moncong penghantam: bilah baja bertaring
        jala([[(44, s * 5.6, 12.4 + A), (44, s * 4.4, 8.2 + A)] for s in (-1, 1)], 'bajaJ', tebal=0.8)
        for s in (-1, 1): jala([[(46, s * 6.9, 13.8 + A), (46, s * 7.2, 9.0 + A)], [(60, s * 3.4, 14.0 + A), (60, s * 3.4, 9.0 + A)], [(72, s * 0.7, 13.6 + A), (69, s * 0.7, 9.6 + A)], [(80, 0, 14.4 + A), (74, 0, 11.0 + A)]], 'bajaJ', halus=False, tebal=1.2)
        for x, z, pj in ((52, 8.6, 4.6), (59, 8.8, 4.2), (66, 9.4, 3.6)): kerucut((x, -4.4 + (x - 52) * 0.24, z + A), (x + 3.2, -4.4 + (x - 52) * 0.24, z + A - pj), 1.5, 0.05, 'kromJ', 8)
        for x in (50, 56, 62): bola((x, -7.4 + (x - 46) * 0.28, 11.6 + A), 0.6, 'kromJ')
        # turbin utama di punggung
        TZ = 26.5 + A; putaran([(-12, 7.4), (-10.6, 8.6), (-11.6, 9.8), (-16, 10.6), (-26, 10.8), (-36, 10.0), (-41, 9.0)], 0, TZ, 'merahJ'); putaran([(-12, 7.4), (-15, 7.2), (-20, 6.6)], 0, TZ, 'gelapJ'); putaran([(-20, 6.8), (-20.2, 0.1)], 0, TZ, 'bara')
        for i in range(14):   # bilah kipas
            a = i / 14 * TAU + f / N * TAU / 14 * 3; b = a + 0.30; jala([[(-14.2, r * math.cos(a), TZ + r * math.sin(a)), (-16.6, r * math.cos(b), TZ + r * math.sin(b))] for r in (1.6, 4.4, 7.2)], 'kromJ', tebal=0.25)
        putaran([(-9.6, 0.05), (-11, 1.4), (-14, 2.4), (-17, 2.6)], 0, TZ, 'tembagaJ', 20)
        for x, r in ((-15.5, 10.8), (-26, 11.1), (-36.5, 10.2)): putaran([(x - 0.8, r - 0.4), (x - 0.8, r + 0.35), (x + 0.8, r + 0.35), (x + 0.8, r - 0.4)], 0, TZ, 'bajaJ', 40, False)
        for i in range(16): a = i / 16 * TAU; pipa([(-41, 9.0 * math.cos(a), TZ + 9.0 * math.sin(a)), (-47, 8.6 * math.cos(a), TZ + 8.6 * math.sin(a)), (-54, 7.0 * math.cos(a), TZ + 7.0 * math.sin(a))], [1.7, 1.7, 1.25], 'bajaJ' if i % 2 else 'gelapJ', 8)   # kelopak pembuang
        putaran([(-41, 8.2), (-53.4, 6.2)], 0, TZ, 'bara'); putaran([(-46, 6.6), (-46.2, 0.1)], 0, TZ, 'baraT')
        for s in (-1, 1):   # pendorong samping, pipa, sirip
            Y, Z = s * 15.5, 9.5 + A; putaran([(-18, 0.1), (-19.5, 2.4), (-23, 4.2), (-30, 5.0), (-42, 4.9), (-47, 4.3)], Y, Z, 'gelapJ', 28); putaran([(-46, 4.5), (-50, 4.7), (-56, 3.8), (-56, 3.2), (-50, 3.9)], Y, Z, 'tembagaJ', 28); putaran([(-50, 3.8), (-50.2, 0.1)], Y, Z, 'baraT', 24)
            for x in (-26, -40): putaran([(x - 0.7, 4.6), (x - 0.7, 5.45), (x + 0.7, 5.45), (x + 0.7, 4.6)], Y, Z, 'kromJ', 28, False)
            for k in range(3): x = -15 - k * 7; pipa([(x + 5, s * 8, 17 + A), (x + 3, s * 11.5, 21 + A), (x, s * 11.8, 25 + A), (x - 5, s * 10.4, 28.5 + A - k * 0.6)], [1.15] * 4, 'kromJ', 10)
            jala([[(-30, s * 8.4, TZ + 6.6), (-40, s * 8.0, TZ + 5.4)], [(-42, s * 13.5, TZ + 17), (-47, s * 13.2, TZ + 16.6)], [(-47.5, s * 14.6, TZ + 20), (-49, s * 14.5, TZ + 19.8)]], 'merahJ', halus=False, tebal=1.1); pipa([(-30, s * 8.4, TZ + 6.6), (-42, s * 13.5, TZ + 17), (-47.5, s * 14.6, TZ + 20)], [0.6, 0.5, 0.4], 'kromJ', 6)
            for x, zt in ((27, 6), (-34, 5)):   # kaki hidrofoil
                jala([[(x + 3.4, s * 6, zt + A), (x - 3.4, s * 6, zt + A)], [(x + 0.6, s * 12, 1.4), (x - 4.4, s * 12, 1.4)]], 'bajaJ', halus=False, tebal=1.3); jala([[(x + 1.4, s * 8, 1.0), (x - 5.4, s * 8, 1.0)], [(x - 1.4, s * 20, 1.0), (x - 6.6, s * 20, 1.0)]], 'kromJ', halus=False, tebal=1.1)
        # kokpit: kaca, setang, pengemudi merunduk
        rows = [[(19 - 9.0 * q + 1.2 * math.cos(a), 6.6 * math.sin(a) * (1 - 0.12 * q), 17.6 + A + 9.0 * q - 1.2 * q * abs(math.sin(a))) for a in [-1.2 + 2.4 * k / 12 for k in range(13)]] for q in [i / 6 for i in range(7)]]
        jala([r[4:9] for r in rows], 'kacaJ', tebal=0.4); pipa([rows[i][4] for i in range(7)] + [rows[6][k] for k in range(5, 9)] + [rows[i][8] for i in range(5, -1, -1)], [0.5] * 17, 'tembagaJ', 6)
        pipa([(8.6, -6.2, 24.4 + A), (10.6, -3, 25.4 + A), (10.6, 3, 25.4 + A), (8.6, 6.2, 24.4 + A)], [0.7] * 4, 'kromJ', 8); pipa([(-13, 0, 20.4 + A), (-6, 0, 20.0 + A), (2, 0, 20.6 + A)], [3.0, 3.4, 2.4], 'kulitJ', 12)
        gt = 0.25 * math.sin(ph * 3); pg = Vector((-7.5, 0, 25.4 + A)); bh = Vector((1.8, 0, 32.0 + A + gt)); kp = Vector((6.6, -0.6, 36.6 + A + gt))
        pipa([tuple(pg), tuple(pg.lerp(bh, 0.5) + Vector((-0.8, 0, 1.0))), tuple(bh)], [3.1, 3.3, 3.5], 'kulitJ', 16); bola(tuple(bh), 3.5, 'kulitJ', (0.95, 1.25, 0.9))
        for s in (-1, 1):
            pipa([tuple(pg + Vector((0, s * 2, -0.4))), (0.8, s * 6.0, 26.4 + A), (-5.4, s * 7.4, 20.4 + A)], [2.4, 2.1, 1.5], 'celanaJ', 12); pipa([(-6.6, s * 7.4, 19.8 + A), (-3.0, s * 7.4, 19.4 + A)], [1.7, 1.4], 'kulitJ', 10)
            pipa([tuple(bh + Vector((0.2, s * 3.8, 0))), (4.8, s * 7.0, 27.6 + A), (8.8, s * 5.4, 25.2 + A)], [1.9, 1.6, 1.25], 'kulitJ', 12); bola((9.0, s * 5.4, 25.2 + A), 1.5, 'celanaJ')
            pipa([tuple(bh.lerp(pg, 0.1) + Vector((0, s * 3.9, 1.6))), tuple(bh.lerp(pg, 0.8) + Vector((0, s * 3.2, 1.4)))], [0.4, 0.4], 'tembagaJ', 6)
        bola(tuple(kp), 3.9, 'kulitO', (1.0, 0.92, 1.05)); bola(tuple(kp + Vector((-1.1, 0, 0.9))), 4.1, 'rambutJ', (1.0, 0.96, 0.98))
        random.seed(8)
        for i in range(34):   # rambut perak jabrik tertiup angin
            a = -1.35 + 2.7 * ((i * 0.618) % 1); e = 0.15 + 1.35 * (i / 33); d = Vector((-math.cos(a) * math.cos(e) * 0.9 + 0.55 * math.sin(e), math.sin(a) * math.cos(e), math.sin(e))); c = kp + Vector((-0.9, 0, 0.9)) + d * 3.0; pj = 5.2 + 2.6 * random.random(); u = c + d * pj * 0.5 + Vector((-pj * 0.38, 0, 0)); v = u + Vector((-pj * 0.75, 0, 0.6 + 0.8 * math.sin(ph * 2 + i))); pipa([tuple(c), tuple(u), tuple(v)], [1.35, 1.0, 0.06], 'rambutJ' if i % 4 else 'rambutJ2', 8)
        pipa([tuple(kp + Vector((3.4 * math.cos(a), 3.9 * math.sin(a), 0.5))) for a in [-2.4 + 4.8 * k / 16 for k in range(17)]], [0.75] * 17, 'gelapJ', 6)
        for s in (-1, 1): bola(tuple(kp + Vector((3.3, s * 1.8 , 0.6))), 1.45, 'tembagaJ', (0.7, 1, 1)); bola(tuple(kp + Vector((3.8, s * 1.9, 0.6))), 1.1, 'baraT', (0.6, 1, 1))
        pipa([tuple(kp + Vector((-1.6 + 3.3 * math.cos(a), 3.5 * math.sin(a), -3.9))) for a in [k / 16 * TAU for k in range(17)]], [1.35] * 17, 'syalJ', 8)
        for d in (0, 1):
            rows = []
            for i in range(16): q = i / 15; zz = -3.2 + 7.5 * q + (1.9 + 0.5 * d) * q * math.sin(ph * 2 - q * 6 + d); rows.append([tuple(kp + Vector((-3.6 - (21 - d * 5) * q, 1.4 - d * 3.4, zz + s * (1.6 - 0.5 * q)))) for s in (-1, 0, 1)])
            jala(rows, 'syalJ', tebal=0.35)
        miringkan(-0.20, 0.17); simpan('jet', f, -64, 86, -8, 72, 4.7)
    rangkai('jet', N, 4)

SEMUA_P = ('gerhana', 'sandeq', 'gagak', 'jet')
for n_ in [a for a in sys.argv[1:] if a in SEMUA_P] or SEMUA_P: globals()[n_]()
