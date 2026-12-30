# Perahu satu orang (Bentuk Kapal kecil): "gerhana" (gondola lak hitam berlayar gerhana) dan "sandeq" (perahu bercadik Mandar).
# Desain orisinal Marantau dari jenis perahu nyata. Butuh: pip install bpy numpy pillow.
# Pakai: python3 tools/render-perahu.py [gerhana sandeq]  -> web/gambar/perahu/*.webp   (UJI=1: bingkai pertama ke /tmp/md)
import os, sys, math, random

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

for n_ in [a for a in sys.argv[1:] if a in ('gerhana', 'sandeq')] or ['gerhana', 'sandeq']: globals()[n_]()
