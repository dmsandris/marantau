# Set Raja Samudra: raja laut, takhta kerang dan karang, ombak bergulung, kuda ombak, lambang trisula, kerang buritan, gurita bermahkota, serta tekstur air dan gelembung.
# Semua rancangan sendiri. Butuh: pip install bpy numpy pillow.
# Pakai: python3 tools/render-samudra.py [raja takhta ombak kuda trisula kerang gurita air]  -> web/gambar/samudra/*.webp   (UJI=1: ke /tmp/md/sm)
import os, sys, math, random
import numpy as np

_DIR = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_DIR, 'render-osiris.py')).read().split('# ---------------- Raja Osiris')[0])
OUT = '/tmp/md/sm' if UJI else os.path.join(_DIR, '..', 'web', 'gambar', 'samudra')
os.makedirs(OUT, exist_ok=True); _lembar_asli.__globals__['OUT'] = OUT

def laut(tepi=((0.62, 0.94, 1.0), (0.48, 0.50, 1.0), (0.22, 0.70, 0.78)), tanah=(0.03, 0.15, 0.22)):
    bahan(tepi, tanah)
    def W(n, w, kasar=0.5, sinar=0.05, logam=0.0): M[n] = mat(n, w, logam, kasar, pancar=w, kuat=sinar, noda=False)
    W('kulitL', (0.030, 0.175, 0.270), 0.28, 0.10); W('kulitLg', (0.012, 0.075, 0.130), 0.4, 0.04); W('buih', (0.66, 0.88, 0.92), 0.30, 0.16); W('buih2', (0.22, 0.60, 0.74), 0.25, 0.10); W('buih3', (0.045, 0.27, 0.46), 0.22, 0.06)
    W('mutiara', (0.90, 0.86, 0.90), 0.07, 0.20); W('koralM', (0.78, 0.075, 0.045), 0.42, 0.14); W('koralP', (0.92, 0.28, 0.24), 0.45, 0.12); W('biruT', (0.008, 0.035, 0.150), 0.24, 0.06); W('kudaM', (0.50, 0.74, 0.80), 0.26, 0.08); W('ungu', (0.20, 0.10, 0.42), 0.35, 0.10)
    M['cahayaA'] = mat('cahayaA', (0, 0.05, 0.08), 0, 0.5, pancar=(0.25, 0.95, 1.0), kuat=4.0); M['cahayaM'] = mat('cahayaM', (0.35, 0.55, 0.65), 0, 0.2, pancar=(0.45, 0.80, 0.95), kuat=0.75)

def kaki_air(tinggi, benih):   # bagian bawah melebur menjadi air dan buih
    def f(im):
        from PIL import Image
        a = np.asarray(im).astype(float); h, w = a.shape[:2]; n = riuh(w, h, (70, 30), benih); y = np.arange(h)[:, None]; d = (h - y) / tinggi; k = np.clip((d - 0.15 - 0.85 * n) * 3.0 + 0.6, 0, 1); p = np.clip(1.5 - d * 1.15, 0, 0.82)[..., None]
        bb = np.clip((n - 0.5) * 5, 0, 1)[..., None]; air = np.array([44, 142, 184]) * (1 - bb) + np.array([226, 248, 255]) * bb; a[..., :3] = a[..., :3] * (1 - p) + air * p; a[..., 3] *= k; return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')
    return f

def warnai(o, f):   # warna per titik dengan indeks
    at = o.data.color_attributes.get('w') or o.data.color_attributes.new('w', 'FLOAT_COLOR', 'POINT')
    for i in range(len(at.data)): at.data[i].color = (*f(i), 1)

def kerang_kipas(c, R, a0, a1, rusuk, warna, y=0.0, dalam=12, lengkung=20, mutiara=True, nr=40, pelipit='emasO', tebalrusuk=1.0):
    """Kipas kerang: rusuk memancar, tepi bergelombang. warna(r, v) -> rgb; v = 0 tengah rusuk, 1 alur."""
    na = rusuk * 14; rows = []
    def titik(r, a): v = abs(math.sin((a - a0) / (a1 - a0) * math.pi * rusuk)); tp = 0.93 + 0.07 * v ** 0.6; return (c[0] + R * r * tp * math.cos(a), y + lengkung * r * r - dalam * r * v ** 0.7, c[1] + R * r * tp * math.sin(a))
    rows = [[titik(0.04 + 0.96 * i / nr, a0 + (a1 - a0) * k / na) for k in range(na + 1)] for i in range(nr + 1)]; o = jala(rows, 'cat', tebal=1.0)
    warnai(o, lambda i: warna(0.04 + 0.96 * (i // (na + 1)) / nr, 1 - abs(math.sin((i % (na + 1)) / na * math.pi * rusuk)))) if len(o.data.vertices) == (nr + 1) * (na + 1) else None
    for k in range(rusuk + 1): a = a0 + (a1 - a0) * k / rusuk; pipa([tuple(Vector(titik(q, a)) + Vector((0, -0.8, 0))) for q in (0.06, 0.3, 0.55, 0.8, 1.0)], [0.5 * tebalrusuk, 0.9 * tebalrusuk, 1.2 * tebalrusuk, 1.5 * tebalrusuk, 1.7 * tebalrusuk], pelipit, 8)
    pipa([tuple(Vector(titik(1.0, a0 + (a1 - a0) * k / (rusuk * 8))) + Vector((0, -0.6, 0))) for k in range(rusuk * 8 + 1)], [1.3 * tebalrusuk] * (rusuk * 8 + 1), pelipit, 8)
    if mutiara:
        for k in range(rusuk): p = Vector(titik(1.0, a0 + (a1 - a0) * (k + 0.5) / rusuk)); d = (p - Vector((c[0], p.y, c[1]))).normalized(); bola(tuple(p + d * 2.6 * tebalrusuk), 3.1 * tebalrusuk, 'mutiara')

def karang(p, d, pj, r, tingkat, m, ujung='mutiara', rng=None, sebar=0.62):   # karang bercabang
    p = Vector(p); d = Vector(d).normalized(); q = p + d * pj; t_ = (p + q) / 2 + Vector((rng.uniform(-1, 1), 0, rng.uniform(-0.5, 0.5))) * pj * 0.10; pipa([tuple(p), tuple(t_), tuple(q)], [r, r * 0.86, r * 0.74], m, 10); bola(tuple(q), r * 0.78, m)
    if tingkat <= 0: bola(tuple(q + d * r * 0.7), r * 1.02, ujung if rng.random() < 0.5 else m); return
    for s in ((-1, 1) if rng.random() < 0.72 else (-1, 0, 1)): a = s * sebar * rng.uniform(0.7, 1.2); karang(q, (d.x * math.cos(a) - d.z * math.sin(a), d.y * 0.6 + rng.uniform(-0.2, 0.2), d.x * math.sin(a) + d.z * math.cos(a)), pj * rng.uniform(0.62, 0.82), r * 0.72, tingkat - 1, m, ujung, rng, sebar)

def helai(pts, r, m, n=18, sisi=10):   # untaian air/janggut: mulus, menebal lalu meruncing
    V = [np.array(p, float) for p in pts]; L = len(V) - 1; out = []
    for i in range(n + 1):
        t = i / n * L; k = min(L - 1, int(t)); u = t - k; p0, p1, p2, p3 = V[max(0, k - 1)], V[k], V[k + 1], V[min(L, k + 2)]; out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)))
    pipa(out, [max(0.12, r * (0.72 + 0.5 * math.sin(min(1, i / n * 1.7) * math.pi * 0.5)) * (1 - (i / n) ** 2.6)) for i in range(n + 1)], m, sisi)

def trisula(x, y, z0, z1, k=1.0):
    belang([(x, y, z0), (x, y, z1)], 2.3 * k, ('emasO', 'biruT', 'emasO', 'toska'), 26); H = z1
    for q, m, r in ((0, 'emasO', 4.2), (4, 'mutiara', 4.8), (8, 'emasO', 3.9)): bola((x, y, H + q * k), r * k, m, (1, 1, 0.7 if m == 'emasO' else 1))
    for s in (-1, 1):
        pipa([(x, y, H + 9 * k), (x + s * 8 * k, y, H + 9.5 * k), (x + s * 14.5 * k, y, H + 16 * k), (x + s * 14.5 * k, y, H + 28 * k), (x + s * 12.6 * k, y, H + 39 * k)], [2.6 * k, 2.6 * k, 2.4 * k, 2.0 * k, 0.15 * k], 'emasO', 12); kerucut((x + s * 15.5 * k, y, H + 30 * k), (x + s * 21 * k, y, H + 24 * k), 2.0 * k, 0.1, 'emasO', 10)
        pipa([(x + s * 4 * k, y, H + 11 * k), (x + s * 8.4 * k, y, H + 15 * k), (x + s * 6.4 * k, y, H + 20 * k), (x + s * 3.8 * k, y, H + 17.5 * k)], [1.1 * k, 1.1 * k, 0.8 * k, 0.3 * k], 'emasO', 8)
    pipa([(x, y, H + 9 * k), (x, y, H + 30 * k), (x, y, H + 50 * k)], [2.9 * k, 2.3 * k, 0.15 * k], 'emasO', 12); [kerucut((x + s * 1.4 * k, y, H + 36 * k), (x + s * 7 * k, y, H + 29 * k), 2.0 * k, 0.1, 'emasO', 10) for s in (-1, 1)]; bola((x, y - 2.4 * k, H + 16 * k), 2.7 * k, 'cahayaA')

# ---------------- Raja Samudra ----------------
def raja():
    laut(); rng = random.Random(11)
    prof = [(0, 37, 22), (20, 37, 23), (45, 42, 25), (70, 52, 29), (90, 60, 31), (104, 62, 28), (114, 56, 23), (121, 41, 18), (127, 22, 14), (132, 15, 12)]; Z = [q[0] for q in prof]
    WX = lambda z: float(np.interp(z, Z, [q[1] for q in prof])); WY = lambda z: float(np.interp(z, Z, [q[2] for q in prof]))
    muka = lambda x, z, l=0.0: -(WY(z) + 1.2 + l) * math.sqrt(max(0.02, 1 - (x / (WX(z) + 2)) ** 2))
    o = jala([[(WX(z) * math.cos(a), WY(z) * math.sin(a), z) for a in [k / 220 * TAU for k in range(420)]] for z in np.linspace(0, 132, 320)], 'cat')
    def sisik(c):   # zirah sisik ikan
        v = c.z / 8.4; b = math.floor(v); u = (c.x / 9.6 + 0.5 * (b % 2)); fu = u - math.floor(u) - 0.5; fv = v - b; d = math.hypot(fu * 1.85, fv - 1.0); tp = 0.86 < d < 1.02; k = (0.50 + 0.65 * fv) if d <= 0.86 else 0.34
        if tp: return (0.62, 0.36, 0.08)
        return tuple(q * k for q in (campur((0.01, 0.20, 0.32), (0.02, 0.44, 0.44), c.z / 110)))
    beri_warna(o, sisik)
    # jubah
    rows = []
    for i in range(26): v = i / 25; w_ = 58 + 44 * v ** 0.8; rows.append([(w_ * (k / 24), 17 + 4 * math.cos(k * 1.15) + 10 * v, 116 - 116 * v - 9 * abs(k / 24) ** 2 * (1 - v)) for k in range(-24, 25)])
    o = jala(rows, 'cat', tebal=1.2); warnai(o, lambda i: EM if abs(i % 49 - 24) > 22 else (0.05 + 0.06 * (0.5 + 0.5 * math.cos((i % 49 - 24) * 1.15)), 0.018, 0.16 + 0.12 * (0.5 + 0.5 * math.cos((i % 49 - 24) * 1.15)))) if len(o.data.vertices) == 26 * 49 else None
    # kalung kerang dan mutiara
    for br, (r_, m, rb) in enumerate(((25, 'emasO', 1.5), (30, 'mutiara', 2.3), (35.5, 'emasO', 1.3))):
        pts = [(r_ * 1.5 * math.cos(a), 0, 122 + r_ * 1.25 * math.sin(a)) for a in [math.radians(-172 + 164 * k / 34) for k in range(35)]]; pts = [(x, muka(x, min(126, z), 2.0), z) for x, _, z in pts]
        if m == 'mutiara': [bola(p, rb, m) for p in pts]
        else: pipa(pts, [rb] * 35, m, 8)
    kerang_kipas((0, 74), 17, math.radians(18), math.radians(162), 7, lambda r, v: campur((0.95, 0.80, 0.70), (0.80, 0.22, 0.20), r), muka(0, 82, 4), 2.5, 1, False, 14, 'emasO', 0.55); bola((0, muka(0, 76, 7.5), 76), 5.4, 'mutiara'); pipa([(-11, muka(0, 72, 5), 73), (0, muka(0, 70, 7), 69.5), (11, muka(0, 72, 5), 73)], [1.4, 2.2, 1.4], 'emasO', 10)
    pipa([(x, muka(x, 14, 1.5), 14 + 2.5 * (x / 40) ** 2) for x in range(-38, 39, 4)], [3.2] * 20, 'emasO', 10); [bola((x, muka(x, 14, 4), 14 + 2.5 * (x / 40) ** 2), 2.3, ('mutiara', 'koralM')[(x // 8) % 2]) for x in range(-32, 33, 8)]
    # lengan: kanan gambar memegang trisula, kiri gambar mengangkat bola air
    for s in (-1, 1):
        bh, sk, kp = (s * 58, 0, 103), ((s * 83, -15, 66) if s > 0 else (-85, -16, 72)), ((88, -35, 98) if s > 0 else (-84, -36, 110))
        pipa([(s * 50, -1, 108), bh, tuple((Vector(bh) + Vector(sk)) / 2 + Vector((s * 3, -2, 0))), sk], [13, 13.5, 11.6, 9.0], 'kulitL', 22); pipa([sk, tuple((Vector(sk) + Vector(kp)) / 2 + Vector((s * 1.5, -3, 0))), kp], [9.2, 9.0, 5.6], 'kulitL', 22); bola(sk, 9.2, 'kulitL')
        for u, m in ((0.50, 'emasO'), (0.62, 'biruT'), (0.74, 'biruT'), (0.86, 'emasO')): c = Vector(sk).lerp(Vector(kp), u) + Vector((s * 0.8, -1.6, 0)); d = (Vector(kp) - Vector(sk)).normalized(); pipa([tuple(c - d * 2.4), tuple(c + d * 2.4)], [9.6 - u * 3.0] * 2, m, 20)
        for k in range(3): c = Vector(sk).lerp(Vector(kp), 0.56 + k * 0.12); kerucut(tuple(c + Vector((s * 6, -2, 0))), tuple(c + Vector((s * 15 - k * s, 0, -7))), 3.0, 0.1, 'toska', 8)   # sirip lengan
        fk = lambda r, v: campur((1.0, 0.82, 0.66), (0.86, 0.34, 0.34), r / 0.5) if r < 0.5 else campur((0.86, 0.34, 0.34), (0.05, 0.42, 0.54), (r - 0.5) / 0.5)
        for j, (R_, dy) in enumerate(((36, -4), (26, -12))): kerang_kipas((s * (40 + j * 3), 96 + j * 3), R_, math.radians(-38 if s > 0 else 84), math.radians(96 if s > 0 else 218), 8 - j, fk, dy, 3.5, -5, j == 0, 20, 'emasO', 0.62)
        bola((s * 43, -20, 99), 4.6, 'mutiara'); bola(kp, 6.3, 'kulitL', (1.0, 0.9, 1.05))
        if s > 0:
            for k in range(4): z = kp[2] - 5 + k * 3.3; pipa([(kp[0] + 5.2, kp[1] + 2, z), (kp[0] + 1, kp[1] - 7.5, z + 0.5), (kp[0] - 4.6, kp[1] - 3, z + 0.4)], [1.9, 1.95, 1.4], 'kulitL', 10)
        else:
            for k, a in enumerate((-1.0, -0.35, 0.35, 1.0)): pipa([kp, (kp[0] + 7.5 * math.sin(a), kp[1] - 4 * math.cos(a), kp[2] + 6), (kp[0] + 11 * math.sin(a), kp[1] - 6 * math.cos(a), kp[2] + 12)], [2.6, 1.9, 1.2], 'kulitL', 10)
            bola((kp[0], kp[1] - 1, kp[2] + 24), 12.5, 'cahayaM'); bola((kp[0], kp[1] - 1, kp[2] + 24), 13.6, 'buih2', (1, 0.3, 1))
            for j in range(3): pipa([(kp[0] + (17 + j * 2.5) * math.cos(a), kp[1] - 1 + 15 * math.sin(a), kp[2] + 24 + 7 * math.sin(a + j * 2.1)) for a in [k / 30 * TAU for k in range(26)]], [0.4 + 1.5 * math.sin(k / 25 * math.pi) for k in range(26)], ('buih', 'buih2', 'buih')[j], 8)
    trisula(88, -40, -4, 196, 1.06)
    # leher, kepala
    pipa([(0, 0, 116), (0, -1, 132), (0, -4, 142)], [17, 13.5, 13], 'kulitL', 24)
    KZ = 158; h = [bola((0, -5, KZ + 3), 20, 'kulitL', (0.96, 0.95, 1.06)), bola((0, -9, KZ - 9), 15.6, 'kulitL', (1.02, 0.86, 0.95)), bola((0, -14.5, KZ - 16.5), 7.6, 'kulitL', (1.25, 0.9, 0.8))]
    for s in (-1, 1): h += [bola((s * 10.4, -14.0, KZ - 4.5), 6.8, 'kulitL', (1, 0.8, 0.9)), pipa([(s * 2.0, -23.4, KZ + 6.0), (s * 8.5, -22.6, KZ + 8.4), (s * 15.4, -16.5, KZ + 7.4)], [2.9, 3.0, 1.6], 'kulitL', 10)]
    h += [pipa([(0, -22.4, KZ + 7), (0, -26.2, KZ), (0, -28.0, KZ - 5.0)], [2.5, 2.9, 3.8], 'kulitL', 12), bola((-3.3, -24.6, KZ - 5.4), 2.5, 'kulitL'), bola((3.3, -24.6, KZ - 5.4), 2.5, 'kulitL')]
    lebur(h, 0.5, 'kulitL')
    for s in (-1, 1):
        bola((s * 8.2, -19.4, KZ + 1.9), 4.7, 'hitamO', (1.15, 0.42, 0.52)); bola((s * 8.2, -20.9, KZ + 1.9), 3.6, 'cahayaA', (1.08, 0.34, 0.40)); bola((s * 7.9, -22.0, KZ + 2.0), 1.0, 'hitamO', (0.9, 0.4, 1.0))
        for k in range(3): helai([(s * (2.0 + k), -25.5 + k * 0.6, KZ + 6.8 + k * 1.2), (s * 8.8, -24.8 + k * 0.5, KZ + 10.0 + k * 1.3), (s * 15.5, -18.5, KZ + 9.6 + k * 1.6), (s * 22, -12, KZ + 12 + k * 2.4)], 1.7, 'buih', 12, 8)   # alis
        for k in range(5):   # kumis bergulung
            e = k * 2.4; helai([(s * 1.2, -27.4, KZ - 9.4 - k * 0.9), (s * 8.5, -27.0, KZ - 11.0 - k * 1.5), (s * (17 + e * 0.5), -22.5, KZ - 16 - e), (s * (24 + e), -19, KZ - 13 - e), (s * (25 + e), -18, KZ - 6 - e), (s * (21 + e), -18, KZ - 6.4 - e)], 2.5 - k * 0.16, ('buih', 'buih', 'buih2', 'buih', 'buih2')[k], 20)
        for k in range(10):   # rambut mengalir ke bahu
            q = k / 9; e = rng.uniform(-3, 3); helai([(s * (15 + 5 * q), -8 + 12 * q, KZ + 12 - 4 * q), (s * (25 + 5 * q), -9 + 10 * q, KZ - 2), (s * (27 + 12 * q), -12 + 10 * q, KZ - 22 + e), (s * (38 + 14 * q), -14 + 10 * q, KZ - 38 + e), (s * (44 + 17 * q), -16 + 10 * q, KZ - 52 - 10 * (1 - q) + e), (s * (54 + 15 * q), -16 + 8 * q, KZ - 50 + e * 1.4)], 3.4, ('buih', 'buih2', 'buih', 'buih3', 'buih2')[k % 5], 24)
        # sirip telinga
        rows = [[(s * (19 + 21 * r * math.cos(a)), -4 + 5 * r + 1.3 * abs(math.sin(a * 7)) * r, KZ + 4 + 21 * r * math.sin(a) * (0.93 + 0.07 * abs(math.sin(a * 7)))) for a in [-0.75 + 1.9 * k / 30 for k in range(31)]] for r in [0.1 + 0.9 * i / 8 for i in range(9)]]; o = jala(rows, 'cat', tebal=0.6); beri_warna(o, lambda c, s=s: campur((0.02, 0.34, 0.44), (0.55, 0.85, 0.80), min(1, math.hypot(abs(c.x) - 19, c.z - KZ - 4) / 21) ** 2))
        for k in range(6): a = -0.75 + 1.9 * k / 5; pipa([(s * 19, -6, KZ + 4), (s * (19 + 24 * math.cos(a)), -1, KZ + 4 + 24 * math.sin(a))], [1.2, 0.35], 'emasO', 8)
    for k in range(31):   # janggut: gulungan ombak
        q = k / 30 * 2 - 1; aq = abs(q); pj = (76 - 44 * aq ** 1.5) * rng.uniform(0.86, 1.08); x0 = 17 * q; y0 = -24 + 11 * aq ** 2; g_ = rng.choice((-1, 1)); z0 = KZ - 14 + 8 * aq ** 2
        helai([(x0, y0, z0), (x0 * 1.25 + g_ * 1.5, y0 - 7, z0 - pj * 0.25), (x0 * 1.55 - g_ * 3.5, y0 - 10, z0 - pj * 0.52), (x0 * 1.8 + g_ * 4.0, y0 - 11, z0 - pj * 0.78), (x0 * 1.9 + g_ * 1.0, y0 - 11, z0 - pj), (x0 * 1.9 - g_ * 5.5, y0 - 11, z0 - pj * 1.01), (x0 * 1.9 - g_ * 6.5, y0 - 11, z0 - pj * 0.92)], 3.7 - 0.9 * aq, ('buih', 'buih2', 'buih', 'buih', 'buih3', 'buih2')[k % 6], 30)
    pipa([(-5.0, -24.6, KZ - 12.4), (0, -27.0, KZ - 12.0), (5.0, -24.6, KZ - 12.4)], [0.6, 1.5, 0.6], 'kulitLg', 10)
    for k in (-1, 0, 1): bola((k * 7.0, -37.5, KZ - 44 - 9 * (k == 0)), 2.5, 'mutiara'); pipa([(k * 7.0 - 3, -36.5, KZ - 42.5 - 9 * (k == 0)), (k * 7.0 + 3, -36.5, KZ - 42.5 - 9 * (k == 0))], [1.6, 1.6], 'emasO', 8)
    # mahkota karang
    B = KZ + 13
    for r_, rb, m, dz in ((21.0, 2.7, 'emasO', 0), (21.6, 1.5, 'biruT', 0), (21.2, 1.7, 'emasO', 6.5)): pipa([(r_ * math.cos(a), -4 + r_ * 0.96 * math.sin(a), B + dz + 2.0 * math.cos(a) ** 2) for a in [k / 48 * TAU for k in range(49)]], [rb] * 49, m, 10)
    for k in range(13): a = math.radians(-172 + 164 * k / 12); bola((22.4 * math.cos(a), -4 + 21.4 * math.sin(a), B + 3.3 + 2 * math.cos(a) ** 2), 1.9, 'mutiara')
    for k in range(9):
        a = math.radians(-176 + 172 * k / 8); tgh = 1 - abs(k - 4) / 4; karang((20 * math.cos(a), -4 + 19 * math.sin(a), B + 7), (0.62 * math.cos(a), 0.10 * math.sin(a), 1.0), 13 + 11 * tgh, 3.1 + 0.7 * tgh, 2 if tgh > 0.2 else 1, 'koralM' if k % 2 == 0 else 'koralP', 'mutiara', rng, 0.46)
    for k in range(5): a = math.radians(20 + 140 * k / 4); karang((17 * math.cos(a), 4 + 10 * math.sin(a), B + 7), (0.5 * math.cos(a), 0.2, 1.0), 19, 2.8, 2, 'koralP', 'mutiara', rng, 0.5)
    kerang_kipas((0, B + 2), 15.5, math.radians(20), math.radians(160), 7, lambda r, v: campur((1.0, 0.86, 0.66), (0.12, 0.52, 0.60), r), -28, 2.2, 1, False, 14, 'emasO', 0.5); bola((0, -31.5, B + 5.4), 5.0, 'mutiara')
    satu('raja', -112, 118, 0, 252, 2.9, kaki_air(92, 5))

# ---------------- Takhta: kipas kerang raksasa dan karang ----------------
def takhta():
    laut(); rng = random.Random(4)
    def w(r, v):
        q = campur((0.95, 0.70, 0.52), (0.86, 0.42, 0.46), r / 0.35) if r < 0.35 else campur((0.86, 0.42, 0.46), (0.42, 0.34, 0.66), (r - 0.35) / 0.3) if r < 0.65 else campur((0.42, 0.34, 0.66), (0.03, 0.42, 0.52), (r - 0.65) / 0.35)
        b = 0.86 + 0.14 * math.cos(r * 46); return tuple(x * b * (1 - 0.42 * v) for x in q)
    kerang_kipas((0, 140), 138, math.radians(-16), math.radians(196), 15, w, 42, 13, 20, True, 60, 'emasO', 1.5)
    for s in (-1, 1):
        for j, (x, z, n, m) in enumerate(((112, 0, 3, 'koralM'), (142, 0, 3, 'koralP'), (92, 0, 2, 'ungu'), (164, 0, 2, 'koralM'))): karang((s * x, -6 + j * 8, z - 4), (s * 0.10, 0, 1), 34 - j * 4, 6.0 - j * 0.6, n, m, 'mutiara', rng, 0.55)
        for x, H in ((126, 66), (154, 44), (104, 46)):   # karang tabung bermulut emas
            for d in range(3): xx = s * (x + d * 6.5 - 6); hh = H * (1 - 0.2 * d); pipa([(xx, -16 - d * 3, -4), (xx + s * 1.5, -16 - d * 3, hh * 0.5), (xx, -16 - d * 3, hh)], [4.2, 3.8, 4.8], ('toska', 'buih2', 'ungu')[d], 14); pipa([(xx, -16 - d * 3, hh - 0.6), (xx, -16 - d * 3, hh + 1.2)], [5.3, 5.3], 'emasO', 14); bola((xx, -16 - d * 3, hh + 1.6), 3.6, 'cahayaA', (1, 1, 0.5))
    for i in range(46): x = rng.uniform(-176, 176); bola((x, rng.uniform(-22, 30), rng.uniform(-4, 10) * (1 - abs(x) / 260)), rng.uniform(7, 15), ('biruT', 'buih3', 'ungu')[i % 3], (1.3, 1, 0.75))
    satu('takhta', -186, 186, 0, 290, 2.1, kaki_air(54, 9))

# ---------------- Ombak bergulung ----------------
def ombak():
    laut(); rng = random.Random(6); C = np.array((24.0, 74.0)); W_ = ('buih3', 'biruT', 'buih3', 'buih2', 'buih3', 'buih2', 'buih3', 'buih2', 'buih', 'buih2', 'buih')
    for i in range(17):
        q = i / 16; r = 50 - 33 * q; kd = [(C[0] - r - 46 * (1 - q) ** 1.1 - 6, 0), (C[0] - r - 18 * (1 - q), C[1] * 0.42), (C[0] - r, C[1] * 0.86)]
        for k in range(1, 11): a = math.pi - k / 10 * (3.5 + 0.9 * q); rr = r * (1 - 0.30 * k / 10); kd.append((C[0] + rr * math.cos(a) * 1.12 + 1.6 * k * (1 - q), C[1] + rr * math.sin(a)))
        helai([(x, -9 + 14 * abs(q - 0.5) + rng.uniform(-1.5, 1.5), z) for x, z in kd], 6.4 - 2.0 * q, W_[i % 11], 54, 12)
        if i < 7:   # cakar buih di bibir ombak
            x, z = kd[-1]; x2, z2 = kd[-3]
            for j in range(4): px, pz = x + (x2 - x) * j / 3, z + (z2 - z) * j / 3; bola((px + rng.uniform(-3, 4), -13 + rng.uniform(-3, 3), pz + rng.uniform(-3, 3)), rng.uniform(3.0, 5.4), 'buih'); helai([(px, -12, pz), (px + 7, -13, pz - 4), (px + 9 + rng.uniform(0, 5), -13, pz - 11 - rng.uniform(0, 6))], 2.1, 'buih', 8, 8)
    for i in range(60): a = rng.uniform(-0.6, 2.2); r = rng.uniform(44, 66); bola((C[0] + r * math.cos(a) * 1.15, rng.uniform(-14, 8), C[1] + r * math.sin(a)), rng.uniform(0.9, 2.8), 'buih')
    satu('ombak', -84, 106, 0, 146, 3.0, kaki_air(70, 13))

# ---------------- Haluan kuda ombak ----------------
def kuda():
    laut(); rng = random.Random(3)
    lebur([pipa([(-20, 0, -14), (-9, 0, -8), (0, 0, 4), (4, 0, 18), (7, 0, 30), (11, 0, 37)], [7.5, 9.0, 9.4, 7.8, 6.2, 5.4], 'kudaM', 22), bola((12, 0, 38), 6.3, 'kudaM', (1.1, 0.82, 1)), pipa([(13, 0, 38), (21, 0, 34), (29, 0, 27.5), (33.5, 0, 23.5)], [5.4, 4.2, 3.3, 3.2], 'kudaM', 18), bola((15, 0, 32.5), 5.0, 'kudaM', (1.1, 0.8, 1)), bola((33, 0, 22.8), 3.5, 'kudaM', (1, 0.9, 0.95)), pipa([(20, 0, 29), (28, 0, 23.0), (31.5, 0, 20.0)], [3.2, 2.5, 2.0], 'kudaM', 14)], 0.42, 'kudaM')
    for s in (-1, 1):
        bola((17.4, s * 4.5, 38.0), 2.3, 'hitamO', (1.25, 0.55, 0.9)); bola((17.9, s * 5.4, 38.0), 1.25, 'cahayaA', (1.2, 0.5, 0.9)); pipa([(13.6, s * 5.0, 41.2), (17.6, s * 5.3, 40.8), (21.4, s * 3.8, 37.8)], [0.7, 1.2, 0.5], 'kudaM', 8); bola((34.6, s * 2.5, 24.2), 0.95, 'kulitLg', (1.2, 0.6, 0.8))
        pipa([(9, s * 3.2, 42), (8, s * 4.6, 49), (11, s * 4.2, 54)], [2.1, 2.4, 0.2], 'toska', 10)
        pipa([(33, s * 3.6, 25.4), (24, s * 4.6, 31.4), (13, s * 6.0, 35), (7, s * 6.2, 40)], [0.65] * 4, 'emasO', 8); pipa([(23.5, s * 4.3, 36), (24.5, s * 4.6, 31), (22, s * 3.6, 26.6)], [0.8] * 3, 'emasO', 8); bola((24, s * 4.9, 31.6), 1.5, 'mutiara')
    for i in range(12):   # surai sirip: selaput bertulang emas
        q = i / 11; p = Vector((9 - 9 * q - 3 * math.sin(q * 3), 0, 45 - 52 * q)); a = math.radians(112 + 62 * q); d = Vector((math.cos(a), 0, math.sin(a))); pj = 17 + 7 * math.sin(q * 3.1)
        helai([tuple(p), tuple(p + d * pj * 0.5 + Vector((0, 0, 2))), tuple(p + d * pj + Vector((-3, 0, -2)))], 2.6, ('buih', 'buih2', 'buih3')[i % 3], 12); pipa([tuple(p + Vector((0, -2, 0))), tuple(p + d * pj * 0.92 + Vector((-1, -1, 0)))], [0.8, 0.2], 'emasO', 6)
    for k in range(6):   # kaki ombak bergulung menutup haluan
        y = -9 + k * 3.6; helai([(-27, y * 0.4, -13 - k * 0.5), (-12, y, -17), (3, y, -12), (10, y, -2), (4, y, 4), (-2, y, -1), (1, y, -5)], 3.4, ('buih', 'buih2', 'buih3', 'buih2', 'buih', 'buih3')[k], 24)
    pipa([(-3.6 + 9.6 * math.cos(a) * 0.9 + 6, 9.0 * math.sin(a), 10 - 4.5 * math.cos(a)) for a in [k / 28 * TAU for k in range(29)]], [1.3] * 29, 'emasO', 8); bola((11.5, 0, 6.4), 3.2, 'koralM', (0.7, 1, 1)); [bola((3 + 8.4 * math.cos(a), 9.4 * math.sin(a), 8 - 4 * math.cos(a)), 1.3, 'mutiara') for a in (-2.2, -1.6, -1.0, -0.5)]
    miringkan(-0.38, 0.06); satu('kuda', -36, 42, -24, 60, 6.6)

def lambang_trisula():
    laut(); rng = random.Random(8)
    kerang_kipas((0, -6), 30, math.radians(4), math.radians(176), 11, lambda r, v: campur((1.0, 0.82, 0.62), (0.05, 0.46, 0.58), r ** 0.8), 4, 4, 4, True, 30, 'emasO', 0.72)
    trisula(0, -6, -34, -6, 0.86); bola((0, -9, -6), 7.2, 'mutiara'); pipa([(8.4 * math.cos(a), -9, -6 + 8.4 * math.sin(a)) for a in [k / 32 * TAU for k in range(33)]], [1.4] * 33, 'emasO', 10)
    for s in (-1, 1):
        for k in range(4): e = k * 2.3; helai([(s * 5, -7 + k, -12 - e * 0.5), (s * 17, -7 + k, -20 - e * 0.9), (s * (32 - e * 0.2), -7 + k, -20 - e * 0.7), (s * (43 - e), -7 + k, -10), (s * (41 - e), -7 + k, 1 - e), (s * (32 - e * 0.3), -7 + k, 3 - e), (s * (27 + e * 0.2), -7 + k, -4), (s * 31, -7 + k, -9 + e * 0.3)], 2.5 - k * 0.2, ('buih', 'buih2', 'buih3', 'buih')[k], 40)
    satu('trisula', -52, 52, -42, 44, 6.4)

def kerang():
    laut(); rng = random.Random(9); f = lambda r, v: campur((1.0, 0.80, 0.68), (0.55, 0.36, 0.70), r) if r < 0.7 else campur((0.55, 0.36, 0.70), (0.03, 0.40, 0.52), (r - 0.7) / 0.3)
    kerang_kipas((0, 14), 42, math.radians(-4), math.radians(184), 11, f, 9, 5, -4, True, 34, 'emasO', 0.8)
    rows = [[((8 + 25 * r) * math.cos(a) * (1 + 0.05 * abs(math.sin(a * 5))), (6 + 15 * r) * math.sin(a), 2 - 12 * (1 - r) ** 1.4 + 5 * r) for a in [k / 80 * TAU for k in range(80)]] for r in [i / 10 for i in range(11)]]; o = jala(rows, 'cat', tutup=True, tebal=1.0); beri_warna(o, lambda c: campur((0.03, 0.30, 0.42), (0.85, 0.60, 0.58), (c.z + 10) / 17))
    pipa([((33) * math.cos(a) * (1 + 0.05 * abs(math.sin(a * 5))), 21 * math.sin(a), 7.2) for a in [k / 60 * TAU for k in range(61)]], [1.5] * 61, 'emasO', 8); bola((0, -4, 16), 11.0, 'cahayaM'); bola((0, -4, 16), 11.4, 'mutiara', (1, 0.5, 1))
    for k in range(7): a = math.radians(200 + 140 * k / 6); bola((30 * math.cos(a), 19 * math.sin(a), 2), 2.2, 'mutiara')
    for s in (-1, 1): karang((s * 27, 6, 2), (s * 0.3, 0, 1), 13, 2.9, 2, 'koralM', 'mutiara', rng, 0.55)
    miringkan(0.30, 0.16); satu('kerang', -48, 48, -14, 64, 5.0)

# ---------------- Gurita bermahkota ----------------
def gurita():
    for f in daftar(list(range(12))):
        laut(tepi=((0.75, 0.95, 1.0), (0.85, 0.45, 1.0), (0.25, 0.60, 0.75))); ph = f / 12 * TAU; n_ = 1 + 0.03 * math.sin(ph); g = 1.2 * math.sin(ph)
        def W(n, w, kasar=0.5, sinar=0.05): M[n] = mat(n, w, 0, kasar, pancar=w, kuat=sinar, noda=False)
        W('gur', (0.62, 0.085, 0.20), 0.28, 0.12); W('gur2', (0.90, 0.42, 0.44), 0.35, 0.12); W('gur3', (0.34, 0.03, 0.16), 0.35, 0.05)
        lebur([bola((-4, 1, 37 + g), 14.5, 'gur', (0.98 / n_, 0.92, 1.10 * n_)), bola((-8, 3, 45 + g), 11.5, 'gur', (1, 0.95, 1.05)), bola((0, -1, 24 + g * 0.6), 12.0, 'gur', (1.12, 1.0, 0.85)), pipa([(-13, 0, 18), (0, 0, 14), (13, 0, 18)], [8, 9, 8], 'gur', 16)], 0.5, 'gur')
        for i in range(9): a = i * 2.4; bola((-6 + 11 * math.cos(a) * 0.8, -9.5 + abs(math.cos(a)) * 3.5, 44 + g + 8.5 * math.sin(a)), 1.1 + 0.9 * (i % 3) * 0.5, 'gur3', (1, 0.5, 1))
        for s in (-1, 1): bola((s * 7.2, -11.2, 26 + g * 0.6), 5.6, 'putihM', (1, 0.55, 1.08)); bola((s * 7.2 + 0.9, -14.0, 26.3 + g * 0.6), 3.3, 'hitamO', (1, 0.5, 1.15)); bola((s * 7.2 + 2.0, -15.4, 28.0 + g * 0.6), 1.15, 'putihM', (1, 0.5, 1)); pipa([(s * 7.2 - 5.6, -11.5, 29 + g * 0.6), (s * 7.2, -13.2, 32.2 + g * 0.6), (s * 7.2 + 5.6, -11.5, 29 + g * 0.6)], [1.2, 1.9, 1.2], 'gur', 8)
        pipa([(-3.2, -13.4, 19.4 + g * 0.5), (0, -14.2, 18.0 + g * 0.5), (3.2, -13.4, 19.4 + g * 0.5)], [0.5, 0.75, 0.5], 'gur3', 8)
        for i in range(6):   # lengan di dek
            a = math.radians(188 + i * 33); x, y = math.cos(a), math.sin(a) * 0.8; w = 2.6 * math.sin(ph + i * 1.3); pts = [(9 * x, 6 * y, 15), (18 * x, 11 * y, 8), (26 * x + w, 15 * y, 2.6), (34 * x + w * 1.6, 17 * y, 3.0 + abs(w)), (38 * x + w * 2, 17 * y, 8 + w), (34 * x + w * 2, 17 * y, 11 + w)]; helai(pts, 4.6, 'gur', 24, 12)
            for j in range(4): q = 1 + j; bola((pts[q][0] * 0.97, pts[q][1] - 2.4, pts[q][2] - 1.4), 1.25 - 0.18 * j, 'gur2', (1, 0.6, 1))
        for s in (-1, 1):   # dua lengan melempar mutiara
            w = 3.2 * math.sin(ph * 2 + (0 if s < 0 else math.pi)); helai([(s * 10, -4, 20), (s * 23, -7, 20), (s * 31, -8, 30 + w), (s * 30, -8, 40 + w), (s * 25.5, -8, 42.5 + w)], 3.9, 'gur', 22, 12); [bola((s * (24 + 3.2 * j), -10.6, 24 + 6 * j + w * 0.6), 1.1, 'gur2', (1, 0.6, 1)) for j in range(3)]
        for k in range(3): u = (f / 12 + k / 3) % 1; x = -26 + 52 * (u / 0.62) if u < 0.62 else 26 - 52 * ((u - 0.62) / 0.38); z = 45 + (74 * (u / 0.62) * (1 - u / 0.62) * 1.25 if u < 0.62 else 10 * math.sin((u - 0.62) / 0.38 * math.pi)); bola((x, -9, z), 3.4, 'mutiara')
        c = Vector((-8.5, 2, 57 + g * 1.1)); pipa([tuple(c + Vector((7.4 * math.cos(a), 6.6 * math.sin(a), 0))) for a in [k / 28 * TAU for k in range(29)]], [1.4] * 29, 'emasO', 8)
        for k in range(8): a = k / 8 * TAU; p = c + Vector((7.4 * math.cos(a), 6.6 * math.sin(a), 0.6)); kerucut(tuple(p), tuple(p + Vector((1.6 * math.cos(a), 1.4 * math.sin(a), 7.4 if k % 2 == 0 else 5))), 1.9, 0.15, 'emasO', 8); bola(tuple(p + Vector((1.7 * math.cos(a), 1.5 * math.sin(a), 8 if k % 2 == 0 else 5.6))), 1.1, 'mutiara' if k % 2 else 'koralM')
        miringkan(-0.10, 0.10); simpan('gurita', f, -46, 46, -4, 76, 4.4)
    if not UJI: rangkai('gurita', 12, 4)

# ---------------- Tekstur air ----------------
def air():
    from PIL import Image, ImageFilter
    simpan_ = lambda a, n, q=84: (Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA').save(os.path.join(OUT, n + '.webp'), quality=q, method=6, alpha_quality=88), print('tersimpan', n, os.path.getsize(os.path.join(OUT, n + '.webp'))))
    def warna(t): t = t[..., None]; return np.where(t < 0.5, np.array([10, 62, 128]) * (1 - t * 2) + np.array([48, 178, 224]) * t * 2, np.array([48, 178, 224]) * (2 - t * 2) + np.array([244, 254, 255]) * (t * 2 - 1))
    W, H = 1024, 256; n1 = riuh(W, H, (520, 50), 1); n2 = riuh(W, H, (180, 26), 2); y = np.linspace(0, 1, H)[:, None]; gel = riuh(W, 8, (340, 8), 7)[3] * 70; idx = (np.arange(H)[:, None] + gel[None, :]).astype(int) % H; n1 = np.take_along_axis(n1, idx, 0); n2 = np.take_along_axis(n2, idx, 0)
    grs = np.abs(np.sin((n1 * 3.1 + n2 * 1.1) * math.pi * 2.2)); cah = np.asarray(Image.fromarray((np.clip(1 - grs * 1.7, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.6))) / 255.0; a = np.clip((n1 * 0.6 + n2 * 0.4 - 0.30) * 3.8, 0, 1) * (np.sin(y * np.pi) ** 0.7); t = np.clip(0.30 + (n2 - 0.5) * 1.1 + cah * 0.75, 0, 1); simpan_(np.dstack([warna(t), np.clip(a * (0.72 + 0.5 * cah), 0, 1) * 255]), 'air')
    W, H = 256, 512; v1 = riuh(H, W, (190, 22), 11).T; v2 = riuh(H, W, (70, 12), 12).T; v3 = riuh(H, W, (44, 30), 13).T; x = np.abs(np.linspace(-1, 1, W))[None, :]   # semburan: menyambung tegak
    t = np.clip(0.60 + (v1 - 0.5) * 1.4 + (v2 - 0.5) * 1.3 + 0.16 * x, 0, 1); al = np.clip((1.05 - x - (v3 - 0.5) * 0.9 - (v2 - 0.5) * 0.5) * 3.2, 0, 1) * np.clip(0.55 + v1 * 0.8, 0, 1); simpan_(np.dstack([warna(t), al * 255]), 'semburan')
    S = 192; at = np.zeros((S, S * 4, 4))
    for k in range(4):   # percikan: awan buih dengan butir air terlempar
        r = np.random.default_rng(30 + k); yy, xx = np.mgrid[0:S, 0:S] / (S / 2) - 1; d = np.hypot(xx, yy); th = np.arctan2(yy, xx); n = np.asarray(Image.fromarray((riuh(S, S, (48, 48), 40 + k, False) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(2.6))) / 255.0; jari = riuh(S, 4, (22, 4), 60 + k)[1]; jr = jari[((th / TAU + 0.5) * (S - 1)).astype(int)]; a = np.clip((0.40 + 0.75 * jr - d - (n - 0.5) * 0.7) * 3.2, 0, 1); t = np.clip(0.80 - 0.25 * yy + (n - np.roll(n, (4, 4), (0, 1))) * 4, 0, 1)
        for _ in range(90): aa, rr, s_ = r.uniform(0, TAU), r.uniform(0.35, 0.94), r.uniform(0.008, 0.034); b = np.hypot(xx - rr * math.cos(aa), yy - rr * math.sin(aa)); m = np.clip((s_ - b) * 60, 0, 1); a = np.maximum(a, m); t = np.where(m > 0.2, 0.9, t)
        at[:, k * S:(k + 1) * S] = np.dstack([warna(t), a * 255])
    simpan_(at, 'percik')
    S = 512; yy, xx = np.mgrid[0:S, 0:S] / (S / 2 - 3) - S / 2 / (S / 2 - 3); d = np.hypot(xx, yy); nz = np.sqrt(np.clip(1 - d * d, 0, 1)); fr = (1 - nz) ** 2.1; n = riuh(S, S, (210, 150), 71, False); n6 = riuh(S, S, (90, 60), 72, False)   # gelembung sabun raksasa
    fs = 7.5 * (fr * 0.9 + n * 0.9 + n6 * 0.25 + yy * 0.22); film = np.dstack([0.5 + 0.5 * np.cos(fs + p) for p in (0.0, 2.1, 4.2)]); c = (film * 0.50 * (0.35 + 0.65 * np.clip(fr * 2.2, 0, 1))[..., None] + np.array([0.70, 0.93, 1.0]) * 0.72) * 255; a = 0.05 + 0.62 * fr + 0.10 * n * fr ** 0.3; tepi = np.exp(-((d - 0.975) / 0.014) ** 2); a += 0.8 * tepi; c = c * (1 - 0.6 * tepi[..., None]) + 255 * 0.6 * tepi[..., None]
    def kilap(cx, cy, rx, ry, rot, k): X, Y = (xx - cx) * math.cos(rot) + (yy - cy) * math.sin(rot), -(xx - cx) * math.sin(rot) + (yy - cy) * math.cos(rot); return np.clip((1 - (X / rx) ** 2 - (Y / ry) ** 2) * 2.2, 0, 1) * k
    def sabit(r0, tb, a0, lb, k): da = np.angle(np.exp(1j * (np.arctan2(yy, xx) - a0))); return np.exp(-((d - r0) / tb) ** 2) * np.clip(1.25 - np.abs(da) / lb * 1.25, 0, 1) * k
    hi = np.maximum.reduce([sabit(0.80, 0.055, -2.35, 0.62, 0.95), sabit(0.86, 0.030, 0.80, 0.55, 0.60), kilap(-0.36, -0.70, 0.07, 0.045, -0.5, 0.9), sabit(0.70, 0.03, -1.45, 0.22, 0.4)]); c = c * (1 - hi[..., None]) + 255 * hi[..., None]; a = np.maximum(a, hi) * np.clip((1.0 - d) * 90, 0, 1); simpan_(np.dstack([c, a.clip(0, 1) * 255]), 'gelembung', 88)

SEMUA_S = {'raja': raja, 'takhta': takhta, 'ombak': ombak, 'kuda': kuda, 'trisula': lambang_trisula, 'kerang': kerang, 'gurita': gurita, 'air': air}
for n_ in [a for a in sys.argv[1:] if a in SEMUA_S] or SEMUA_S: SEMUA_S[n_]()
