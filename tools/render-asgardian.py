# Set Asgardian Guard (hadiah tamat Saga 6): putih gading dan emas, zirah pengawal istana.
# Desain orisinal: perisai pengawal, tameng sisi, pelindung haluan, gapura dan daun pintunya.
# Butuh: pip install bpy numpy pillow.  Pakai: python3 tools/render-asgardian.py [nama...]  -> web/gambar/asgardian/*.webp
import os, sys, math, random

_DIR = os.path.dirname(os.path.abspath(__file__))
_s = open(os.path.join(_DIR, 'render-drakula.py')).read().split('# ---------------- istana')[0]
_s = _s.replace("(0.12, 0.01, 0.03, 1)", "(0.10, 0.07, 0.04, 1)").replace("(0.75, 0.66, 0.62, 1)", "(1.0, 0.97, 0.9, 1)").replace("(0.02, 0.012, 0.03, 1)", "(0.05, 0.045, 0.05, 1)").replace("(0.36, 0.26, 0.3, 1)", "(0.55, 0.52, 0.5, 1)")
exec(_s)
OUT = os.path.join(_DIR, '..', 'web', 'gambar', 'asgardian')
os.makedirs(OUT, exist_ok=True)
TEPI = ((1.0, 0.86, 0.6), (0.7, 0.8, 1.0), (1.0, 0.82, 0.55))

def bahan_ag():
    M['emas'] = mat('emas', (0.74, 0.50, 0.17), 1.0, 0.24, pancar=(0.5, 0.32, 0.09), kuat=0.08, noda=False)
    M['emastua'] = mat('emastua', (0.42, 0.25, 0.07), 1.0, 0.36, noda=False)
    M['gading'] = mat('gadingG', (0.88, 0.83, 0.70), 0.12, 0.27, noda=False)
    M['gading2'] = mat('gading2', (0.62, 0.56, 0.44), 0.12, 0.38, noda=False)
    M['permata'] = mat('permata', (0.95, 0.75, 0.3), 0.2, 0.08, pancar=(1.0, 0.72, 0.25), kuat=0.9, noda=False)

def mulai():
    bersih(); _bahan_asli(); bahan_ag()

def pigura(pts, y, r, m='emas'):
    for a, b in zip(pts, pts[1:] + pts[:1]): pipa([(a[0], y, a[1]), (b[0], y, b[1])], [r, r], m, 4)
    for a in pts: bola((a[0], y, a[1]), r * 1.05, m)

def skala(pts, k, cz=0.0): return [(x * k, (z - cz) * k + cz) for x, z in pts]

def bintang8(cx, y, cz, R, m='emas'):   # bunga angin delapan ujung, cembung
    for k in range(8):
        a = k * math.tau / 8 + math.pi / 2; L_ = R if k % 2 == 0 else R * 0.58; w = R * (0.17 if k % 2 == 0 else 0.13)
        lempeng([(cx + math.cos(a) * L_, cz + math.sin(a) * L_), (cx + math.cos(a + 1.57) * w, cz + math.sin(a + 1.57) * w), (cx, cz), (cx + math.cos(a - 1.57) * w, cz + math.sin(a - 1.57) * w)], y, R * 0.12, m, R * 0.03)

BADAN = [(-15, 17), (-9, 19.5), (0, 21.5), (9, 19.5), (15, 17), (16, 4), (13.6, -8), (8, -17), (0, -24), (-8, -17), (-13.6, -8), (-16, 4)]

def tombak(x0, z0, x1, z1, y):
    d = Vector((x1 - x0, 0, z1 - z0)).normalized(); n = Vector((-d.z, 0, d.x)); u = Vector((x1, y, z1))
    pipa([(x0, y, z0), (x1, y, z1)], [0.85, 0.85], 'gading2', 8)
    for t in (0.06, 0.5, 0.94): p = Vector((x0, y, z0)).lerp(u, t); bola(tuple(p), 1.35, 'emas')
    p0, p1, p2, p3 = u, u + d * 3.5 + n * 2.5, u + d * 13, u + d * 3.5 - n * 2.5
    lempeng([(p0.x, p0.z), (p1.x, p1.z), (p2.x, p2.z), (p3.x, p3.z)], y, 1.6, 'emas', 0.4)

def perisai():   # lambang layar dan panji
    mulai()
    tombak(-23, -23, 21, 21, 6); tombak(23, -23, -21, 21, 8)
    lempeng(BADAN, 0, 5, 'gading', 1.6)
    lempeng(skala([p for p in BADAN], 0.70, -1), -4, 2.2, 'gading2', 0.7)
    pigura(BADAN, -4.6, 1.7); pigura(skala(BADAN, 0.72, -1), -6, 0.65)
    for x, z in skala(BADAN, 0.87, -0.6): bola((x, -5.6, z), 0.85, 'emas')
    bintang8(0, -7, 0.5, 11.5); cincin((0, -7.2, 0.5), 6.2, 0.6, 'emas', (math.pi / 2, 0, 0)); bola((0, -8.4, 0.5), 2.5, 'permata')
    potret(-36, 36, -36, 36, 7.0, 'perisai', 48, 3.0, TEPI)

def tameng():   # tameng bundar yang berjajar di sisi lambung
    mulai()
    bola((0, 2, 0), 10, 'gading', (1, 0.42, 1)); cincin((0, -0.4, 0), 9.4, 1.35, 'emas', (math.pi / 2, 0, 0)); cincin((0, -3.0, 0), 5.8, 0.45, 'emas', (math.pi / 2, 0, 0))
    for k in range(4):
        a = k * math.tau / 4 + math.pi / 4; pipa([(math.cos(a) * 3, -4.0, math.sin(a) * 3), (math.cos(a) * 8.6, -1.8, math.sin(a) * 8.6)], [0.9, 0.7], 'emas', 6)
    bola((0, -3.2, 0), 2.9, 'emas'); bola((0, -5.6, 0), 1.1, 'permata')
    potret(-12, 12, -12, 12, 8.0, 'tameng', 40, 3.0, TEPI)

def haluan():   # pelat dada haluan: tiga lapis pelat, dan mata tombak. (0,0) = pangkal haluan, menghadap +x
    mulai()
    for k in range(3):
        dx, s = k * 8.5, 1 - k * 0.17
        P_ = [(-15 + dx, 12 * s + 3), (0 + dx, 15 * s + 3), (13 + dx, 5 * s + 1), (15 + dx, -2), (3 + dx, -13 * s), (-12 + dx, -15 * s)]
        lempeng(P_, 6 - k * 3.5, 4.5, 'gading' if k % 2 == 0 else 'gading2', 1.2); pigura(P_, 1.6 - k * 3.5, 0.95)
        for x, z in skala(P_, 0.8, 0)[1:4]: bola((x + dx * 0.2, -0.4 - k * 3.5, z), 0.95, 'emas')
    pipa([(12, -6, 1), (30, -6, 5)], [3.0, 1.9], 'emas', 14); cincin((28, -6, 4.6), 2.5, 0.9, 'emastua', (0, math.pi / 2 - 0.2, 0))
    lempeng([(29, 4.6), (34, 10.2), (52, 9.4), (35, 1.6)], -6, 2.4, 'emas', 0.6); pipa([(31, -8.2, 5.2), (50, -7.6, 9.1)], [0.9, 0.15], 'emastua', 4)
    potret(-20, 54, -20, 24, 6.5, 'haluan', 44, 3.0, TEPI)

def daun():   # satu daun gerbang; engsel di kiri (x=0), rapat di kanan (x=42)
    mulai()
    atas = [(42 * i / 10, 84 + 36 * math.sqrt(max(0.0, 1 - (1 - i / 10) ** 2))) for i in range(10, -1, -1)]   # mengikuti lengkung gapura
    lempeng([(0, 0), (42, 0)] + atas, 4, 6, 'gading', 0.6)
    pigura([(1.2, 1.2), (41, 1.2)] + [(min(41, max(1.2, x)), z - 1.4) for x, z in atas], -2, 1.5)
    for z in (6, 34, 62):
        P_ = [(6, z), (34, z), (34, z + 23), (6, z + 23)]; lempeng(P_, -2.4, 1.6, 'gading2', 0.8); pigura(P_, -3.4, 0.8); bintang8(20, -4.2, z + 11.5, 8.0)
    for z in (31, 59, 88): lempeng([(0, z - 1.6), (41, z - 1.6), (41, z + 1.6), (0, z + 1.6)], -3, 2.4, 'emas', 0.5); [bola((x, -5, z), 1.0, 'emastua') for x in (4, 12, 28, 37)]
    cincin((36, -6, 50), 3.6, 0.8, 'emas', (math.pi / 2, 0, 0))
    potret(-3, 45, -3, 121, 4.0, 'daun', 40, 3.0, TEPI)

def gapura():   # tiang dan busur; lubang pintunya selebar 84
    mulai()
    for sd in (-1, 1):
        pipa([(sd * 52, 8, 0), (sd * 52, 8, 104)], [9, 8.4], 'gading', 28)
        for k in range(7): a = -math.pi * (0.12 + 0.127 * k); pipa([(sd * 52 + math.cos(a) * 9, 8 + math.sin(a) * 9, 10), (sd * 52 + math.cos(a) * 8.6, 8 + math.sin(a) * 8.6, 96)], [0.55, 0.55], 'emastua', 6)
        for z, r in ((4, 12), (9, 10.6), (97, 10.4), (103, 12.4)): kerucut((sd * 52, 8, z - 2.4), (sd * 52, 8, z + 2.4), r, r, 'emas', 32)
        kerucut((sd * 52, 8, 105), (sd * 52, 8, 113), 11.5, 9, 'gading', 28); bola((sd * 52, 8, 119), 7.4, 'emas'); kerucut((sd * 52, 8, 124), (sd * 52, 8, 140), 2.4, 0.1, 'emas', 10)
    luar = [(-58, 104)] + [(-58 * math.cos(math.pi * i / 20), 104 + 42 * math.sin(math.pi * i / 20)) for i in range(1, 20)] + [(58, 104)]
    dalam = [(-42, 84)] + [(-42 * math.cos(math.pi * i / 20), 84 + 36 * math.sin(math.pi * i / 20)) for i in range(1, 20)] + [(42, 84)]
    for i in range(20): lempeng([luar[i], luar[i + 1], dalam[i + 1], dalam[i]], 14, 12, 'gading' if i % 2 else 'gading2', 0.6)
    pipa([(x, 1, z) for x, z in luar], [2.0] * 21, 'emas', 10); pipa([(x, 1, z) for x, z in dalam], [1.6] * 21, 'emas', 10)
    B = [(x * 0.95, z * 0.95 + 138) for x, z in BADAN]; lempeng(B, -2, 5, 'gading', 1.4); pigura(B, -6.4, 1.6); bintang8(0, -8, 138, 11); bola((0, -9.6, 138), 2.4, 'permata')
    potret(-68, 68, -2, 164, 4.0, 'gapura', 40, 3.0, TEPI)

if __name__ == '__main__':
    semua = dict(perisai=perisai, tameng=tameng, haluan=haluan, daun=daun, gapura=gapura)
    for n in (sys.argv[1:] or semua): semua[n]()
