# Set Osiris "Raja Gurun": raja, piramida dan obelisk, haluan kobra, kumbang bersayap, kuil buritan, jakal penjaga, serta tekstur pasir.
# Mitologi Mesir kuno (milik umum), modelnya dibuat sendiri. Butuh: pip install bpy numpy pillow.
# Pakai: python3 tools/render-osiris.py [raja piramida kobra kumbang kuil jakal pasir]  -> web/gambar/osiris/*.webp   (UJI=1: ke /tmp/md/os)
import os, sys, math, random
import numpy as np

_DIR = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_DIR, 'render-perahu.py')).read().split('# ---------------- Gondola Gerhana')[0])
OUT = '/tmp/md/os' if UJI else os.path.join(_DIR, '..', 'web', 'gambar', 'osiris')
os.makedirs(OUT, exist_ok=True); _lembar_asli.__globals__['OUT'] = OUT

EM = (0.95, 0.56, 0.12); LAP = (0.012, 0.045, 0.30); TOS = (0.02, 0.42, 0.42); KAR = (0.62, 0.055, 0.015); GAD = (0.92, 0.84, 0.66)
def bahan(tepi=((1.0, 0.74, 0.38), (0.55, 0.42, 0.95), (0.85, 0.48, 0.18)), tanah=(0.26, 0.15, 0.06)):
    global P
    mulai(3); P = dict(tepi=list(tepi), tanah=tanah); bahan_cat('kain', 0.8, 0.10); bahan_cat('cat', 0.34, 0.08, False); bahan_cat('batuC', 0.9, 0.05)
    def W(n, w, kasar=0.5, sinar=0.05, logam=0.0): M[n] = mat(n, w, logam, kasar, pancar=w, kuat=sinar, noda=False)
    W('emasO', EM, 0.24, 0.12, 1.0); W('emasG', (0.42, 0.22, 0.045), 0.34, 0.04, 1.0); W('lapis', LAP, 0.20, 0.10); W('toska', TOS, 0.26, 0.12); W('karnel', KAR, 0.22, 0.16); W('gading', GAD, 0.55, 0.08)
    W('kulitH', (0.030, 0.235, 0.120), 0.30, 0.10); W('kulitHg', (0.015, 0.13, 0.07), 0.4, 0.04); W('hitamO', (0.008, 0.007, 0.010), 0.18, 0.0); W('putihM', (0.96, 0.94, 0.86), 0.4, 0.25); W('linen', (0.66, 0.56, 0.38), 0.85, 0.04); W('mahkota', (0.66, 0.61, 0.50), 0.42, 0.06)
    M['cahayaE'] = mat('cahayaE', (0.1, 0.05, 0), 0, 0.5, pancar=(1.0, 0.66, 0.18), kuat=3.4); M['cahayaT'] = mat('cahayaT', (0, 0.05, 0.05), 0, 0.5, pancar=(0.20, 1.0, 0.85), kuat=2.0)

def satu(nama, x0, x1, z0, z1, ppu, olah=None):
    from PIL import Image
    simpan(nama, 0, x0, x1, z0, z1, ppu); a = os.path.join(OUT, nama + '_00.webp'); im = Image.open(a).convert('RGBA')
    if olah: im = olah(im)
    os.remove(a); im.save(os.path.join(OUT, nama + '.webp'), quality=88, method=6, alpha_quality=92); print('tersimpan', nama, im.size, os.path.getsize(os.path.join(OUT, nama + '.webp')), flush=True)

def riuh(w, h, skala, benih, lingkar=True):   # derau halus; lingkar = menyambung mendatar
    r = np.random.default_rng(benih); out = np.zeros((h, w)); amp, tot = 1.0, 0.0
    for k in range(5):
        nx = max(2, int(round(w / skala[0] * 2 ** k))); ny = max(2, int(round(h / skala[1] * 2 ** k))) + 2; g = r.random((ny, nx))
        xs = np.arange(w) / w * nx; ys = np.arange(h) / h * (ny - 2); xi = xs.astype(int); yi = ys.astype(int); fx = xs - xi; fy = ys - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
        a = g[yi][:, xi % nx]; b = g[yi][:, (xi + 1) % nx]; c = g[yi + 1][:, xi % nx]; d = g[yi + 1][:, (xi + 1) % nx]
        out += amp * ((a * (1 - fx) + b * fx) * (1 - fy)[:, None] + (c * (1 - fx) + d * fx) * fy[:, None]); tot += amp; amp *= 0.55
    return out / tot

def kaki_pasir(tinggi, benih):   # bagian bawah melebur menjadi pasir
    def f(im):
        from PIL import Image
        a = np.asarray(im).astype(float); h, w = a.shape[:2]; n = riuh(w, h, (60, 34), benih); y = np.arange(h)[:, None]; d = (h - y) / tinggi; k = np.clip((d - 0.15 - 0.85 * n) * 3.2 + 0.6, 0, 1); pas = np.clip(1.5 - d * 1.15, 0, 0.85)[..., None]
        a[..., :3] = a[..., :3] * (1 - pas) + np.array([222, 168, 92]) * (0.62 + 0.5 * n[..., None]) * pas; a[..., 3] *= k
        return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')
    return f

def glif(k, x, y, z, s, m='emasO', r=0.5):   # aksara hias sederhana, tinggi 2s
    def q(*p): pipa([(x + a * s, y, z + b * s) for a, b in p], [r] * len(p), m, 6)
    L = lambda cx, cz, rx, rz, a0=0, a1=6.2832, n=16: q(*[(cx + rx * math.cos(a0 + (a1 - a0) * i / n), cz + rz * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)])
    k %= 8
    if k == 0: L(0, 0.55, 0.32, 0.45); q((0, 0.1), (0, -1)); q((-0.6, -0.08), (0.6, -0.08))                    # ankh
    elif k == 1: L(0, 0, 0.95, 0.42, 0.1, 3.0); L(0, 0, 0.95, 0.30, 3.2, 6.2); bola((x, y, z), 0.24 * s, m); q((-0.2, -0.3), (-0.3, -0.9)); q((0.2, -0.3), (0.55, -0.75), (0.85, -0.6), (0.7, -0.45))   # mata
    elif k == 2: [q(*[(-0.9 + 0.3 * i, c + (0.18 if i % 2 else -0.18)) for i in range(7)]) for c in (0.5, 0, -0.5)]   # air
    elif k == 3: q((-0.1, -1), (-0.1, 0.2), (0.0, 0.8), (0.35, 0.95), (0.45, 0.5), (0.2, 0.1), (-0.1, -0.2))      # bulu
    elif k == 4: L(0, 0, 0.62, 0.62); bola((x, y, z), 0.2 * s, m)                                              # matahari
    elif k == 5: q((-0.5, -0.9), (-0.5, 0.5), (-0.2, 0.9), (0.15, 0.8), (0.1, 0.45)); q((0.5, -0.9), (0.5, 0.9))     # tongkat
    elif k == 6: q((-0.8, -0.3), (-0.4, 0.3), (0.3, 0.35), (0.6, 0.75), (0.9, 0.5), (0.6, 0.3), (0.3, -0.4), (-0.8, -0.3)); q((0, -0.35), (0, -0.9)); q((0.3, -0.35), (0.3, -0.9))   # burung
    else: q((-0.7, -0.8), (-0.7, 0.8), (0.7, 0.8), (0.7, -0.8), (-0.7, -0.8)); q((-0.3, -0.3), (-0.3, 0.3), (0.3, 0.3), (0.3, -0.3))

def belang(pts, r, warna, n=22, m2=14, meruncing=0.0):   # tongkat berbelang emas-lapis
    from bisect import bisect
    V = [Vector(p) for p in pts]; d = [0]
    for a, b in zip(V, V[1:]): d.append(d[-1] + (b - a).length)
    def di(s): i = min(len(V) - 2, max(0, bisect(d, s) - 1)); return V[i].lerp(V[i + 1], (s - d[i]) / max(1e-6, d[i + 1] - d[i]))
    T = d[-1]
    for i in range(n): u0, u1 = i / n, (i + 1) / n; rr = r * (1 - meruncing * u0); pipa([tuple(di(T * (u0 + (u1 - u0) * k / 3))) for k in range(4)], [rr] * 4, warna[i % len(warna)], m2)

# ---------------- Raja Osiris ----------------
def raja():
    bahan()
    prof = [(0, 36, 22), (20, 37, 23), (45, 41, 25), (70, 49, 27), (90, 56, 28), (104, 59, 26), (114, 54, 22), (121, 40, 18), (127, 22, 14), (132, 15, 12)]
    Z = [q[0] for q in prof]; WX = lambda z: float(np.interp(z, Z, [q[1] for q in prof])); WY = lambda z: float(np.interp(z, Z, [q[2] for q in prof]))
    rows = []
    for i in range(133): z = i; lil = 0.55 * abs(((z * 0.19) % 1) - 0.5); rows.append([((WX(z) + lil) * math.cos(a), (WY(z) + lil) * math.sin(a), z + 2.6 * math.sin(a * 2 + 0.6) * (1 if z < 112 else 0)) for a in [k / 90 * TAU for k in range(90)]])
    o = jala(rows, 'kain')
    def w(c):   # lilitan kain linen dengan jala manik
        b = (c.z * 0.19 + c.x * 0.012) % 1; d = 0.78 + 0.34 * abs(b - 0.5) * 2; q = (0.80 * d, 0.69 * d, 0.47 * d)
        if b < 0.07: q = (0.30, 0.20, 0.09)
        return q
    beri_warna(o, w)
    muka = lambda x, z, l=0.0: -(WY(z) + 1.2 + l) * math.sqrt(max(0.02, 1 - (x / (WX(z) + 2)) ** 2))
    for s in (-1, 1):   # jala manik emas di perut
        for i in range(-3, 7): pipa([(x, muka(x, z, 0.5), z) for x, z in [(s * (-34 + 7 * k), 4 + i * 11 + 5.6 * k) for k in range(11)] if 2 < z < 72 and abs(x) < WX(z) - 2] or [(0, 20, 20), (0, 20, 21)], [0.55] * 20, 'emasO', 6) if len([1 for k in range(11) if 2 < 4 + i * 11 + 5.6 * k < 72]) > 1 else None
    # kalung lebar
    PITA = [(EM, 2.2), (LAP, 3.4), (EM, 0.9), (TOS, 3.6), (EM, 0.9), (KAR, 3.4), (EM, 0.9), (LAP, 3.8), (EM, 0.9), (TOS, 4.0), (EM, 1.2), (GAD, 2.4), (EM, 1.6)]; r0 = 15.0; rows = []; batas = [0]
    for _, t in PITA: batas.append(batas[-1] + t)
    lebar = batas[-1]; AA = [math.radians(-183 + 186 * k / 150) for k in range(151)]
    def Kp(r, a, l=0): x = r * 1.24 * math.cos(a); z = 127 + r * 1.02 * math.sin(a) - 0.30 * max(0, r - 15) * abs(math.cos(a)) ** 2; return (x, muka(x, min(128, z), 1.6 + l) - 1.0, z)
    o = jala([[Kp(r0 + lebar * i / 60, a) for a in AA] for i in range(61)], 'cat', tebal=1.2); at = o.data.color_attributes.get('w') or o.data.color_attributes.new('w', 'FLOAT_COLOR', 'POINT')
    for i in range(61):
        d = lebar * i / 60; j = max(0, min(len(PITA) - 1, next((k for k in range(len(PITA)) if d < batas[k + 1]), len(PITA) - 1)))
        for k in range(151): c = PITA[j][0]; f = 0.72 if PITA[j][1] > 2 and k % 4 == 0 else 1.0; at.data[i * 151 + k].color = (c[0] * f, c[1] * f, c[2] * f, 1)
    for k in range(2, 150, 5): bola(Kp(r0 + lebar + 2.0, AA[k], 0.6), 1.7, ('karnel', 'toska', 'lapis')[k // 5 % 3], (0.8, 0.8, 1.35))
    pipa([Kp(r0 + lebar, a, 0.5) for a in AA[::3]], [0.9] * 51, 'emasO', 8); pipa([Kp(r0, a, 0.5) for a in AA[::3]], [1.1] * 51, 'emasO', 8)
    # lengan bersilang
    for s in (-1, 1):
        y1 = -37 if s > 0 else -43; bh, sk, kp = (s * 55, 0, 104), (s * 52, -17, 60), (-s * 15, y1, 82)
        pipa([(s * 52, -2, 109), bh, (s * 58, -7, 82), sk], [12, 12.5, 10.5, 9.0], 'linen', 20)
        pipa([sk, tuple((Vector(sk) + Vector(kp)) / 2 + Vector((0, -4, -2))), kp], [9.2, 7.6, 5.6], 'kulitH', 20); bola(sk, 9.3, 'kulitH')
        for u in (0.66, 0.74, 0.82): c = Vector(sk).lerp(Vector(kp), u) + Vector((0, -2.4, -0.8)); d = (Vector(kp) - Vector(sk)).normalized(); pipa([tuple(c - d * 1.3), tuple(c + d * 1.3)], [7.5 - u * 0.9] * 2, 'lapis' if u == 0.74 else 'emasO', 20)
        bola(kp, 6.4, 'kulitH', (1.15, 0.9, 0.9))
        arah = Vector((s * -42, 8, 66)).normalized(); c = Vector(kp) + Vector((0, -5.5, 0))
        for k in range(4): a = c + arah * (-4.2 + k * 2.8); pipa([tuple(a + Vector((s * 4.6, 1.6, 2.2))), tuple(a + Vector((0, -2.4, 0))), tuple(a + Vector((-s * 4.0, 2, -2.4)))], [1.7, 1.75, 1.3], 'kulitH', 10)
        ujung = c + arah * 74; pang = c - arah * 24
        belang([tuple(pang), tuple(ujung)], 2.35, ('emasO', 'lapis', 'emasO', 'toska'), 26); bola(tuple(pang), 3.2, 'emasO')
        if s > 0:   # kait gembala (di bahu kiri gambar)
            px = Vector((arah.z, 0, -arah.x)) * -1; pts = [ujung]
            for i in range(1, 19): a = i / 18 * 3.75; R = 11.5; pts.append(ujung + px * (R - R * math.cos(a)) * 1.0 + arah * (R * math.sin(a) * 1.25))
            belang([tuple(p) for p in pts], 2.35, ('emasO', 'lapis', 'emasO', 'toska'), 15); bola(tuple(pts[-1]), 3.0, 'karnel')
        else:   # cambuk tiga untai
            bola(tuple(ujung), 3.4, 'emasO')
            for k in (-1, 0, 1):
                p0 = ujung + Vector((0, -1, 0)); pts = [p0 + Vector((8 * q + k * 7.5 * q, -1.5 * abs(k), 4 * math.sin(q * 2.6) - 44 * q * q)) for q in [i / 16 for i in range(17)]]
                for i in range(0, 16): bola(tuple(pts[i].lerp(pts[i + 1], 0.5)), 2.1 if i % 3 else 2.5, ('lapis', 'emasO', 'karnel', 'emasO', 'toska')[i % 5], (1, 1, 1.15))
                kerucut(tuple(pts[-1]), tuple(pts[-1] + Vector((0, 0, -8))), 1.5, 3.2, 'emasO', 10)
    # leher dan kepala
    pipa([(0, 0, 118), (0, -1, 132), (0, -4, 142)], [13.5, 11.5, 12], 'kulitH', 24)
    KZ = 158; h = [bola((0, -5, KZ + 3), 19.5, 'kulitH', (0.94, 0.95, 1.10)), bola((0, -9, KZ - 9), 14.6, 'kulitH', (0.98, 0.86, 1.0)), bola((0, -14.5, KZ - 17.5), 6.8, 'kulitH', (1.15, 0.9, 0.8))]
    for s in (-1, 1): h += [bola((s * 9.6, -14.0, KZ - 5), 6.6, 'kulitH', (1, 0.8, 0.95)), pipa([(s * 2.5, -22.6, KZ + 6.4), (s * 8.5, -21.4, KZ + 8.0), (s * 14.6, -16.5, KZ + 5.6)], [1.9, 2.1, 1.2], 'kulitH', 10)]
    h += [pipa([(0, -21.8, KZ + 7), (0, -24.8, KZ), (0, -26.8, KZ - 5.5)], [1.9, 2.3, 3.1], 'kulitH', 12), bola((-2.6, -24.0, KZ - 6), 2.0, 'kulitH'), bola((2.6, -24.0, KZ - 6), 2.0, 'kulitH')]
    lebur(h, 0.5, 'kulitH')
    pipa([(-5.4, -21.6, KZ - 11.6), (-2, -24.0, KZ - 10.8), (0, -24.2, KZ - 11.3), (2, -24.0, KZ - 10.8), (5.4, -21.6, KZ - 11.6)], [0.5, 1.5, 1.4, 1.5, 0.5], 'kulitHg', 10); pipa([(-4.6, -21.8, KZ - 12.8), (0, -24.2, KZ - 13.9), (4.6, -21.8, KZ - 12.8)], [0.5, 1.9, 0.5], 'kulitHg', 10)
    for s in (-1, 1):   # mata bercelak
        bola((s * 8.0, -19.0, KZ + 2.2), 4.9, 'hitamO', (1.22, 0.42, 0.50)); bola((s * 8.0, -20.6, KZ + 2.1), 3.7, 'cahayaE', (1.10, 0.34, 0.34)); bola((s * 7.7, -21.6, KZ + 2.2), 1.15, 'hitamO', (0.9, 0.4, 1.05))
        pipa([(s * 2.6, -22.6, KZ + 3.2), (s * 7.6, -22.9, KZ + 4.5), (s * 13.2, -18.6, KZ + 3.4)], [0.8, 1.5, 0.8], 'kulitHg', 10)
        pipa([(s * 12.4, -18.4, KZ + 2.2), (s * 16.2, -14.6, KZ + 1.6), (s * 18.8, -9.0, KZ + 1.8)], [1.1, 0.95, 0.35], 'hitamO', 8); pipa([(s * 2.6, -23.0, KZ + 6.6), (s * 8.8, -22.2, KZ + 9.0), (s * 15.2, -16.4, KZ + 8.2), (s * 18.4, -10.0, KZ + 6.4)], [0.9, 1.1, 0.8, 0.3], 'hitamO', 8)
        pipa([(s * 18.8, -3, KZ + 4), (s * 21.0, -2, KZ + 6), (s * 21.4, -1, KZ), (s * 19.0, -3, KZ - 5)], [1.6, 2.0, 1.7, 1.3], 'kulitH', 10); bola((s * 20.6, -4, KZ - 8), 2.4, 'emasO', (1, 1, 1.2))
    belang([(0, -20.5, KZ - 20), (0, -23, KZ - 32), (0, -26.5, KZ - 43), (0, -33, KZ - 49)], 4.0, ('emasO', 'lapis'), 12, 16); bola((0, -33.5, KZ - 49.2), 4.3, 'emasO')
    for s in (-1, 1): pipa([(s * 3.2, -19.8, KZ - 20), (s * 12.5, -12, KZ - 14), (s * 18.4, -4, KZ - 3)], [0.7, 0.7, 0.7], 'emasO', 6)
    # mahkota Atef: putih, dua bulu, tanduk, cakram
    B = KZ + 12; pipa([(20.4 * math.cos(a), -4 + 19.6 * math.sin(a), B + 1.6) for a in [k / 48 * TAU for k in range(49)]], [2.5] * 49, 'emasO', 10); pipa([(20.9 * math.cos(a), -4 + 20.1 * math.sin(a), B + 1.6) for a in [k / 48 * TAU for k in range(49)]], [1.4] * 49, 'lapis', 8)
    prf = [(0, 19.4), (8, 20.8), (18, 21.4), (30, 19.8), (42, 16.0), (52, 12.0), (60, 9.0), (66, 7.8), (71, 8.8), (76, 9.0), (80, 7.0), (82.5, 3.0), (83, 0.1)]
    jala([[(r * math.cos(k / 60 * TAU), -4 + r * 0.95 * math.sin(k / 60 * TAU), B + z) for k in range(60)] for z, r in zip(np.linspace(0, 83, 60), np.interp(np.linspace(0, 83, 60), [p[0] for p in prf], [p[1] for p in prf]))], 'mahkota')
    for s in (-1, 1):
        rows = []; n = 46
        for i in range(n):   # bulu burung unta
            q = i / (n - 1); cx = s * (21 + 9.5 * math.sin(q * 2.3) + (6 * max(0, q - 0.80) ** 1.2 * 5)); cz = B + 2 + 84 * q - 20 * max(0, q - 0.82) ** 1.6 * 4; lb = (4.5 + 7.5 * math.sin(min(1, q * 1.15) * math.pi * 0.62)) * (1 - max(0, (q - 0.86) / 0.14) ** 2 * 0.85); rows.append([(cx + lb * (k / 6), -3.5 - 1.6 * (1 - (k / 6) ** 2), cz + 3.5 * abs(k / 6) * (1 - q)) for k in range(-6, 7)])
        o = jala(rows, 'cat', tebal=0.8); at = o.data.color_attributes.get('w') or o.data.color_attributes.new('w', 'FLOAT_COLOR', 'POINT')
        for i in range(n):
            for k in range(13): t_ = abs(k - 6) / 6; g_ = (i * 2 + abs(k - 6)) % 4; c = EM if t_ < 0.1 or t_ > 0.9 else (TOS if g_ < 2 else (0.03, 0.26, 0.16)) if i < n * 0.84 else LAP; at.data[i * 13 + k].color = (*c, 1)
        pipa([tuple(Vector(rows[i][6]) + Vector((0, -1, 0))) for i in range(n)], [1.0 * (1 - 0.6 * i / n) for i in range(n)], 'emasO', 6)
        pts = [(s * (16 + 30 * q), -9 - 2 * math.sin(q * 3), B + 3.5 - 5.5 * math.sin(q * 3.1) + 9 * q ** 3) for q in [i / 22 for i in range(23)]]; pipa(pts, [3.2 * (1 - q / 22) ** 0.7 + 0.15 for q in range(23)], 'emasO', 12)
        for i in range(2, 20): pipa([pts[i], tuple(Vector(pts[i]).lerp(Vector(pts[i + 1]), 0.3))], [3.5 * (1 - i / 22) ** 0.7 + 0.1] * 2, 'emasG', 12)
    bola((0, -22.5, B + 16), 8.2, 'karnel', (1, 0.45, 1)); pipa([(9.0 * math.cos(a), -23.5, B + 16 + 9.0 * math.sin(a)) for a in [k / 32 * TAU for k in range(33)]], [1.15] * 33, 'emasO', 8); bola((0, -4, B + 86), 4.6, 'emasO')
    pipa([(0, -24.4, B - 2), (0, -28, B + 2), (0, -27.5, B + 6), (0, -30.5, B + 9.5)], [2.2, 3.0, 2.6, 1.7], 'emasO', 12); [pipa([(0, -28.6, B + 6.6), (s * 3.4, -28.2, B + 3.6), (0, -28.6, B - 1)], [1.6, 1.3, 0.8], 'lapis' if s < 0 else 'karnel', 8) for s in (-1, 1)]
    satu('raja', -88, 88, 0, 262, 2.9, kaki_pasir(92, 5))

# ---------------- Piramida dan obelisk ----------------
def piramida():
    bahan(tepi=((1.0, 0.72, 0.34), (0.95, 0.60, 0.34), (0.85, 0.48, 0.18)), tanah=(0.30, 0.17, 0.06)); M['emasP'] = mat('emasP', EM, 0.6, 0.25, pancar=(1.0, 0.62, 0.14), kuat=0.9, noda=False); random.seed(3)
    def pir(cx, cy, sisi, tinggi, n, putar, puncak):
        R = Matrix.Rotation(putar, 3, 'Z'); tb = tinggi / n
        for i in range(n):
            a = sisi * (1 - i / n) * 0.5; z = i * tb; m = puncak if i >= n * 0.86 else 'batuC'; dz = 0.0
            o = jala([[tuple(Vector((cx, cy, 0)) + R @ Vector((sx * q, sy * q, zz))) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, zz in ((a, z), (a * 0.995, z + tb * 0.92), (a - tb * 0.10, z + tb))], m, halus=False, tutup=True)
            if m == 'batuC': v = 0.88 + 0.20 * random.random(); beri_warna(o, lambda c, v=v: (0.66 * v, 0.43 * v, 0.18 * v))
            if m == 'batuC' and i < n - 2:   # celah batu
                for s0, s1 in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((-1, 1), (-1, -1))):
                    k = max(2, int(a / 7)); 
                    for j in range(k): u = (j + 0.5 + 0.5 * (i % 2)) / k; p = Vector((s0[0] + (s1[0] - s0[0]) * u, s0[1] + (s1[1] - s0[1]) * u, 0)) * (a + 0.12); p = Vector((cx, cy, 0)) + R @ p; pipa([(p.x, p.y, z + 0.3), (p.x, p.y, z + tb * 0.95)], [0.24, 0.24], 'emasG', 4)
    pir(0, 130, 250, 170, 30, 0.62, 'emasP'); pir(-128, 60, 108, 74, 17, 0.50, 'emasP'); pir(132, 70, 124, 84, 19, 0.74, 'emasP')
    for s in (-1, 1):
        x = s * 104; y = -20; H = 122; b0, b1 = 10.5, 7.0
        o = jala([[(x + sx * q * math.cos(0.5) - sy * q * math.sin(0.5), y + sx * q * math.sin(0.5) + sy * q * math.cos(0.5), z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, z in ((14, 0), (14, 6), (11.5, 6.5), (11.5, 11), (b0, 11), (b1, H))], 'batuC', halus=False, tutup=True); beri_warna(o, lambda c: (0.52, 0.31, 0.13))
        jala([[(x + sx * q * math.cos(0.5) - sy * q * math.sin(0.5), y + sx * q * math.sin(0.5) + sy * q * math.cos(0.5), z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, z in ((b1 + 0.6, H), (0.1, H + 14))], 'emasO', halus=False, tutup=True)
        for k in range(8):
            z = 22 + k * 12.4; q = b0 + (b1 - b0) * (z - 11) / (H - 11); n_ = Vector((math.sin(0.5), -math.cos(0.5), 0)); c = Vector((x, y, z)) + n_ * (q + 0.3); glif(k * 3 + (s > 0) * 2, c.x, c.y - 0.6, c.z, 4.0 * q / b0, 'cahayaE', 0.55)
        for z in (11.4, H): pipa([(x + sx * (b0 if z < 50 else b1) * 1.06 * math.cos(0.5) - sy * (b0 if z < 50 else b1) * 1.06 * math.sin(0.5), y + sx * (b0 if z < 50 else b1) * 1.06 * math.sin(0.5) + sy * (b0 if z < 50 else b1) * 1.06 * math.cos(0.5), z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))], [1.0] * 5, 'emasO', 6)
    satu('piramida', -186, 196, 0, 174, 2.1, kaki_pasir(60, 9))

# ---------------- Haluan kobra ----------------
def kobra():
    bahan()
    S = [Vector(p) for p in ((-17, 0, -15), (-9, 0, -14), (0, 0, -11), (7, 0, -4), (9, 0, 5), (8, 0, 14), (8, 0, 23), (11, 0, 31), (17, 0, 35.5))]; LY = [3.4, 4.2, 5.0, 6.6, 10.5, 14.0, 12.5, 6.4, 4.4]; TX = [3.4, 4.0, 4.4, 4.2, 3.6, 3.2, 3.2, 3.6, 3.6]
    n = 70; rows = []; idx = np.linspace(0, len(S) - 1, n)
    def I(v, t): return float(sum(w * np.interp(t + d, range(len(S)), v) for d, w in ((-0.7, 0.1), (-0.35, 0.22), (0, 0.36), (0.35, 0.22), (0.7, 0.1))))
    def C(t): a = [I([p[k] for p in S], t) for k in range(3)]; return Vector(a)
    for t in idx: d = (C(min(len(S) - 1, t + 0.2)) - C(max(0, t - 0.2))).normalized(); nx = Vector((d.z, 0, -d.x)); rows.append([tuple(C(t) + nx * (I(TX, t) * math.cos(a)) + Vector((0, I(LY, t) * math.sin(a), 0))) for a in [k / 40 * TAU for k in range(40)]])
    o = jala(rows, 'cat'); at = o.data.color_attributes.get('w') or o.data.color_attributes.new('w', 'FLOAT_COLOR', 'POINT')
    for i in range(n):
        for k in range(40):
            a = k / 40 * TAU; dep = math.cos(a); y = abs(math.sin(a)); b = (i * 0.5) % 2
            if dep > 0.25 and i > 26: c = EM if b < 0.45 else (LAP if y > 0.55 else KAR if y > 0.28 else TOS)
            else: c = EM if (i + (k // 4) * 3) % 6 < 1 else (0.03, 0.10, 0.34) if (i + k // 4) % 2 else (0.02, 0.20, 0.34)
            at.data[i * 40 + k].color = (*c, 1)
    for s in (-1, 1): pipa([tuple(C(t) + Vector((0.4, s * (I(LY, t) + 0.2), 0))) for t in idx[24:]], [0.95] * (n - 24), 'emasO', 8)
    lebur([bola((19, 0, 36.5), 5.2, 'emasO', (1.25, 1.0, 0.82)), bola((25, 0, 35.2), 3.8, 'emasO', (1.35, 0.95, 0.72)), bola((14, 0, 35.5), 4.6, 'emasO', (1, 1.05, 0.9))], 0.35, 'emasO')
    pipa([(24, -2.8, 33.2), (29.3, 0, 33.4), (24, 2.8, 33.2)], [0.5, 0.6, 0.5], 'karnel', 8)
    for s in (-1, 1): bola((22.0, s * 4.3, 37.8), 1.7, 'hitamO', (1.35, 0.6, 0.72)); bola((22.5, s * 5.0, 37.8), 1.15, 'cahayaE', (1.25, 0.5, 0.50)); pipa([(18.4, s * 4.4, 40.2), (22.4, s * 5.2, 39.5), (26.4, s * 3.6, 37.6)], [0.7, 1.15, 0.5], 'emasO', 8); kerucut((27, s * 1.8, 33), (27.5, s * 1.8, 29.6), 0.55, 0.05, 'gading', 6)
    bola((13, 0, 50), 9.8, 'karnel', (0.42, 1, 1)); pipa([(13 + 0.2, 10.6 * math.cos(a), 50 + 10.6 * math.sin(a)) for a in [k / 40 * TAU for k in range(41)]], [1.35] * 41, 'emasO', 10)
    for s in (-1, 1): pipa([(13, s * 3, 39), (13, s * 11.5, 43), (13, s * 15.2, 51), (13, s * 12.6, 60)], [1.7, 1.7, 1.2, 0.2], 'emasO', 10)
    for k in range(9): a = -1.25 + k * 0.31; pipa([(-20, 0, -14), (-13 + 2 * math.cos(a), 5.5 * math.sin(a * 1.2), -13 + 5.5 * math.cos(a)), (-6, 8.0 * math.sin(a * 1.2), -12 + 8.5 * math.cos(a) * 0.9)], [1.3, 1.9, 0.4], 'toska' if k % 2 else 'emasO', 8)
    miringkan(-0.78, 0.06); satu('kobra', -26, 34, -24, 64, 7.2)

def sayap_mesir(s, pusat, tingkat, arah0=8, arah1=-58):
    """Sayap tiga lapis berwarna, terbentang ke sisi s."""
    for br, (pj, lb, warna, n, y) in enumerate(tingkat):
        for i in range(n):
            q = i / (n - 1); a = math.radians(arah0 + (arah1 - arah0) * q); p = Vector((pusat[0] + s * (6 + 30 * (1 - q)) * 0.55, y, pusat[1] + 7 * (1 - q) ** 1.4)); d = Vector((s * math.cos(a), 0, math.sin(a))); sm = Vector((-d.z, 0, d.x)); L_ = pj * (0.62 + 0.38 * math.sin(min(1, 1.25 - q) * 1.5)); rows = []
            for j in range(13): v = j / 12; w = lb * (0.7 + 0.3 * v) * (1 - max(0, (v - 0.82) / 0.18) ** 2 * 0.9); rows.append([tuple(p + d * L_ * v + Vector((0, 0, 5.5 * v * v * (1 - q))) + sm * w * k + Vector((0, 0.7 * abs(k), 0))) for k in (-1, -0.5, 0, 0.5, 1)])
            jala(rows, warna[i % len(warna)], tebal=0.5); pipa([tuple(Vector(r[2]) + Vector((0, -0.7, 0))) for r in rows], [0.42 * (1 - 0.6 * j / 12) for j in range(13)], 'emasO', 5)

def kumbang():
    bahan()
    T3 = [(56, 2.3, ('lapis', 'toska'), 15, 3.0), (37, 2.2, ('karnel', 'gading'), 13, 0.5), (22, 2.1, ('toska', 'lapis'), 10, -2.0)]
    for s in (-1, 1):
        sayap_mesir(s, (0, 2), T3); pipa([(s * 6, -3, 6), (s * 20, -3.5, 11.5), (s * 40, -2, 13), (s * 60, 0, 12)], [2.6, 2.3, 1.8, 0.4], 'emasO', 12)
        for z0, dx, dz in ((6, 11, 15), (-2, 13, -3), (-9, 10, -12)): pipa([(s * 8, -5, z0), (s * (8 + dx * 0.6), -7, z0 + dz * 0.45), (s * (4 + dx * 0.72), -7, z0 + dz)], [1.5, 1.3, 0.5], 'emasG', 8)
    bola((0, -2, -3), 12, 'lapis', (0.86, 0.62, 1.12)); bola((0, -4, 8), 8.2, 'lapis', (1.05, 0.7, 0.62)); bola((0, -5.5, 13), 4.6, 'emasO', (1.2, 0.8, 0.7))
    pipa([(0, -10.2, 6), (0, -10.4, -4), (0, -7.6, -15)], [0.7] * 3, 'emasO', 8); pipa([(-9.6, -6.4, 4.4), (-5, -9.2, 3.4), (0, -10.2, 3.2), (5, -9.2, 3.4), (9.6, -6.4, 4.4)], [0.85] * 5, 'emasO', 8)
    for s in (-1, 1): [pipa([(s * k, -9.6 + k * 0.18, 2), (s * (k + 0.5), -9.2 + k * 0.28, -6), (s * k * 0.75, -7.2, -13)], [0.3] * 3, 'emasO', 5) for k in (2.6, 5.2)]
    bola((0, -5, 25.5), 9.6, 'karnel', (1, 0.5, 1)); pipa([(10.6 * math.cos(a), -5.6, 25.5 + 10.6 * math.sin(a)) for a in [k / 40 * TAU for k in range(41)]], [1.35] * 41, 'emasO', 10); pipa([(6.6 * math.cos(a), -9.6, 25.5 + 6.6 * math.sin(a)) for a in [k / 32 * TAU for k in range(33)]], [0.45] * 33, 'emasO', 6)
    pipa([(7.4 * math.cos(a), -4, -25 + 6.4 * math.sin(a)) for a in [k / 32 * TAU for k in range(33)]], [1.5] * 33, 'emasO', 10); pipa([(-9.5, -4, -32.6), (9.5, -4, -32.6)], [1.5, 1.5], 'emasO', 10); bola((0, -4, -25), 3.4, 'toska', (1, 0.6, 1))
    satu('kumbang', -84, 84, -38, 40, 5.2)

def kuil():
    bahan()
    kotak = lambda x0, x1, y0, y1, z0, z1, m, t=0.0: jala([[(x0 + t * q, y0 + t * q, z), (x1 - t * q, y0 + t * q, z), (x1 - t * q, y1 - t * q, z), (x0 + t * q, y1 - t * q, z)] for q, z in ((0, z0), (0, z0), (1, z1), (1, z1))], m, tutup=True, halus=False)
    kotak(-21, 21, -13, 13, -8, -3, 'emasG'); kotak(-18.5, 18.5, -11, 11, -3, 0, 'lapis'); kotak(-17, 17, -6, 10, 0, 38, 'emasG', 1.2); kotak(-9.5, 9.5, -7.0, -6.0, 0, 30, 'cahayaE')
    for s in (-1, 1):
        for x in (9.8, 15.6): pipa([(s * x, -10, 0), (s * x, -10, 2.4)], [2.9, 2.5], 'emasO', 14); belang([(s * x, -10, 2.4), (s * x, -10, 29)], 1.9, ('lapis', 'emasO', 'toska', 'emasO', 'karnel', 'emasO'), 18); pipa([(s * x, -10, 29), (s * x, -10, 33), (s * x, -10, 36)], [1.9, 3.5, 4.1], 'toska', 14); [pipa([(s * x + 3.6 * math.cos(a), -10 + 3.6 * math.sin(a), 30), (s * x + 4.3 * math.cos(a), -10 + 4.3 * math.sin(a), 36)], [0.4, 0.5], 'emasO', 5) for a in [k / 9 * TAU for k in range(9)]]
        rows = [[(s * (9.0 - 5.5 * math.sin(v * 1.9) * (1 - 0.35 * v)) + s * 0.0 - s * k * (2.5 - 1.6 * math.sin(v * 2.2)), -7.9 + 0.5 * math.sin(k * 9), 30 - 30 * v) for k in [j / 8 for j in range(9)]] for v in [i / 14 for i in range(15)]]; jala(rows, 'karnel', tebal=0.4)
    kotak(-19, 19, -13, 11, 36, 40, 'lapis'); jala([[(sx * (19 + 4.4 * q ** 2), (-13 if sy < 0 else 11) + sy * 4.0 * q ** 2, 40 + 8 * q) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q in [i / 7 for i in range(8)]], 'emasO', halus=False, tebal=0.8); kotak(-24, 24, -17.5, 15.5, 48, 50, 'emasO')
    for k in range(15): x = -18 + k * 2.57; pipa([(x, -13.6, 41), (x * 1.18, -16.6, 47)], [0.55, 0.65], ('lapis', 'karnel', 'toska')[k % 3], 6)
    for k in range(7): x = -19.5 + k * 6.5; pipa([(x, -15, 50), (x, -16, 54), (x, -15, 57.5), (x, -17, 59.5)], [1.2, 2.2, 1.9, 0.9], 'emasO', 10); bola((x, -15, 61.8), 2.1, 'karnel', (1, 0.5, 1))
    bola((0, -14.4, 38), 3.6, 'karnel', (1, 0.5, 1)); pipa([(4.0 * math.cos(a), -14.8, 38 + 4.0 * math.sin(a)) for a in [k / 24 * TAU for k in range(25)]], [0.6] * 25, 'emasO', 6)
    for s in (-1, 1): [pipa([(s * 4, -14.4, 38.6 - k * 1.5), (s * (17.5 - k * 2.4), -14.2, 38.9 - k * 1.5)], [1.0, 0.5], ('emasO', 'toska', 'emasO')[k], 6) for k in range(3)]
    miringkan(0.42, 0.10); satu('kuil', -32, 32, -14, 66, 5.4)

# ---------------- Jakal penjaga ----------------
def jakal():
    for f in daftar(list(range(12))):
        bahan(tepi=((1.0, 0.80, 0.50), (0.50, 0.55, 1.0), (0.80, 0.46, 0.18))); ph = f / 12 * TAU; kt = 1.6 * max(0, math.sin(ph * 1.0)) ; nf = 0.35 * math.sin(ph)
        kotak = lambda x0, x1, y0, y1, z0, z1, m: jala([[(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)] for z in (z0, z0, z1, z1)], m, tutup=True, halus=False)
        kotak(-34, 30, -10, 10, 0, 9, 'emasG'); jala([[(sx, sy, z) for sx, sy in ((-34 - d, -10 - d), (30 + d, -10 - d), (30 + d, 10 + d), (-34 - d, 10 + d))] for d, z in ((0, 9), (0.6, 10), (2.4, 12), (2.6, 13))], 'emasO', halus=False, tutup=True, tebal=0.3); kotak(-35, 31, -11, 11, -1.5, 1, 'lapis')
        for k in range(8): glif(k, -29 + k * 7.9, -10.7, 5, 2.6, 'emasO', 0.42)
        Z = 13
        b = [pipa([(-25, 0, Z + 8), (-14, 0, Z + 9.5 + nf * 0.5), (0, 0, Z + 9.5 + nf), (11, 0, Z + 11.5 + nf)], [7.0, 6.6, 6.2, 7.0], 'hitamO', 22), bola((-24, -3.6, Z + 7), 7.4, 'hitamO', (1.15, 0.7, 0.95)), bola((-24, 3.6, Z + 7), 7.4, 'hitamO', (1.15, 0.7, 0.95)), pipa([(11, 0, Z + 12), (15, 0, Z + 21), (17.5, 0, Z + 29 + nf)], [6.6, 4.9, 4.2], 'hitamO', 20), bola((19, 0, Z + 32.5 + nf), 5.0, 'hitamO', (1.15, 0.95, 0.92)), pipa([(21, 0, Z + 32 + nf), (28, 0, Z + 30 + nf), (34, 0, Z + 28.6 + nf)], [3.8, 2.6, 1.7], 'hitamO', 16)]
        lebur(b, 0.45, 'hitamO')
        for s in (-1, 1):
            pipa([(10, s * 4.6, Z + 7), (14, s * 5.2, Z + 2.2), (29, s * 5.0, Z + 1.6)], [3.0, 2.2, 1.8], 'hitamO', 12); bola((29.5, s * 5.0, Z + 1.7), 2.3, 'hitamO', (1.4, 0.95, 0.8)); pipa([(-18, s * 7.0, Z + 3), (-8, s * 7.6, Z + 1.8), (-3, s * 7.6, Z + 1.6)], [3.0, 2.0, 1.7], 'hitamO', 12)
            gr = (kt if s < 0 else 0) * 0.9; t0 = Vector((16.5, s * 2.8, Z + 35 + nf)); tp = Vector((14.6 - gr, s * (4.6 + gr * 0.5), Z + 50 + nf - gr * 0.5)); rows = []
            for i in range(9): q = i / 8; c = t0.lerp(tp, q); w = 3.0 * (1 - q ** 1.7) + 0.08; rows.append([tuple(c + Vector((w * math.cos(a) * 1.0, w * 0.45 * math.sin(a), 0))) for a in [k / 14 * TAU for k in range(14)]])
            jala(rows, 'hitamO', tutup=True); pipa([tuple(t0.lerp(tp, 0.12) + Vector((1.2, s * 0.9, 0))), tuple(t0.lerp(tp, 0.72) + Vector((0.5, s * 0.5, 0)))], [1.1, 0.2], 'emasG', 8)
            bola((22.6, s * 3.0, Z + 33.4 + nf), 1.15, 'cahayaE', (1.3, 0.6, 0.8)); pipa([(24.4, s * 2.7, Z + 33.1 + nf), (21.0, s * 3.9, Z + 34.6 + nf), (18.6, s * 4.4, Z + 33.6 + nf)], [0.3, 0.5, 0.3], 'emasO', 6)
        bola((35.2, 0, Z + 29.2 + nf), 1.2, 'emasG')
        for k, (m, r_) in enumerate((('emasO', 6.1), ('lapis', 6.5), ('emasO', 6.9), ('karnel', 7.3), ('emasO', 7.7))): c = Vector((14.4 - k * 0.72, 0, Z + 21.6 - k * 1.9 + nf * 0.6)); pipa([tuple(c + Vector((r_ * math.cos(a) * 0.95, r_ * math.sin(a), -r_ * 0.38 * math.cos(a)))) for a in [j / 30 * TAU for j in range(31)]], [1.15] * 31, m, 8)
        bola((19.4, 0, Z + 10.2), 2.3, 'toska', (0.6, 1, 1.2))
        ek = [(-31, 0, Z + 7), (-36, -1, Z + 2)] + [(-37.5 - 1.2 * q + 2.6 * q * math.sin(ph - q * 1.2), -2, Z - 15 * q) for q in (0.2, 0.5, 0.8, 1.0)]; pipa(ek, [2.2, 2.1, 2.4, 2.6, 2.0, 0.5], 'hitamO', 12)
        for s in (-1, 1): pipa([(-14, s * 6.9, Z + 11), (-7, s * 6.9, Z + 10)], [0.45, 0.45], 'emasO', 6)
        miringkan(-0.30, 0.10); simpan('jakal', f, -44, 40, -8, 68, 4.6)
    if not UJI: rangkai('jakal', 12, 4)

# ---------------- Tekstur pasir ----------------
def pasir():
    from PIL import Image, ImageFilter
    W, H = 1024, 256; n1 = riuh(W, H, (420, 44), 1); n2 = riuh(W, H, (150, 22), 2); n3 = riuh(W, H, (70, 60), 3); y = np.linspace(0, 1, H)[:, None]
    gel = riuh(W, 8, (300, 8), 7)[3] * 46; idx = (np.arange(H)[:, None] + gel[None, :]).astype(int) % H; n1 = np.take_along_axis(n1, idx, 0); n2 = np.take_along_axis(n2, idx, 0)
    a = np.clip((n1 * 0.62 + n2 * 0.38 - 0.40) * 4.2, 0, 1) * (np.sin(np.clip(y, 0, 1) * np.pi) ** 0.7); terang = np.clip((n1 - np.roll(n1, 7, 0)) * 7 + 0.55 + (n3 - 0.5) * 0.7, 0, 1)[..., None]
    c = np.array([126, 74, 28]) * (1 - terang) + np.array([255, 220, 150]) * terang; r = np.random.default_rng(4); g = r.random((H, W)) > 0.972; c[g] = (255, 240, 196); a = np.where(g, np.minimum(1, a * 1.7), a)
    Image.fromarray(np.dstack([c, a * 255]).clip(0, 255).astype('uint8'), 'RGBA').save(os.path.join(OUT, 'badai.webp'), quality=84, method=6, alpha_quality=86)
    S = 160; at = Image.new('RGBA', (S * 4, S))
    for k in range(4):   # gumpal debu
        nn = np.asarray(Image.fromarray((riuh(S, S, (64, 64), 20 + k, False) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(3.2))) / 255.0; yy, xx = np.mgrid[0:S, 0:S] / (S / 2) - 1; d = np.hypot(xx, yy); n5 = riuh(S, S, (70, 70), 40 + k, False); al = np.clip((0.98 - d - (n5 - 0.5) * 2.2) * 1.7, 0, 1) * np.clip((1 - d) * 2.6, 0, 1) ** 1.3; gx = nn - np.roll(nn, (5, 5), (0, 1)); t = np.clip(0.56 - 0.34 * yy - 0.16 * xx + gx * 4.0, 0, 1)[..., None]
        c = np.array([150, 96, 44]) * (1 - t) + np.array([255, 224, 158]) * t; at.paste(Image.fromarray(np.dstack([c, al * 255]).clip(0, 255).astype('uint8'), 'RGBA'), (k * S, 0))
    at.save(os.path.join(OUT, 'debu.webp'), quality=82, method=6, alpha_quality=86)
    for n_ in ('badai', 'debu'): print('tersimpan', n_, os.path.getsize(os.path.join(OUT, n_ + '.webp')))

SEMUA_O = ('raja', 'piramida', 'kobra', 'kumbang', 'kuil', 'jakal', 'pasir')
for n_ in [a for a in sys.argv[1:] if a in SEMUA_O] or SEMUA_O: globals()[n_]()
