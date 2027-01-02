# Set Sang Dalang (khusus GM): gunungan raksasa, cakra kompas, naga taman, tangan dalang, haluan makara, blencong, medali GM, abdi dalang, wayang dunia, serta tekstur semesta.
# Semua rancangan sendiri dari kesenian wayang dan ukiran Nusantara (milik umum). Butuh: pip install bpy numpy pillow fonttools brotli.
# Pakai: python3 tools/render-dalang.py [gunungan cakra naga tangan makara blencong medali abdi dunia semesta]  -> web/gambar/dalang/*.webp   (UJI=1: ke /tmp/md/dl)
import os, sys, math, random
import numpy as np

_DIR = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_DIR, 'render-samudra.py')).read().split('# ---------------- Raja Samudra')[0])
OUT = '/tmp/md/dl' if UJI else os.path.join(_DIR, '..', 'web', 'gambar', 'dalang')
os.makedirs(OUT, exist_ok=True); _lembar_asli.__globals__['OUT'] = OUT

def panggung(tepi=((1.0, 0.86, 0.62), (0.62, 0.42, 1.0), (1.0, 0.52, 0.20)), tanah=(0.10, 0.05, 0.14)):
    bahan(tepi, tanah)
    def W(n, w, kasar=0.5, sinar=0.05, logam=0.0): M[n] = mat(n, w, logam, kasar, pancar=w, kuat=sinar, noda=False)
    W('emas', (1.0, 0.56, 0.10), 0.20, 0.20, 1.0); W('emasP', (1.0, 0.68, 0.20), 0.18, 0.42, 1.0); W('emasH', (1.0, 0.66, 0.16), 0.30, 0.95, 0.7); W('emasK', (0.52, 0.27, 0.05), 0.32, 0.06, 1.0); W('merah', (0.42, 0.012, 0.030), 0.20, 0.10); W('nila', (0.030, 0.018, 0.16), 0.18, 0.08); W('emasD', (0.95, 0.44, 0.06), 0.30, 0.55, 0.7); W('zamrud', (0.01, 0.34, 0.20), 0.14, 0.18); W('mutiara', (0.95, 0.90, 0.86), 0.08, 0.22)
    W('hitamG', (0.012, 0.008, 0.016), 0.16, 0.0); W('gadingG', (0.94, 0.88, 0.74), 0.35, 0.10)
    M['nyala'] = mat('nyala', (0.2, 0.08, 0), 0, 0.5, pancar=(1.0, 0.40, 0.06), kuat=2.3); M['nyalaP'] = mat('nyalaP', (0.3, 0.2, 0.1), 0, 0.5, pancar=(1.0, 0.90, 0.66), kuat=3.2); M['rubi'] = mat('rubi', (0.5, 0.01, 0.03), 0, 0.1, pancar=(1.0, 0.05, 0.10), kuat=0.9); M['safir'] = mat('safir', (0.05, 0.06, 0.5), 0, 0.1, pancar=(0.25, 0.30, 1.0), kuat=0.9)

def halus(pts, n):   # catmull-rom
    V = [np.array(p, float) for p in pts]; L = len(V) - 1; out = []
    for i in range(n + 1):
        t = i / n * L; k = min(L - 1, int(t)); u = t - k; p0, p1, p2, p3 = V[max(0, k - 1)], V[k], V[k + 1], V[min(L, k + 2)]; out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)))
    return out

def daun(x, z, a, pj, y=0, m='emas', r=1.0, lengkung=0.5):   # daun/lidah api: pangkal gemuk, ujung melengkung
    c, s = math.cos(a), math.sin(a); f = lambda u, v: (x + c * u - s * v, y, z + s * u + c * v)
    pipa(halus([f(0, 0), f(pj * 0.35, pj * 0.16 * lengkung), f(pj * 0.72, pj * 0.06 * lengkung), f(pj, -pj * 0.30 * lengkung)], 10), [r * (0.55 * (1 - (i / 10) ** 3) + 1.25 * math.sin(min(1, i / 10 * 1.6) * math.pi * 0.5) * (1 - (i / 10) ** 1.8)) + 0.08 for i in range(11)], m, 8)

def ulir(cx, cz, R, a0, arah, y=0, m='emas', r=1.0, putar=1.55, mutu=None, daunan=True):   # gulungan sulur berdaun dengan permata di pusat
    n = 40; pts = []
    for i in range(n + 1): u = i / n; a = a0 + arah * putar * TAU * u; q = R * (1 - 0.86 * u ** 0.85); pts.append((cx + q * math.cos(a), y - 1.6 * u, cz + q * math.sin(a)))
    pipa(pts, [r * (1.15 - 0.62 * i / n) for i in range(n + 1)], m, 8)
    if daunan:
        for k in range(5 if R > 11 else 3): u = 0.05 + 0.13 * k; a = a0 + arah * putar * TAU * u; q = R * (1 - 0.86 * u ** 0.85); daun(cx + q * math.cos(a), cz + q * math.sin(a), a + arah * 0.95, R * (0.42 - 0.03 * k), y - 0.5, m, r * 0.72, arah)
    bola((cx, y - 2.2, cz), max(0.8, R * 0.17), mutu or 'rubi', (1, 0.8, 1))

# ---------------- Gunungan ----------------
GT = 300.0
_gz = [0, 0.05, 0.16, 0.30, 0.40, 0.52, 0.64, 0.76, 0.87, 0.95, 1.0]; _gw = [58, 66, 90, 105, 103, 88, 65, 42, 21, 7.5, 0.6]
def lebar_g(z): u = max(0.0, min(1.0, z / GT)); i = max(0, min(len(_gz) - 2, int(np.searchsorted(_gz, u)) - 1)); h = [_gz[j + 1] - _gz[j] for j in range(len(_gz) - 1)]; d = [(_gw[j + 1] - _gw[j]) / h[j] for j in range(len(h))]; mm = [d[0]] + [0 if d[j - 1] * d[j] <= 0 else 2 * d[j - 1] * d[j] / (d[j - 1] + d[j]) for j in range(1, len(d))] + [d[-1]]; t = (u - _gz[i]) / h[i]; return _gw[i] * (1 + 2 * t) * (1 - t) ** 2 + h[i] * mm[i] * t * (1 - t) ** 2 + _gw[i + 1] * t * t * (3 - 2 * t) + h[i] * mm[i + 1] * t * t * (t - 1)

def kala(cz, s, y=-10):   # wajah Kala penjaga gerbang: mata menyala di bawah alis murka, taring, surai lidah api
    f = lambda x, yy, z: (x * s, y + yy * s, cz + z * s)
    h = [bola(f(0, 0, 2), 18 * s, 'emas', (1.22, 0.60, 0.92)), bola(f(0, -7, -9), 11 * s, 'emas', (1.55, 0.72, 0.66)), bola(f(0, -12.5, -3.5), 4.6 * s, 'emas', (1.5, 1.0, 0.8)), pipa([f(0, -11, 9), f(0, -13, 3), f(0, -14, -3)], [3.4 * s, 3.0 * s, 3.8 * s], 'emas', 12)]
    for q in (-1, 1): h += [bola(f(q * 15, -6.5, -4.5), 6.6 * s, 'emas', (1.1, 0.8, 0.85)), bola(f(q * 5.6, -13.5, -5), 3.2 * s, 'emas'), pipa([f(q * 2.5, -15, 5.0), f(q * 9, -15.5, 8.6), f(q * 17, -11, 13.5), f(q * 23, -6, 21)], [3.2 * s, 3.9 * s, 3.0 * s, 0.8 * s], 'emas', 12)]
    lebur(h, 0.5 * s, 'emas')
    for q in (-1, 1):
        bola(f(q * 10.0, -10.8, 2.8), 5.4 * s, 'hitamG', (1.25, 0.8, 0.72)); pipa([f(q * 5.6, -14.6, 1.6), f(q * 10, -15.6, 2.7), f(q * 14.6, -13.2, 5.2)], [0.9 * s, 2.5 * s, 0.7 * s], 'nyala', 12); bola(f(q * 9.8, -17.6, 2.9), 1.0 * s, 'hitamG', (0.7, 0.5, 2.0))
        for d in (0, 1): pipa([f(q * (3 + d), -16.2 + d, 9.5 + 3.4 * d), f(q * 10, -16.2 + 2 * d, 12.6 + 3.6 * d), f(q * 18, -11 + 2 * d, 18 + 3 * d)], [0.6 * s, 1.2 * s, 0.3 * s], 'emasP', 8)   # kerut murka
        pipa(halus([f(q * 11.5, -14, -12), f(q * 15.5, -16.5, -17), f(q * 16.5, -15.5, -8), f(q * 14.5, -14.5, 0.5)], 12), [3.2 * s * (1 - (i / 12) ** 1.5) + 0.12 for i in range(13)], 'gadingG', 12)   # taring naik
        pipa(halus([f(q * 7.0, -15, -12), f(q * 8.5, -16.5, -19), f(q * 7.0, -15.5, -27)], 10), [2.4 * s * (1 - (i / 10) ** 1.5) + 0.12 for i in range(11)], 'gadingG', 12)   # taring turun
        for k in range(5): daun(q * (20 - 0.8 * abs(k - 2)) * s, cz + (-13 + 7.5 * k) * s, (math.pi if q < 0 else 0) + q * (-0.55 + 0.36 * k), (17 + 3 * (k % 2)) * s, y - 2, ('emas', 'emasP')[k % 2], 1.7 * s, -q)
    pipa([f(-16, -10.5, -10), f(-8, -16, -13), f(0, -17, -12), f(8, -16, -13), f(16, -10.5, -10)], [1.4 * s, 3.0 * s, 3.2 * s, 3.0 * s, 1.4 * s], 'hitamG', 12)
    for lp in (-1, 1): pipa([f(-17, -11, -9.5 + lp * 0.8), f(-8, -17.5, -12.6 + lp * 3.2), f(0, -18.5, -11.8 + lp * 3.2), f(8, -17.5, -12.6 + lp * 3.2), f(17, -11, -9.5 + lp * 0.8)], [0.8 * s, 1.5 * s, 1.6 * s, 1.5 * s, 0.8 * s], 'merah', 10)
    for k in range(-3, 4): kerucut(f(k * 2.7, -17.6 + abs(k) * 0.4, -9.8), f(k * 2.7, -18.0 + abs(k) * 0.4, -13.6), 1.25 * s, 0.25 * s, 'gadingG', 8)
    for k in range(7): a = math.radians(33 + 19 * k); daun(19 * s * math.cos(a), cz + (4 + 15 * math.sin(a)) * s, a, (17 + 11 * (1 - abs(k - 3) / 3)) * s, y + 1, ('emas', 'emasP')[k % 2], 2.0 * s, 0.25 * (k - 3))
    bola(f(0, -12, 20), 3.8 * s, 'rubi', (1, 0.8, 1.3)); pipa([f(4.8 * math.cos(a), -11.2, 20 + 6 * math.sin(a)) for a in [k / 20 * TAU for k in range(21)]], [1.0 * s] * 21, 'emasP', 8)

def rumah(y=-8):   # gerbang: rumah bergonjong
    for x in (-37, -25, 25, 37): pipa([(x, y, 2), (x, y, 50)], [2.6, 2.3], 'emas', 12); [pipa([(x, y, z), (x, y, z + 2.2)], [3.9, 3.9], 'emasP', 12) for z in (2, 14, 46)]
    for z, w in ((0, 50), (4.5, 46), (9, 42)): pipa([(-w, y - 3, z), (w, y - 3, z)], [2.6, 2.6], 'emasK' if z else 'emas', 8)
    for x in (-31, 31):
        for z in (20, 32, 43): ulir(x, z, 4.6, 0, 1 if x > 0 else -1, y, 'emas', 0.62, 1.2, 'zamrud', False)
    for k in (-1, 1): pipa([(k * 20, y - 1, 12), (k * 20, y - 1, 38)] + [(k * 20 * math.cos(a), y - 1, 38 + 11 * math.sin(a)) for a in [j / 10 * math.pi / 2 for j in range(11)]], [1.9] * 13, 'emasP', 10)
    for lp, (W_, z0, tg, yy, tb) in enumerate(((60, 50, 48, 0, 1.0), (42, 60, 46, -5, 0.9), (24, 70, 46, -9, 0.8))):   # atap tiga lapis, ujung melengkung tinggi
        rows = [];
        for i in range(8):
            v = i / 7; rows.append([(x_ * W_ * (1 - 0.10 * (1 - v)), y + yy - 7 * (1 - v), z0 + 2 + (7 + 5 * v) * v + tg * abs(x_) ** 2.6 * (0.30 + 0.70 * v)) for x_ in [-1 + 2 * k / 48 for k in range(49)]])
        o = jala(rows, 'cat', tebal=1.0); warnai(o, lambda i: (0.34, 0.010, 0.030) if (i // 49) % 2 else (0.13, 0.006, 0.05)) if len(o.data.vertices) == 8 * 49 else None
        for v in (0, 7): pipa([tuple(Vector(rows[v][k]) + Vector((0, -1, 0))) for k in range(0, 49, 2)], [1.5 * tb] * 25, 'emasP' if v else 'emas', 8)
        for s in (-1, 1): p = rows[7][48 if s > 0 else 0]; kerucut(p, (p[0] + s * 1.5, p[1], p[2] + 17), 2.2 * tb, 0.15, 'emasP', 10); [bola((p[0] + s * 0.4 * j, p[1], p[2] + 3 + 4 * j), (2.6 - 0.7 * j) * tb, 'emas') for j in range(3)]

def gunungan():
    panggung(); rng = random.Random(7)
    tepi = [(s * lebar_g(z), z) for s, zs in ((-1, np.linspace(0, GT, 90)), (1, np.linspace(GT, 0, 90)[1:])) for z in zs]
    def bingkai(d, r, m, y):
        pts = []
        for x, z in tepi:
            dz = 1.5; w1, w0 = lebar_g(min(GT, z + dz)), lebar_g(max(0, z - dz)); nx, nz = 2 * dz, -(w1 - w0); L = math.hypot(nx, nz); xx = abs(x) - d * nx / L; zz = z - d * nz / L
            if xx >= 0: pts.append((math.copysign(xx, x), y, max(0, zz)))
        pipa(pts, [r] * len(pts), m, 10)
    bingkai(0, 2.9, 'emas', 0); bingkai(9.5, 1.5, 'emasP', -1)
    zs = np.linspace(6, GT - 26, 44)
    for i, z in enumerate(zs):   # untaian permata di antara dua bingkai
        w = lebar_g(z) - 4.8
        if w > 4: [bola((s * w, -1.5, z), 1.5 if i % 4 else 2.7, 'emasP' if i % 4 else 'rubi', (1, 0.8, 1)) for s in (-1, 1)]
    z = 8.0; k = 0
    while z < GT - 8:   # lidah api di tepi luar
        w = lebar_g(z); dz = 2.0; a = math.atan2(2 * dz, lebar_g(z + dz) - lebar_g(z - dz)); nrm = a - math.pi / 2; pj = (15 if k % 2 == 0 else 10) * (1.0 if z < GT * 0.72 else 0.85)
        for s in (-1, 1): aa = nrm + 0.55 if s > 0 else math.pi - nrm - 0.55; daun(s * (w + 1), z, aa, pj, 0.5, 'emas' if k % 2 == 0 else 'emasP', 1.55, -s * 0.8)
        z += 6.6; k += 1
    # mahkota puncak
    pipa([(0, 0, GT - 4), (0, 0, GT + 24)], [3.0, 0.2], 'emasP', 12); [bola((0, -0.5, GT + q), r, m) for q, r, m in ((0, 5.0, 'emas'), (6.5, 3.6, 'rubi'), (12, 2.4, 'emasP'))]; [daun(s * 3, GT - 2, math.pi / 2 - s * 0.75, 19, 0, 'emas', 1.7, s) for s in (-1, 1)]
    # pohon hayat dan sulur penuh
    pipa(halus([(0, -3, 88), (-2.5, -3, 110), (2.5, -3, 130), (0, -3, 152)], 20), [5.6 - 1.6 * i / 20 for i in range(21)], 'emas', 14)
    for j in range(3): pipa([(4.6 * math.cos(q * 5.5 + j * 2.1), -3 - 4.6 * abs(math.sin(q * 5.5 + j * 2.1)), 88 + 62 * q) for q in [i / 30 for i in range(31)]], [1.1] * 31, 'emasP', 8)
    larang = [(0, 180, 30), (-30, 180, 12), (30, 180, 12), (0, 120, 7), (0, 140, 7), (0, 98, 10)]; C = []
    def muat_(x, z, r):
        if z - r < 4 or z + r > GT - 20: return False
        if any(abs(x) + r * abs(math.cos(a)) > lebar_g(z + r * math.sin(a)) - 10.6 for a in (-1.2, -0.6, 0, 0.6, 1.2)): return False
        if x - r < 2.5: return False
        if z < 56 and x - r < 50: return False
        if 56 <= z < 130 and x - r < 63 and z - r < 54 + 56 * min(1, (x + r) / 60) ** 2.6 + 8: return False
        if any(math.hypot(x - a, z - b) < r + c + 0.8 for a, b, c in larang): return False
        return all(math.hypot(x - a, z - b) > r + c - 0.2 for a, b, c in C)
    for r in (16, 14, 12, 10.5, 9, 7.6, 6.4, 5.4, 4.6, 3.8, 3.1, 2.5):
        for _ in range(5000): x, z = rng.uniform(4, 98), rng.uniform(6, GT - 14); C.append((x, z, r)) if muat_(x, z, r) else None
    for i, (x, z, r) in enumerate(C):
        b = min(((a, c, d) for a, c, d in C + [(0, max(90, min(150, z)), 2)] if d > r or a == 0), key=lambda q: math.hypot(x - q[0], z - q[1]) - q[2], default=(0, z, 2)); a0 = math.atan2(b[1] - z, b[0] - x); ar = 1 if i % 2 else -1; m = ('emas', 'emasP', 'emas', 'emas')[i % 4]; mu = ('rubi', 'emasP', 'mutiara', 'emasP')[i % 4]
        ulir(x, z, r, a0, ar, -2, m, 0.62 + r * 0.075, 1.6, mu, r > 4); ulir(-x, z, r, math.pi - a0, -ar, -2, m, 0.62 + r * 0.075, 1.6, mu, r > 4)
    print('ulir', len(C))
    rumah(); kala(178, 1.28)
    satu('gunungan', -128, 128, -4, GT + 28, 2.5)

# ---------------- Cakra kompas ----------------
def huruf(t, x, y, z, s, m, tebal=0.8, ttf='cinzel-latin-900-normal', putar=0.0, bevel=0.06):
    src = os.path.join(_DIR, '..', 'web', 'fonts', ttf + '.woff2'); dst = '/tmp/' + ttf + '.ttf'
    if not os.path.exists(dst): from fontTools.ttLib import TTFont; f = TTFont(src); f.flavor = None; f.save(dst)
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.font = bpy.data.fonts.load(dst, check_existing=True); c.size = s; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = tebal; c.bevel_depth = s * bevel * 0.5; c.bevel_resolution = 3
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (math.pi / 2, -putar, 0); o.location = (x, y, z); c.materials.append(M[m]); return o

def lingkar(R, r, m, y=0, n=120, cx=0, cz=0): pipa([(cx + R * math.cos(k / n * TAU), y, cz + R * math.sin(k / n * TAU)) for k in range(n + 1)], [r] * (n + 1), m, 10)
def sinar_bintang(R0, R1, a, lb, m1, m2, y=0):   # lancip dua sisi (terang, gelap)
    for s, m in ((-1, m1), (1, m2)):
        p = [(R0 * math.cos(a), y - 3.0, R0 * math.sin(a)), (R0 * 1.02 * math.cos(a + s * lb), y, R0 * 1.02 * math.sin(a + s * lb)), (R1 * math.cos(a), y - 0.6, R1 * math.sin(a))]; me = bpy.data.meshes.new('s'); me.from_pydata(p, [], [(0, 1, 2)]); o = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(o); me.materials.append(M[m])

def cakra():
    panggung()
    for R, r, m in ((118, 2.6, 'emas'), (111, 1.2, 'emasP'), (94, 1.6, 'emas'), (88, 0.9, 'emasP'), (60, 1.8, 'emas'), (55, 0.8, 'emasP')): lingkar(R, r, m)
    for k in range(72): a = k / 72 * TAU; L = 7 if k % 6 else 11; pipa([(111 * math.cos(a), 0, 111 * math.sin(a)), ((111 - L) * math.cos(a), 0, (111 - L) * math.sin(a))], [0.7] * 2, 'emasP', 6)
    for k in range(48): a = (k + 0.5) / 48 * TAU; bola((114.6 * math.cos(a), -2, 114.6 * math.sin(a)), 1.7, 'emasP')
    for k in range(16):
        a = k / 16 * TAU; lv = 0 if k % 4 == 0 else 1 if k % 2 == 0 else 2; sinar_bintang((24, 22, 20)[lv], (142, 126, 106)[lv], a, (0.20, 0.17, 0.12)[lv], 'emasP', 'emasK', (-5, -3, -1)[lv])
        bola((118 * math.cos(a), -3, 118 * math.sin(a)), (5.2, 4.2, 3.2)[lv], ('rubi', 'emasP', 'emas')[lv])
    for k in range(64): a = (k + 0.5) / 64 * TAU; daun(119 * math.cos(a), 119 * math.sin(a), a, 15 if k % 2 else 10, 0.5, ('emas', 'emasP')[k % 2], 1.5, 0.8)
    for k in range(32): a = (k + 0.5) / 32 * TAU; ulir(74 * math.cos(a), 74 * math.sin(a), 7.0, a + math.pi, 1 if k % 2 else -1, 0, 'emas', 0.75, 1.3, ('rubi', 'emasP')[k % 2], False)
    for t, a in (('U', 90), ('T', 0), ('S', 270), ('B', 180)): a = math.radians(a); x, z = 102.5 * math.cos(a), 102.5 * math.sin(a); bola((x, -8, z), 12.5, 'merah', (1, 0.25, 1)); lingkar(12.8, 1.5, 'emas', -9, 40, x, z); huruf(t, x, -12, z, 17, 'emasH', 0.8, putar=a - math.pi / 2)
    lingkar(22, 2.2, 'emas', -6); bola((0, -4, 0), 19, 'nila', (1, 0.3, 1)); lingkar(13, 1.0, 'emasP', -10)
    for k in range(8): a = k / 8 * TAU; sinar_bintang(3, 12 if k % 2 else 18, a, 0.9, 'emasP', 'emasK', -10)
    satu('cakra', -150, 150, -150, 150, 2.1)

# ---------------- Naga taman ----------------
def naga():
    panggung(); J = halus([(70, 10, -34), (42, 4, 10), (8, 2, 30), (-26, 0, 50), (-22, -3, 84), (10, -6, 104), (22, -8, 132), (4, -11, 156), (-16, -13, 164)], 180)
    tb = lambda u: 15.5 * (0.80 + 0.35 * math.sin(min(1, u * 1.5) * math.pi * 0.8)) * (1 - 0.34 * u ** 2); rows = []; nr = 60; N_ = [Vector(p) for p in J]
    for i, p in enumerate(N_):
        d = (N_[min(len(N_) - 1, i + 1)] - N_[max(0, i - 1)]).normalized(); sm = Vector((0, 1, 0)); a1 = d.cross(sm).normalized(); a2 = a1.cross(d).normalized(); r = tb(i / (len(N_) - 1)); rows.append([tuple(p + a1 * r * math.cos(t) + a2 * r * 0.86 * math.sin(t)) for t in [k / nr * TAU for k in range(nr)]])
    o = jala(rows, 'cat', tutup=True) if 'tutup' in jala.__code__.co_varnames else jala(rows, 'cat'); n_ = len(rows)
    def w(i):
        b, k = i // nr, i % nr; t = k / nr * TAU; c_ = math.cos(t)
        if c_ > 0.52: return (1.0, 0.62, 0.16) if b % 6 > 1 else (0.34, 0.13, 0.02)
        v = b / 6.0; q = math.floor(v); u = k / 7.5 + 0.5 * (q % 2); fu, fv = u - math.floor(u) - 0.5, v - q; d = math.hypot(fu * 1.9, 1 - fv)
        if 0.80 < d < 1.06: return (1.0, 0.56, 0.10)
        return (0.46, 0.012, 0.045) if d <= 0.80 else (0.10, 0.02, 0.16)
    warnai(o, w) if len(o.data.vertices) == n_ * nr else print('verteks', len(o.data.vertices), n_ * nr)
    for i in range(16, 164, 7):   # sirip punggung
        p = N_[i]; d = (N_[i + 1] - N_[i - 1]).normalized(); a1 = -d.cross(Vector((0, 1, 0))).normalized(); r = tb(i / 180); c = p + a1 * r * 0.9; e = c + a1 * 13 - d * 7; pipa([tuple(c - d * 2), tuple((c + e) / 2 + d * 1.2), tuple(e)], [3.4, 2.4, 0.15], 'emasP' if i % 2 else 'emas', 8)
    for i in (40, 76, 112, 146):   # gelang emas bertatah
        p = N_[i]; d = (N_[i + 1] - N_[i - 1]).normalized(); a1 = d.cross(Vector((0, 1, 0))).normalized(); a2 = a1.cross(d).normalized(); r = tb(i / 180) + 1.2
        for q in (-2.6, 2.6): pipa([tuple(p + d * q + a1 * r * math.cos(t) + a2 * r * 0.88 * math.sin(t)) for t in [k / 30 * TAU for k in range(31)]], [1.5] * 31, 'emasP', 8)
        bola(tuple(p - a2 * r * 0.95 if a2.y > 0 else p + a2 * r * 0.95), 4.0, 'rubi', (1, 0.7, 1))
    K = Vector((-20, -14, 168)); S = 1.12; f = lambda x, y, z: tuple(K + Vector((-x, y, z)) * S)   # kepala menghadap ke kiri gambar
    lebur([bola(f(0, 0, 4), 14 * S, 'emas', (1.1, 0.85, 0.95)), bola(f(13, 0, 4), 9.5 * S, 'emas', (1.35, 0.85, 0.72)), bola(f(26, 0, 5.5), 6.6 * S, 'emas', (1.15, 0.95, 0.85)), pipa([f(-6, 0, 13), f(6, 0, 12.5), f(16, 0, 9), f(26, 0, 11)], [5 * S, 5 * S, 4 * S, 3 * S], 'emas', 12), bola(f(30, -3.5, 9), 3.0 * S, 'emas'), bola(f(30, 3.5, 9), 3.0 * S, 'emas')], 0.6, 'emas')
    lebur([pipa([f(2, 0, -8), f(14, 0, -13), f(25, 0, -12.5), f(31, 0, -8.5)], [7.5 * S, 5.4 * S, 4.0 * S, 2.4 * S], 'emas', 14), bola(f(2, 0, -5), 8 * S, 'emas')], 0.6, 'emas'); pipa([f(4, 0, -4), f(15, 0, -7.5), f(25, 0, -8), f(33, 0, -5), f(40, 0, -8)], [4.0 * S, 3.2 * S, 2.0 * S, 1.3 * S, 0.3 * S], 'merah', 10)
    for yy in (-1, 1):
        for x, z, h in ((30, 1.5, 9), (24, 0, 5), (18.5, -0.4, 4.4), (13, -0.8, 4)): kerucut(f(x, yy * 4.6, z), f(x + 1, yy * 4.8, z - h), 1.9 * S, 0.1, 'gadingG', 8)
        for x, z, h in ((28.5, -8, 7), (22, -9, 4), (16, -9, 3.6)): kerucut(f(x, yy * 3.4, z), f(x + 0.6, yy * 3.6, z + h), 1.6 * S, 0.1, 'gadingG', 8)
        bola(f(7.5, yy * 9.0, 9), 4.3 * S, 'hitamG', (1.1, 0.6, 0.85)); bola(f(8.2, yy * 10.6, 9), 3.1 * S, 'nyala', (1.1, 0.5, 0.75)); bola(f(8.8, yy * 12.0, 9), 1.0 * S, 'hitamG', (0.6, 0.4, 1.8)); pipa([f(-2, yy * 9, 15), f(6, yy * 10.5, 14.4), f(14, yy * 8, 10.4)], [1.2 * S, 2.4 * S, 0.6 * S], 'emasP', 8)
    for k in range(6): daun(K.x + (10 + 2 * k) * S, K.z + (-9 + 6.5 * k) * S, math.radians(-38 + 24 * k), (24 + 4 * (k % 2)) * S, -16, ('emas', 'emasP')[k % 2], 2.5, 0.9)   # surai
    bola(f(-8, -11, 1), 5.6 * S, 'rubi', (1, 0.6, 1)); pipa([tuple(Vector(f(-8, -11.5, 1)) + Vector((7.4 * math.cos(a), 0, 7.4 * math.sin(a)))) for a in [k / 24 * TAU for k in range(25)]], [1.4] * 25, 'emasP', 8)
    # mahkota bertingkat
    for j, (h, r) in enumerate(((16, 12.5), (22, 10.5), (28.5, 8.0), (34.5, 5.6), (40, 3.4))): c = Vector(f(-3, 0, h)); pipa([tuple(c + Vector((r * math.cos(a), r * 0.8 * math.sin(a), 0))) for a in [k / 30 * TAU for k in range(31)]], [2.5 - 0.25 * j] * 31, 'emas' if j % 2 == 0 else 'emasP', 10); bola(tuple(c), r * 0.95, 'merah' if j % 2 == 0 else 'emas', (1, 0.8, 0.5)); [daun(c.x + s * r * 0.9, c.z, math.pi / 2 - s * 0.7, 9 - j, c.y - 6, 'emasP', 1.2, s) for s in (-1, 1)]
    kerucut(f(-3, 0, 42), f(-3, 0, 58), 2.4 * S, 0.1, 'emasP', 10); bola(f(-3, 0, 44), 3.4 * S, 'rubi'); [bola(f(-3 + q, -10.5, 18.5), 2.3, 'rubi' if q == 0 else 'mutiara') for q in (-7, 0, 7)]
    satu('naga', -72, 76, -6, 240, 2.5, kaki_emas(40, 3))

def kaki_emas(tinggi, benih):   # bagian bawah larut menjadi cahaya emas
    def f(im):
        from PIL import Image
        a = np.asarray(im).astype(float); h, w = a.shape[:2]; n = riuh(w, h, (60, 40), benih); y = np.arange(h)[:, None]; d = (h - y) / (tinggi * 2.5); k = np.clip((d - 0.10 - 0.8 * n) * 2.6 + 0.6, 0, 1); p = np.clip(1.25 - d * 1.1, 0, 0.7)[..., None]; a[..., :3] = a[..., :3] * (1 - p) + np.array([255, 208, 120]) * p; a[..., 3] *= k; return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')
    return f

# ---------------- Tangan dalang ----------------
def tangan():   # tangan kanan raksasa dari cahaya malam, jari menjuntai memegang benang
    panggung(tepi=((0.72, 0.60, 1.0), (1.0, 0.62, 0.90), (1.0, 0.70, 0.30))); M['malam'] = mat('malam', (0.045, 0.022, 0.20), 0.0, 0.30, pancar=(0.13, 0.05, 0.46), kuat=0.42, noda=False)
    h = [pipa([(26, 12, 178), (14, 8, 140), (4, 3, 108)], [21, 17, 13.5], 'malam', 26), bola((0, 0, 92), 18, 'malam', (1.18, 0.62, 1.15)), bola((-3, -1, 78), 17, 'malam', (1.2, 0.58, 0.8)), bola((14, -2, 90), 11, 'malam', (0.9, 0.8, 1.3))]; ujung = []
    jari = [[(-17, -1, 76), (-24, -9, 58), (-29, -11, 38), (-30, -7, 20)], [(-7, -2, 72), (-10, -12, 50), (-12, -14, 28), (-12, -9, 8)], [(4, -2, 72), (5, -11, 50), (5, -14, 30), (4, -10, 12)], [(14, -1, 76), (19, -8, 58), (22, -11, 42), (22, -8, 27)], [(18, -4, 96), (32, -12, 84), (40, -16, 68), (40, -15, 52)]]
    for i, p in enumerate(jari): q = halus(p, 18); r0 = (6.0, 6.6, 6.5, 5.6, 6.6)[i]; h.append(pipa(q, [r0 * (1 - 0.30 * k / 18 + 0.07 * math.cos(k / 18 * TAU * 2)) for k in range(19)], 'malam', 16)); h.append(bola(q[-1], r0 * 0.72, 'malam')); ujung.append((q[-1], Vector(q[-1]) - Vector(q[-3])))
    lebur(h, 0.8, 'malam')
    for i, (p, d) in enumerate(ujung):   # kuku emas penari
        d = d.normalized(); p = Vector(p); e = p + d * 21 + Vector((-4 if i < 4 else 3, 2, 3)); pipa(halus([tuple(p - d * 5), tuple(p + d * 5), tuple(p + d * 13), tuple(e)], 10), [5.2, 5.2, 4.8, 4.2, 3.6, 2.9, 2.3, 1.7, 1.1, 0.6, 0.15], 'emas', 12); pipa([tuple(p - d * 5.5), tuple(p - d * 3.5)], [6.0, 6.0], 'emasP', 14); bola(tuple(p - d * 4.5 + Vector((0, -5.6, 0))), 1.9, 'rubi')
        q = halus(jari[i], 18)[6]; q2 = halus(jari[i], 18)[7]; pipa([q, q2], [(6.0, 6.6, 6.5, 5.6, 6.6)[i] + 1.0] * 2, 'emasP', 14); bola((q[0], q[1] - 6.6, q[2] - 1), 2.5, 'rubi', (1, 0.7, 1))
    for k, (u, r, m, t) in enumerate(((0.05, 15.2, 'emas', 2.6), (0.13, 15.6, 'merah', 2.2), (0.21, 16.0, 'emas', 2.8), (0.33, 17.2, 'emasP', 1.6), (0.60, 19.6, 'emas', 3.0), (0.68, 20.2, 'nila', 2.4), (0.76, 20.8, 'emas', 3.0))):   # gelang
        a, b, c = Vector((4, 3, 108)), Vector((14, 8, 140)), Vector((26, 12, 178)); v = u * 2; p = a.lerp(b, v) if v < 1 else b.lerp(c, v - 1); d = ((b - a) if v < 1 else (c - b)).normalized(); e1 = d.cross(Vector((0, 1, 0))).normalized(); e2 = e1.cross(d).normalized(); pipa([tuple(p + e1 * r * math.cos(x) + e2 * r * math.sin(x)) for x in [j / 36 * TAU for j in range(37)]], [t] * 37, m, 10)
        if k in (2, 4, 6): [bola(tuple(p + e1 * (r + 1.5) * math.cos(x) + e2 * (r + 1.5) * math.sin(x)), 2.3, 'rubi' if j % 2 else 'mutiara') for j, x in enumerate([-math.pi + i * math.pi / 8 for i in range(9)])]
    ulir(0, 92, 10.5, 0, 1, -13, 'emas', 1.1, 1.5, 'rubi'); [daun(0 + 9 * math.cos(a), 92 + 9 * math.sin(a), a, 9, -11.5, 'emasP', 1.1, 0.6) for a in [k / 6 * TAU for k in range(6)]]
    def bintang(im):
        from PIL import Image
        a = np.asarray(im).astype(float); H_, W_ = a.shape[:2]; r, gg, b = a[..., 0], a[..., 1], a[..., 2]; biru = np.clip((b - r * 1.05) / 40, 0, 1) * (a[..., 3] > 200); n = riuh(W_, H_, (90, 90), 5, False); neb = np.clip((n - 0.5) * 4, 0, 1)[..., None]; a[..., :3] += biru[..., None] * neb * np.array([90, 30, 80]); g_ = np.random.default_rng(3)
        for _ in range(420):
            x, y = g_.integers(2, W_ - 2), g_.integers(2, H_ - 2)
            if biru[y, x] > 0.5: k = g_.uniform(0.4, 1); a[y, x, :3] = 255; a[y - 1:y + 2, x - 1:x + 2, :3] += 110 * k
        y = np.arange(H_)[:, None] / H_; a[..., 3] *= np.clip(y * 7, 0, 1); return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')   # lengan memudar ke langit
    satu('tangan', -50, 60, -16, 188, 2.6, bintang)

# ---------------- Haluan makara ----------------
def makara():
    panggung(); h = [bola((0, 0, 30), 14, 'emas', (1.15, 0.85, 1)), bola((12, 0, 27), 10, 'emas', (1.3, 0.85, 0.8)), pipa([(-16, 0, 6), (-10, 0, 18), (0, 0, 28)], [10, 12, 12], 'emas', 18), pipa([(4, 0, 18), (18, 0, 13), (28, 0, 15)], [7, 5, 2.6], 'emas', 14)]
    h.append(pipa(halus([(18, 0, 30), (30, 0, 33), (38, 0, 46), (34, 0, 60), (24, 0, 62), (22, 0, 54)], 24), [8.2 - 5.4 * (k / 24) for k in range(25)], 'emas', 16)); lebur(h, 0.55, 'emas')   # belalai terangkat
    q = halus([(18, 0, 30), (30, 0, 33), (38, 0, 46), (34, 0, 60), (24, 0, 62), (22, 0, 54)], 24)
    for k in range(3, 22, 3): a, b = Vector(q[k]), Vector(q[k + 1]); pipa([tuple(a), tuple(b)], [8.9 - 5.4 * (k / 24)] * 2, 'emasP', 14)
    bola((27, -1, 54), 5.6, 'nyala'); pipa([(8, 0, 20), (18, 0, 18), (27, 0, 19), (33, 0, 15)], [4, 3.2, 2, 0.4], 'merah', 10)
    for y in (-1, 1):
        pipa(halus([(18, y * 6, 23), (28, y * 8, 21), (35, y * 8, 27), (37, y * 7, 36)], 12), [2.8 * (1 - (k / 12) ** 1.7) + 0.12 for k in range(13)], 'gadingG', 10); [kerucut((x, y * 4.5, 22), (x + 1, y * 4.7, 17.5), 1.5, 0.1, 'gadingG', 8) for x in (13, 17, 21)]; bola((7, y * 10.6, 35), 4.0, 'hitamG', (1.1, 0.6, 0.9)); bola((7.8, y * 12.0, 35), 2.9, 'nyala', (1.1, 0.5, 0.8)); bola((8.4, y * 13.2, 35), 0.9, 'hitamG', (0.6, 0.4, 1.8)); pipa([(-1, y * 10, 40), (7, y * 11.5, 40.4), (14, y * 9, 36.5)], [1.0, 2.3, 0.5], 'emasP', 8)
    for k in range(6): daun(-8 + 1.5 * k, 14 + 7.5 * k, math.radians(188 - 21 * k), 20 + 4 * (k % 2), -6, ('emas', 'emasP')[k % 2], 2.3, -0.9)
    ulir(-4, 22, 7.5, 0.5, -1, -12.5, 'emasP', 1.1, 1.5, 'rubi'); pipa([(-10, -9, 45), (-2, -11, 47.5), (7, -9, 46)], [1.6, 1.8, 1.2], 'emasP', 8); [daun(-6 + 6 * k, 46, math.radians(112 - 14 * k), 15 - 2 * abs(k - 1), -4, 'emas', 2.0, 0.3) for k in range(3)]; bola((0, -9, 48), 3.0, 'rubi')
    for k in range(4): p = Vector((-22 - 7 * k, 0, 2 - 5 * k)); ulir(p.x + 4, p.z + 5, 8 - k, 1.0, 1, -4, 'emas', 1.5, 1.4, 'rubi')
    satu('makara', -58, 52, -22, 74, 3.4)

# ---------------- Blencong ----------------
def blencong():   # lampu perunggu bersayap yang menerangi layar wayang; api digambar di kanvas
    panggung(); pipa([(0, 0, 96), (0, 0, 52)], [1.1, 1.1], 'emasK', 8); [lingkar(3.0, 0.9, 'emasP', 0, 20, 0, 92 - 8 * k) for k in range(5)]
    lebur([bola((0, 0, 28), 16, 'emas', (1.25, 1, 0.62)), bola((0, 0, 36), 10, 'emas', (1.1, 1, 0.7)), pipa([(0, -8, 26), (0, -20, 26), (0, -28, 31)], [7, 6, 5], 'emas', 14)], 0.5, 'emas'); pipa([(19.5 * math.cos(a), 15 * math.sin(a), 30) for a in [k / 40 * TAU for k in range(41)]], [1.5] * 41, 'emasP', 8)
    for s in (-1, 1):
        for k in range(6): daun(s * (13 + 1.5 * k), 30 + 2.5 * k, (0 if s > 0 else math.pi) + s * (0.05 + 0.23 * k), 30 - 2.4 * k, -2 + k * 0.6, ('emas', 'emasP')[k % 2], 2.3, s * 0.9)
    bola((0, -2, 50), 7, 'emas', (1, 0.9, 1.1)); kerucut((0, -8, 49), (0, -17, 46), 2.2, 0.2, 'emasP', 10); [bola((s * 3.4, -7, 52), 1.5, 'nyala') for s in (-1, 1)]; [daun(0, 56, math.radians(90 + 24 * k), 12 - abs(k) * 2, 0, 'emasP', 1.6, 0.2 * k) for k in (-2, -1, 0, 1, 2)]
    for k, x in enumerate((-16, -8, 0, 8, 16)): L = 14 - 3 * abs(k - 2); pipa([(x, -8, 19), (x, -8, 19 - L)], [0.6, 0.6], 'emasP', 6); bola((x, -8, 18 - L), 2.3, 'rubi' if k % 2 == 0 else 'mutiara')
    satu('blencong', -50, 50, -4, 98, 2.6)

# ---------------- Medali GM ----------------
def medali():
    panggung(); bola((0, 2, 0), 40, 'merah', (1, 0.14, 1)); lingkar(40, 3.4, 'emas', -1, 90); lingkar(34.5, 1.3, 'emasP', -4, 90); [bola((37.4 * math.cos(a), -3.4, 37.4 * math.sin(a)), 1.5, 'mutiara') for a in [k / 36 * TAU for k in range(36)]]
    huruf('GM', 0.5, -12, -2.0, 40, 'emasH', 2.6, bevel=0.06); pipa([(-20, -6, -19.5), (0, -7, -21), (20, -6, -19.5)], [0.5, 1.3, 0.5], 'emasP', 8); [daun(s * 3, -24, (0 if s > 0 else math.pi) - s * 0.25, 13, -7, 'emasP', 1.0, s) for s in (-1, 1)]; bola((0, -7, -24.5), 2.4, 'rubi')
    for s in (-1, 1):   # sayap lidah api
        for k in range(8): a = math.radians(-34 + 13.5 * k); pj = 34 + 16 * math.sin(k / 7 * math.pi * 0.9); daun(s * 41 * math.cos(a), 41 * math.sin(a), a if s > 0 else math.pi - a, pj, 3 + 0.4 * k, ('emas', 'emasP')[k % 2], 3.0, s * 0.8)
    for k in range(-3, 4): daun(7.5 * k, 40 - abs(k) * 2.2, math.radians(90 - 11 * k), (38 - 7 * abs(k)), -2 + abs(k), ('emas', 'emasP')[k % 2], 3.0, -0.3 * k)
    bola((0, -5, 46), 5.6, 'rubi', (1, 0.8, 1.2)); lingkar(7.2, 1.5, 'emasP', -6, 30, 0, 46); [daun(s * 6, -40, math.radians(-90 + s * 28), 17, -1, 'emas', 2.4, -s) for s in (-1, 1)]; kerucut((0, -1, -41), (0, -1, -62), 4.0, 0.2, 'emasP', 10)
    satu('medali', -94, 94, -66, 84, 2.5)

# ---------------- Abdi dalang: wayang golek kecil yang mengibaskan gunungan ----------------
def abdi():
    for f in daftar(list(range(12))):
        panggung(tepi=((1.0, 0.86, 0.62), (0.72, 0.52, 1.0), (1.0, 0.62, 0.28))); ph = f / 12 * TAU; g = 0.9 * math.sin(ph * 2); W2 = lambda n, w, k=0.5, s=0.10: M.__setitem__(n, mat(n, w, 0, k, pancar=w, kuat=s, noda=False)); W2('kayuG', (0.66, 0.36, 0.17), 0.35, 0.14); W2('hijauG', (0.02, 0.24, 0.16)); W2('putihG', (0.94, 0.92, 0.86), 0.5, 0.2)
        # sarung poleng
        rows = [[((13 + 3.5 * math.sin(v * 2.2)) * math.cos(a), (11 + 3 * math.sin(v * 2.2)) * math.sin(a), 1 + 20 * v) for a in [k / 48 * TAU for k in range(48)]] for v in [i / 24 for i in range(25)]]; o = jala(rows, 'cat'); beri_warna(o, lambda c: ((0.90, 0.88, 0.82) if (math.floor(math.atan2(c.y, c.x) * 3.2) + math.floor(c.z / 4.2)) % 2 else (0.02, 0.016, 0.024)))
        bola((0, -1, 24 + g * 0.5), 14.5, 'kayuG', (1.02, 0.92, 0.88)); pipa([(15.2 * math.cos(a), 13 * math.sin(a), 20.5) for a in [k / 40 * TAU for k in range(41)]], [2.3] * 41, 'merah', 8); bola((0, -13.4, 20.5), 3.3, 'emasP'); bola((0, -14.0, 27 + g * 0.5), 1.0, 'hitamG')
        [bola((s * 7, -6, 1.8), 5.0, 'kayuG', (1.1, 1.4, 0.6)) for s in (-1, 1)]
        K = Vector((1.5 * math.sin(ph), -1, 48 + g)); lebur([bola(tuple(K), 14.5, 'kayuG', (1.06, 0.95, 0.98)), bola(tuple(K + Vector((0, -6, -6))), 10, 'kayuG', (1.2, 0.8, 0.75))], 0.5, 'kayuG'); bola(tuple(K + Vector((0, -15.5, -1.5))), 3.6, 'kayuG', (1.1, 0.9, 0.9))
        for s in (-1, 1):
            kd = f == 7; bola(tuple(K + Vector((s * 6.0, -12.6, 3.5))), 3.1, 'hitamG', (1, 0.45, 0.25 if kd else 1.15)); (None if kd else bola(tuple(K + Vector((s * 6.0 + 1.0, -14.2, 4.8))), 1.0, 'putihG')); pipa([tuple(K + Vector((s * 3, -13.4, 8.2))), tuple(K + Vector((s * 6.4, -13.6, 9.6))), tuple(K + Vector((s * 10, -11.6, 8.4)))], [0.5, 1.0, 0.4], 'putihG', 8); bola(tuple(K + Vector((s * 10.0, -10.8, -3.6))), 2.6, 'merah', (1, 0.4, 0.7)); bola(tuple(K + Vector((s * 15.2, 0, 0))), 3.8, 'kayuG', (0.6, 0.8, 1.1)); bola(tuple(K + Vector((s * 16.5, -2, -4.5))), 1.9, 'emasP')
        pipa([tuple(K + Vector((x, -14.2 + abs(x) * 0.25, -7.5 + 0.05 * x * x))) for x in (-6, -3, 0, 3, 6)], [0.7, 1.2, 1.4, 1.2, 0.7], 'merah', 8); bola(tuple(K + Vector((0, 2.5, 4.5))), 14.8, 'hijauG', (1.06, 0.92, 0.88)); pipa([tuple(K + Vector((15.0 * math.cos(a), 13.2 * math.sin(a), 6.2 + 2.2 * (math.sin(a) < 0) * abs(math.sin(a))))) for a in [k / 40 * TAU for k in range(41)]], [2.1] * 41, 'emas', 8); bola(tuple(K + Vector((0, -13.2, 9.8))), 2.6, 'rubi'); [daun(K.x - 4 + 4 * k, K.z + 16, math.radians(118 - 28 * k), 11, 2, 'emasP', 1.7, 0.4 * (k - 1)) for k in range(3)]
        # tangan kanan gambar mengibaskan gunungan; kiri gambar memberi hormat
        a = 0.42 * math.sin(ph); q = Vector((25 + 2 * math.sin(ph), -10, 36 + 2 * math.cos(ph * 2))); pipa(halus([(12, -5, 32), (20, -8, 27), tuple(q)], 8), [4.2, 4.1, 4.0, 3.8, 3.6, 3.4, 3.2, 3.0, 2.9], 'kayuG', 12); bola(tuple(q), 3.9, 'kayuG'); U = Vector((math.sin(a), 0, math.cos(a))); V = Vector((math.cos(a), 0, -math.sin(a)))
        pipa([tuple(q - U * 9), tuple(q + U * 40)], [1.1, 0.6], 'emasK', 8); tt = [(w_, h_) for h_, w_ in ((6, 5), (12, 10.5), (19, 11), (27, 7.5), (35, 3), (42, 0.3))]; pg = halus([(-w_, 0, h_) for w_, h_ in tt] + [(w_, 0, h_) for w_, h_ in tt[::-1]] + [(-5, 0, 6)], 44); pt = [tuple(q + V * x + U * z + Vector((0, -2, 0))) for x, _, z in pg]; pipa(pt, [1.35] * len(pt), 'emasP', 8); o = jala([[tuple(q + V * (x * k_) + U * (22 + (z - 22) * k_) + Vector((0, -1, 0))) for x, _, z in pg] for k_ in (0.05, 0.5, 1.0)], 'merah', tebal=0.4); pipa([tuple(q + U * 8 + Vector((0, -3, 0))), tuple(q + U * 36 + Vector((0, -3, 0)))], [1.2, 0.5], 'emas', 8); [pipa([tuple(q + U * h_ + Vector((0, -3, 0))), tuple(q + U * (h_ + 4) + V * s * w_ + Vector((0, -3, 0)))], [0.9, 0.4], 'emas', 6) for h_, w_ in ((12, 7), (18, 7), (24, 5)) for s in (-1, 1)]
        l = Vector((-9, -16, 33 + 1.2 * math.sin(ph * 2))); pipa(halus([(-12, -5, 32), (-20, -11, 26), tuple(l)], 8), [4.2, 4.1, 4.0, 3.8, 3.6, 3.4, 3.2, 3.0, 2.9], 'kayuG', 12); bola(tuple(l), 3.8, 'kayuG'); [pipa([(s * 20, -9.5, 26.0), (s * 21, -9.7, 26.8)], [5.0, 5.0], 'emasP', 12) for s in (-1,)]
        miringkan(-0.06, 0.08); simpan('abdi', f, -34, 50, -4, 88, 4.0)
    if not UJI: rangkai('abdi', 12, 4)

# ---------------- Wayang dunia: isi laut Marantau sebagai wayang kecil ----------------
def keping(luar, lubang, m='emasD', tebal=1.0):
    c = bpy.data.curves.new('k', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = tebal; c.bevel_depth = 0.55; c.bevel_resolution = 2
    for p in [luar] + lubang: sp = c.splines.new('POLY'); sp.points.add(len(p) - 1); [setattr(sp.points[i], 'co', (x, y, 0, 1)) for i, (x, y) in enumerate(p)]; sp.use_cyclic_u = True
    o = bpy.data.objects.new('k', c); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, 0); c.materials.append(M[m]); return o
def mulus(p, n=70): q = halus([(x, 0, y) for x, y in p + [p[0]]], n)[:-1]; return [(x, z) for x, _, z in q]
def bulat(x, y, r, ry=None, n=16): return [(x + r * math.cos(k / n * TAU), y + (ry or r) * math.sin(k / n * TAU)) for k in range(n)]
def bulir(x, y, a, L, w): c, s = math.cos(a), math.sin(a); return [(x + c * u - s * v, y + s * u + c * v) for u, v in ((0, 0), (L * 0.3, w), (L * 0.7, w * 0.8), (L, 0), (L * 0.7, -w * 0.8), (L * 0.3, -w))]
def dunia():
    def kapal(): keping([(-26, 8), (-20, -2), (-10, -8), (14, -8), (22, -2), (30, 10), (16, 4), (-14, 4)], [bulat(-10 + 8 * k, -1.5, 1.9) for k in range(4)]); keping(mulus([(-14, 8), (-19, 24), (-13, 42), (2, 44), (-1, 26), (1, 8)], 40), [bulir(-9, 12 + 9 * k, 0.15, 9, 2) for k in range(3)], 'emasH'); keping(mulus([(5, 8), (3, 24), (6, 37), (20, 32), (21, 18), (17, 8)], 40), [bulir(7, 13 + 8 * k, 0.1, 8, 1.8) for k in range(2)], 'emasH'); pipa([(-4, 0, 4), (-4, 0, 50)], [1, 0.6], 'emas', 6)
    def pelikan(): keping(mulus([(-30, 14), (-16, 20), (-4, 16), (4, 24), (14, 26), (20, 22), (38, 14), (22, 13), (15, 14), (12, 4), (2, -2), (-12, 0), (-22, 6)], 90), [bulat(15, 21.5, 1.5), bulir(-4, 6, 2.9, 10, 1.6), bulir(6, 6, 2.7, 9, 1.6)]); keping(mulus([(-8, 14), (-14, 32), (-26, 46), (-6, 42), (6, 30), (8, 16)], 60), [bulir(-6 + 4 * k, 19, 2.0 - 0.1 * k, 15 - 3 * k, 1.4) for k in range(3)], 'emasH')
    def ikan(): keping(mulus([(30, 16), (14, 29), (-8, 27), (-20, 18), (-34, 30), (-30, 15), (-34, 0), (-20, 11), (-8, 4), (14, 4)], 90), [bulat(19, 19, 2.0), *[bulir(8 - 9 * k, 15.5 + d, math.pi, 7, 1.5) for k in range(3) for d in (-5, 0, 5)]]); keping(mulus([(6, 27), (0, 40), (-14, 36), (-8, 27)], 30), [bulir(-2, 29, 1.9, 7, 1.2)], 'emasH')
    def paus(): keping(mulus([(34, 14), (26, 27), (4, 32), (-14, 24), (-26, 22), (-32, 34), (-42, 38), (-37, 26), (-46, 20), (-32, 18), (-20, 8), (4, 0), (26, 3)], 100), [bulat(22, 17, 1.8), *[bulir(18 - 8 * k, 7 - 0.4 * k, 2.95, 7, 1.0) for k in range(4)], *[bulir(8 - 10 * k, 23 - 1.5 * k, 3.1, 7, 1.5) for k in range(2)]]); [pipa(halus([(20, 0, 30), (20 + s * 2, 0, 38), (20 + s * 9, 0, 42), (20 + s * 11, 0, 36)], 8), [1.2 - 0.1 * k for k in range(9)], 'emasH', 6) for s in (-1, 1)]
    def penyu(): keping(mulus([(-20, 8), (-16, 22), (0, 29), (16, 22), (20, 9), (0, 4)], 60), [bulat(0, 16, 4, 4.4, 6), *[bulat(9.5 * math.cos(a), 16 + 7 * math.sin(a), 2.5, 2.2, 6) for a in [k / 6 * TAU for k in range(6)]]]); keping(mulus([(18, 12), (26, 22), (36, 20), (34, 12), (26, 9)], 30), [bulat(30, 16.5, 1.3)], 'emasH'); keping(mulus([(10, 6), (20, -2), (12, -10), (4, 4)], 24), [], 'emasH'); keping(mulus([(-8, 5), (-16, -6), (-24, -6), (-16, 7)], 24), [], 'emasH')
    def pulau(): keping(mulus([(-30, 0), (-18, 9), (0, 12), (20, 8), (32, 0), (16, -6), (-14, -6)], 60), [bulir(-16 + 12 * k, 2, 0, 8, 1.6) for k in range(3)]); pipa(halus([(2, 0, 10), (5, 0, 24), (2, 0, 38)], 10), [2.2 - 0.1 * k for k in range(11)], 'emas', 8); [daun(2, 38, math.radians(a), 19, 0, 'emasH', 1.9, k) for a, k in ((10, 1.1), (48, 0.8), (95, 0.2), (135, -0.8), (172, -1.1))]; [bola((2 + q, -1, 36.5), 2.0, 'emas') for q in (-2, 2)]; keping([(-20, 9), (-20, 17), (-25, 17), (-14, 27), (-14, 23), (-9, 27), (-4, 17), (-8, 17), (-8, 9)], [bulat(-14, 14, 1.8)], 'emasH')
    from PIL import Image
    L = []
    for i, fn in enumerate((kapal, pelikan, ikan, paus, penyu, pulau)):
        panggung(); fn(); pipa([(0, 1, 0), (0, 1, -26)], [0.9, 0.5], 'gadingG', 6); simpan('dunia%d' % i, 0, -48, 48, -28, 54, 2.0); p = os.path.join(OUT, 'dunia%d_00.webp' % i); L.append(Image.open(p).convert('RGBA')); os.remove(p)
    c = Image.new('RGBA', (sum(x.width for x in L), L[0].height)); [c.paste(x, (i * L[0].width, 0)) for i, x in enumerate(L)]; c.save(os.path.join(OUT, 'dunia.webp'), quality=88, method=6, alpha_quality=92); print('tersimpan dunia', c.size)

# ---------------- Tekstur semesta ----------------
def semesta():
    from PIL import Image, ImageFilter
    S = 640; yy, xx = np.mgrid[0:S, 0:S] / (S / 2) - 1; d = np.hypot(xx, yy); th = np.arctan2(yy, xx); n1 = riuh(S, S, (260, 260), 21, False); n2 = riuh(S, S, (90, 90), 22, False); n3 = riuh(S, S, (34, 34), 23, False)
    ln = 0.5 + 0.5 * np.cos(2 * th - 7.5 * d ** 0.72 * 2.0 + 3.2 * (n1 - 0.5)); k = np.clip(ln ** 2.0 * (1.1 - d * 0.62) * (0.55 + 0.9 * n2), 0, 1); inti = np.exp(-(d / 0.20) ** 2)
    c = np.array([14, 8, 44]) * np.ones((S, S, 1)); c = c + k[..., None] * np.array([150, 62, 190]) + (np.clip((n2 - 0.48) * 4, 0, 1) * k)[..., None] * np.array([90, 20, 20]) + (np.clip((n1 - 0.52) * 4, 0, 1) * (0.25 + k))[..., None] * np.array([10, 90, 130]) + inti[..., None] * np.array([255, 196, 120]) + (k ** 2.2 * np.clip(1 - d, 0, 1))[..., None] * np.array([150, 110, 70]); c *= (1 - 0.55 * np.clip((n3 - 0.56) * 5, 0, 1) * k)[..., None]
    g_ = np.random.default_rng(8); bt = np.zeros((S, S))
    for _ in range(1500): x, y = g_.integers(1, S - 1, 2); bt[y, x] = max(bt[y, x], g_.uniform(0.25, 1) ** 2)
    sb = np.asarray(Image.fromarray((bt * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.7))) / 255.0 * 2.2
    for _ in range(46):
        x, y = g_.integers(8, S - 8, 2); r = g_.uniform(3, 8)
        yy2, xx2 = np.mgrid[-8:9, -8:9]; sb[y - 8:y + 9, x - 8:x + 9][:17, :17] += (np.exp(-np.hypot(xx2, yy2) / 1.1) + np.exp(-np.abs(xx2) / (r * 0.5)) * np.exp(-np.abs(yy2) * 2) * 0.7 + np.exp(-np.abs(yy2) / (r * 0.5)) * np.exp(-np.abs(xx2) * 2) * 0.7)[:sb[y - 8:y + 9, x - 8:x + 9].shape[0], :sb[y - 8:y + 9, x - 8:x + 9].shape[1]]
    c = c + sb[..., None] * np.array([255, 244, 226]); a = np.clip((1.0 - d) * 12, 0, 1); Image.fromarray(np.dstack([c, a * 255]).clip(0, 255).astype('uint8'), 'RGBA').save(os.path.join(OUT, 'semesta.webp'), quality=84, method=6); print('tersimpan semesta', os.path.getsize(os.path.join(OUT, 'semesta.webp')))

SEMUA_D = {k: globals()[k] for k in ('gunungan', 'cakra', 'naga', 'tangan', 'makara', 'blencong', 'medali', 'abdi', 'dunia', 'semesta') if k in globals()}
for n_ in [a for a in sys.argv[1:] if a in SEMUA_D] or SEMUA_D: SEMUA_D[n_]()
