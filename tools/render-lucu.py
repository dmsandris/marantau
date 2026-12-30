# Rupa lucu Kedai Rantau: penghuni Kapibara Berendam, Barisan Anak Bebek, Berang-berang Kembar; aura Taman Kupu-kupu, Awan Permen, Surat Cinta.
# Desain orisinal, gaya sama dengan Kelinci Pesulap. Butuh: pip install bpy numpy pillow.
# Pakai: python3 tools/render-lucu.py [kapibara induk anak berang_a berang_b kerang hati jeruk kupu awan permen amplop sayap]  -> web/gambar/lucu/*.webp
# UJI=1 hanya merender bingkai pertama ke /tmp/md (cek rupa).
import os, sys, math, random

_DIR = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_DIR, 'render-rupa-dek.py')).read().split('# ---------------- Maung')[0].split('def maung()')[0])
# alat lama mengunci 3 piksel per satuan; di sini resolusi mengikuti permintaan tiap gambar
_l = open(os.path.join(_DIR, 'render-naga-langit.py')).read(); _l = _l[_l.index('def latar('):]; _l = _l[:_l.index('\n\n')] + '\n'
assert _l.count('    ppu = 3.0\n') == 1; exec(_l.replace('    ppu = 3.0\n', '').replace('samples = 16', 'samples = 24'))
OUT = '/tmp/md' if UJI else os.path.join(_DIR, '..', 'web', 'gambar', 'lucu')
os.makedirs(OUT, exist_ok=True)
_lembar_asli.__globals__['OUT'] = OUT

def mulai(benih=1):
    global P
    P = dict(tepi=[(0.46, 0.37, 0.41), (0.34, 0.29, 0.48), (0.44, 0.33, 0.24)], tanah=(0.20, 0.11, 0.15))
    bersih(); _bahan_asli(); random.seed(benih); M['bulu'] = bahan_bulu()
    def W(n, w, kasar=0.5, sinar=0.12, logam=0.0): M[n] = mat(n, w, logam, kasar, pancar=w, kuat=sinar, noda=False)
    W('hitam', (0.014, 0.008, 0.012), 0.08, 0.0); W('putihk', (1.0, 1.0, 1.0), 0.4, 1.1); W('pinkk', (0.95, 0.30, 0.42), 0.45); W('pipi', (1.0, 0.36, 0.40), 0.7, 0.2)
    W('oranye', (1.0, 0.34, 0.03), 0.4, 0.14); W('daun', (0.10, 0.42, 0.08), 0.5); W('krem', (0.95, 0.80, 0.62), 0.8); W('kuning', (1.0, 0.70, 0.08), 0.75, 0.16); W('mint', (0.28, 0.80, 0.62), 0.6)
    W('kayuk', (0.52, 0.27, 0.11), 0.6, 0.06); W('kayug', (0.36, 0.17, 0.07), 0.6, 0.04); W('bambu', (0.86, 0.62, 0.24), 0.5, 0.08); W('emask', (0.95, 0.62, 0.14), 0.25, 0.05, 1.0)
    W('air', (0.22, 0.70, 0.78), 0.08, 0.25); W('busa', (0.92, 0.98, 1.0), 0.25, 0.3); W('merahm', (0.92, 0.06, 0.16), 0.22, 0.16); W('kertas', (1.0, 0.80, 0.80), 0.7, 0.08); W('kertas2', (0.96, 0.46, 0.56), 0.7, 0.08)
def beri_warna(o, f): warna_titik(o, f); return o
def bulat(p, r, k=(1, 1, 1), m='bulu'): return bola(p, r, m, k)
def campur(a, b, u): u = min(1, max(0, u)); u = u * u * (3 - 2 * u); return tuple(x + (y - x) * u for x, y in zip(a, b))
def lengkung(T, pts, r=0.42, m='hitam'): pipa([T(*p) for p in pts], [r * 0.6, r, r * 0.6] if len(pts) == 3 else [r] * len(pts), m, 7)
def mata_(T, x, y, z, r, buka, sy, arah=0.8):
    """buka 1 = terbuka, 0 = terpejam bahagia (lengkung ke atas), -1 = tidur (lengkung ke bawah). arah = sudut hadap mata dari depan (rad)."""
    nx, ny = math.cos(arah), math.sin(arah) * sy; tx, ty = -ny, nx
    def Q(n, t, h): return (x + nx * n + tx * t, y + ny * n + ty * t, z + h)
    if buka > 0.2:
        bola(T(x, y, z), r, 'hitam', (0.86, 0.86, 1.12 * min(1, buka)))
        d = 1 if sy < 0 else -1; bola(T(*Q(r * 0.62, d * r * 0.30, r * 0.44 * buka)), r * 0.31, 'putihk'); bola(T(*Q(r * 0.66, -d * r * 0.34, -r * 0.40 * buka)), r * 0.15, 'putihk')
    else:
        a = 1 if buka > -0.5 else -1; q = r * 1.05; pipa([T(*Q(r * (0.75 - 0.3 * u * u), q * u, a * q * (0.42 - 0.72 * u * u))) for u in (-1, -0.66, -0.33, 0, 0.33, 0.66, 1)], [r * k for k in (0.13, 0.22, 0.25, 0.26, 0.25, 0.22, 0.13)], 'hitam', 8)
def yawT(sudut, dx=0, dz=0):
    R = Matrix.Rotation(sudut, 3, 'Z')
    def T(x, y, z): v = R @ Vector((x, y, z)); return (v.x + dx, v.y, v.z + dz)
    return T
def simpan(nama, f, x0, x1, z0, z1, ppu): latar(x0, x1, z0, z1, ppu, '%s_%02d' % (nama, f))
def tunggal(nama, *k):
    latar(*k, nama + '_00'); os.replace(os.path.join(OUT, nama + '_00.webp'), os.path.join(OUT, nama + '.webp'))
def rangkai(nama, n, kolom):
    if UJI: return
    _lembar_asli(nama, n, kolom, 90)
def daftar(semua): return semua[:1] if UJI and os.environ.get('SEMUA') != '1' else semua

# ---------------- Kapibara Berendam ----------------
KB = (0.43, 0.235, 0.105); KB2 = (0.62, 0.40, 0.21); KBG = (0.20, 0.10, 0.05)
def kapibara():
    # 0 melek, 1 setengah, 2 terpejam bahagia, 3 telinga bergerak, 4 kaget (jeruk jatuh), 5-6 melambaikan handuk, 7 tidur
    for f in daftar(list(range(8))):
        mulai(3); T = yawT(-0.78); buka = {0: 1, 1: 0.5, 2: 0, 3: 0.5, 4: 1.15, 5: 0, 6: 0, 7: -1}[f]
        # bak kayu
        n = 18; R0, R1, H = 14.2, 16.4, 15.5
        for i in range(n):
            a0, a1 = i / n * math.tau + 0.012, (i + 1) / n * math.tau - 0.012; rows = []
            for z, R in ((0.4, R0), (H, R1), (H + 0.7, R1 - 0.6), (H, R1 - 1.7), (4, R0 - 1.4)): rows.append([(R * math.cos(a0 + (a1 - a0) * k / 4), R * math.sin(a0 + (a1 - a0) * k / 4), z) for k in range(5)])
            jala(rows, 'kayuk' if i % 3 else 'kayug')
        for z in (4.0, 11.6):
            R = R0 + (R1 - R0) * z / H + 0.25; kerucut((0, 0, z - 0.9), (0, 0, z + 0.9), R - 0.05, R + 0.2, 'bambu', 48)
        kerucut((0, 0, H - 3.4), (0, 0, H - 2.4), R1 - 1.8, R1 - 1.75, 'air', 40)
        for i in range(15): a = i * 2.4; r = 10 + 4.0 * ((i * 7) % 5) / 5; bola((r * math.cos(a), r * math.sin(a), H - 2.0), 0.9 + 0.7 * ((i * 3) % 4) / 3, 'busa')
        # badan + kepala: satu kulit
        hz = 27.5
        o = [bulat(T(-2.5, 0, 14), 10.2, (1.02, 1.0, 1.0)), bulat(T(-1.0, 0, 20), 8.2, (1.0, 0.98, 0.9)), bulat(T(0.2, 0, hz), 8.3, (1.12, 1.0, 0.96)), bulat(T(7.0, 0, hz - 1.6), 6.8, (0.98, 0.98, 0.98)), bulat(T(9.6, 0, hz - 0.8), 5.6, (0.75, 1.02, 0.95)), bulat(T(5.4, -3.2, hz - 4.2), 4.3), bulat(T(5.4, 3.2, hz - 4.2), 4.3)]
        for sy in (-1, 1):
            ang = 2.2 if (f == 3 and sy < 0) else 0
            o.append(bulat(T(-3.4 - ang * 0.6, sy * (5.9 + ang * 0.4), hz + 7.2 - ang * 0.5), 2.5, (0.75, 0.95, 1.05)))
        if f in (5, 6):   # lengan dekat terangkat
            ujung = (-6.5, -14.0, 31.0) if f == 5 else (-3.0, -15.0, 31.5); o += [pipa([T(-1, -7, 18), T(-3, -11.5, 22), T(*ujung)], [3.2, 2.7, 2.5], 'bulu', 12), bulat(T(*ujung), 2.9)]
        o = lebur(o, 0.42, 'bulu'); inv = Matrix.Rotation(0.78, 3, 'Z')
        def w(c):
            q = inv @ c; u = campur(KB, KB2, (17.5 - q.z + max(0, q.x) * 0.25) / 9)
            u = campur(u, KBG, (q.x - 10.2) / 3.4 * (1 if q.z > hz - 3.2 else 0.35)); return campur(u, (0.30, 0.15, 0.07), (q.z - hz - 6.6) / 2.0)
        beri_warna(o, w)
        for sy in (-1, 1):
            bola(T(-2.3, sy * 5.7, hz + 7.4), 1.45, 'pinkk', (0.6, 0.8, 1.0))
            mata_(T, 5.2, sy * 6.05, hz + 2.6, 1.75, buka, sy, 1.15); bola(T(7.2, sy * 5.7, hz - 1.6), 1.9, 'pipi', (0.8, 0.55, 0.62))
            bola(T(13.5, sy * 2.0, hz + 1.5), 0.78, 'hitam', (0.6, 0.8, 1.2))
            if not (f in (5, 6) and sy < 0): bola(T(11.0, sy * 6.2, H + 0.9), 2.7, 'kayug', (1.15, 1.0, 0.72))   # cakar di bibir bak
        if f == 4: bola(T(13.6, 0, hz - 3.6), 1.25, 'hitam', (0.5, 0.9, 1.0))
        else:
            lengkung(T, [(13.7, 0, hz - 0.2), (13.9, 0, hz - 1.6), (13.6, 0, hz - 2.6)], 0.3); lengkung(T, [(12.6, -3.2, hz - 2.4), (13.5, -1.5, hz - 3.5), (13.5, 0, hz - 2.6)], 0.32); lengkung(T, [(12.6, 3.2, hz - 2.4), (13.5, 1.5, hz - 3.5), (13.5, 0, hz - 2.6)], 0.32)
        # handuk
        if f in (5, 6):
            c = Vector((-6.5, -15.0, 32.5) if f == 5 else (-3.0, -16.0, 33.0)); s = -1 if f == 5 else 1; rows = []
            for i in range(9): u = i / 8; rows.append([T(c.x + s * (u * 9) + 0.4 * math.sin(v * 5), c.y - 1.2 * math.sin(u * 5 + v * 2), c.z + 2.4 - v * 6.4 + 1.8 * math.sin(u * 4.4)) for v in [j / 6 for j in range(7)]])
            jala(rows, 'pinkk', tebal=0.5)
        else:
            rows = []
            for i in range(12): u = i / 11; ang = -1.92 + 0.62 * u; rows.append([((R1 - 1.9 + 2.5 * min(1, v * 3)) * math.cos(ang), (R1 - 1.9 + 2.5 * min(1, v * 3)) * math.sin(ang), H + 1.4 * math.sin(min(1, v * 3) * math.pi) + 0.4 - max(0, v - 0.33) * 13 + 0.3 * math.sin(u * 9)) for v in [j / 12 for j in range(13)]])
            jala(rows, 'pinkk', tebal=0.6)
            for z in (4.6, 6.0): pipa([((R1 + 0.95 - (H - z) * 0.03) * math.cos(-1.92 + 0.62 * k / 6), (R1 + 0.95 - (H - z) * 0.03) * math.sin(-1.92 + 0.62 * k / 6), z + 1.6) for k in range(7)], [0.34] * 7, 'putihk', 6)
        simpan('kapibara', f, -21, 21, -1, 41, 7.5)
    rangkai('kapibara', 8, 4)
def jeruk():
    mulai(1); bola((0, 0, 0), 4.2, 'oranye', (1.05, 1.05, 0.94)); kerucut((0, 0, 3.6), (0, 0, 5.2), 0.4, 0.3, 'kayug', 8)
    for a in (0.3, 2.6): jala([[(0, -0.2, 4.4), (0, -0.2, 4.4)], [(math.cos(a) * 2.0, -1.2, 5.6), (math.cos(a) * 2.2, 0.8, 5.0)], [(math.cos(a) * 4.0, -0.4, 5.2), (math.cos(a) * 4.0, -0.2, 5.1)]], 'daun', tebal=0.25)
    tunggal('jeruk', -6, 6, -5, 7, 11)

# ---------------- Bebek ----------------
def bebek(jenis):
    # 0-7 berjalan, 8-9 mengepak, 10 (induk: duduk; anak: terpeleset), 11 tidur
    ind = jenis == 'induk'; KW = (0.98, 0.95, 0.90) if ind else (1.0, 0.72, 0.10); KW2 = (0.90, 0.80, 0.70) if ind else (1.0, 0.52, 0.03)
    for f in daftar(list(range(12))):
        mulai(4); M['sayapb'] = mat('sayapb', campur(KW2, KW, 0.45), 0.0, 0.75, pancar=KW, kuat=0.1, noda=False); duduk = f >= 10; goyang = 0.16 * math.sin(f / 8 * math.tau) if f < 8 else 0; bob = 0.7 * abs(math.cos(f / 8 * math.tau)) if f < 8 else 0
        T0 = yawT(-0.86); R = Matrix.Rotation(goyang, 3, 'X'); dz = bob - (4.6 if duduk else 0); jatuh = f == 10 and not ind
        if jatuh: R = Matrix.Rotation(0.95, 3, 'Y') @ R
        def T(x, y, z): v = R @ Vector((x, y, z - 6)); return T0(v.x, v.y, v.z + 6 + dz + (0.6 if jatuh else 0))
        for sy in (-1, 1):   # kaki
            p = f / 8 * math.tau + (0 if sy < 0 else math.pi); fx = 2.8 * math.cos(p) if f < 8 else 0; an = max(0, -math.sin(p)) * 2.2 if f < 8 else 0
            if jatuh: q = T(-7.5, sy * 3.2, 7.5); pipa([T(-4, sy * 2.6, 6), q], [0.8, 0.7], 'oranye', 8); bola(q, 1.9, 'oranye', (0.5, 1.0, 1.2)); continue
            if duduk: bola(T0(4.2, sy * 3.0, 0.9), 1.7, 'oranye', (1.5, 0.9, 0.4)); continue
            pipa([T(0, sy * 2.6, 6), T0(fx, sy * 2.8, 1.4 + an)], [0.85, 0.7], 'oranye', 8)
            jala([[T0(fx - 1.2, sy * 2.8 - 0.4, 1.1 + an), T0(fx - 1.2, sy * 2.8 + 0.4, 1.1 + an)], [T0(fx + 1.4, sy * 2.8 - 1.7, 0.7 + an), T0(fx + 1.4, sy * 2.8 + 1.7, 0.7 + an)], [T0(fx + 3.6, sy * 2.8 - 2.2, 0.5 + an), T0(fx + 3.6, sy * 2.8 + 2.2, 0.5 + an)]], 'oranye', tebal=0.6)
        tidur = f == 11; hx, hz = ((4.4, 20.5) if ind else (3.4, 18.4)); hx, hz = (hx - 1.0, hz - 3.2) if tidur else (hx, hz); hr = 5.6 if ind else 6.3
        o = [bulat(T(-0.6, 0, 9.4), 7.2, (1.22, 1.0, 0.92)), bulat(T(2.8, 0, 11), 5.6, (1.0, 1.0, 1.05)), bulat(T(-8.0, 0, 12.0), 2.6, (1.25, 0.95, 0.75)), bulat(T(-10.4, 0, 13.8), 1.3, (1.2, 0.9, 0.9)), bulat(T(hx, 0, hz), hr, (1.0, 1.0, 0.98)), bulat(T((hx + 2.8) / 2 + 0.6, 0, (hz + 12) / 2), 4.4 if ind else 4.6)]
        o = lebur(o, 0.36, 'bulu'); beri_warna(o, lambda c: campur(KW2, KW, (c.z - 3 - dz) / 8))
        for sy in (-1, 1):   # sayap
            if f in (8, 9):
                a = 1 if f == 8 else -0.1; pts = [T(1.4, sy * 6.2, 11.5), T(-1.5, sy * 10.5, 12.5 + 5 * a), T(-4.5, sy * 13.2, 12.0 + 9 * a)]; pipa(pts, [2.3, 2.5, 0.9], 'sayapb', 12)
            else: pipa([T(2.6, sy * 6.1, 11.2), T(-2.4, sy * 7.3, 10.2), T(-7.0, sy * 6.0, 11.0)], [1.7, 2.7, 0.7], 'sayapb', 12)
        # jambul, paruh, mata, pipi
        if not ind: [pipa([T(hx - 0.6, 0.4 * k, hz + hr - 0.5), T(hx - 1.2 + k, 0.7 * k, hz + hr + 1.6), T(hx + 0.6 + k, k, hz + hr + 2.6)], [0.6, 0.4, 0.12], 'kuning', 6) for k in (-1, 0, 1)]
        bz = hz - 1.0; ng = 0.9 if f in (8, 9) or jatuh else 0
        bola(T(hx + hr + 1.0, 0, bz + 0.2), 2.5, 'oranye', (1.35, 1.12, 0.40)); bola(T(hx + hr + 0.5, 0, bz - 0.7 - ng), 2.2, 'oranye', (1.2, 1.0, 0.32))
        for sy in (-1, 1): mata_(T, hx + hr * 0.62, sy * hr * 0.62, hz + 1.1, 1.35 if ind else 1.6, -1 if tidur else (0 if f in (8, 9) else 1), sy); bola(T(hx + hr * 0.60, sy * hr * 0.76, hz - 1.6), 1.25, 'pipi', (0.7, 0.6, 0.6))
        if ind:   # pita besar di leher, jambul halus
            nx, nz = (hx + 2.8) / 2 + 2.6, (hz + 12) / 2 - 0.6; c = T(nx + 1.4, -4.6, nz)
            for q0, q1, q2 in ((-0.2, -1.4, 2.2), (0.3, 0.2, 2.9), (0.9, 1.8, 2.1)): pipa([T(hx - 0.6 + q0, 0, hz + hr - 0.6), T(hx - 1.4 + q1, 0, hz + hr + q2 * 0.7), T(hx - 2.0 + q1 * 1.3, 0, hz + hr + q2)], [0.75, 0.55, 0.15], 'sayapb', 7)
            pipa([T(nx - 1.0 + 4.9 * math.cos(a), 4.9 * math.sin(a), nz + 0.4 - 0.9 * math.cos(a)) for a in [k / 14 * math.tau for k in range(15)]], [0.85] * 15, 'pinkk', 8)
            for s_ in (-1, 1):
                bola(T(nx + 1.2 + s_ * 2.4, -4.8 + s_ * 1.9, nz + 0.7), 2.3, 'pinkk', (1.0, 0.8, 0.86)); pipa([c, T(nx + 1.3 + s_ * 1.2, -5.2 + s_ * 1.0, nz - 3.6)], [0.7, 0.95], 'pinkk', 8)
            bola(c, 1.25, 'putihk')
        simpan(jenis, f, -16, 16, -1, 31, 6.6)
    rangkai(jenis, 12, 4)

# ---------------- Berang-berang ----------------
BR = (0.30, 0.155, 0.075); BRK = (0.93, 0.76, 0.56)
def berang(jenis):
    # 0-3 bergoyang riang, 4 memegang kerang, 5 melempar, 6 menangkap, 7 gemas, 8-9 melambai, 10 tidur telentang, 11 menggulung
    syal = 'pinkk' if jenis == 'berang_a' else 'mint'
    for f in daftar(list(range(12))):
        mulai(5); M['ekorb'] = mat('ekorb', BR, 0.0, 0.6, pancar=BR, kuat=0.12, noda=False); yw = -0.9 if f != 10 else -0.12; T0 = yawT(yw); g = f / 4 * math.tau if f < 4 else 0; miring = 0.10 * math.sin(g) if f < 4 else 0; bob = 0.6 * abs(math.sin(g)) if f < 4 else (1.2 if f in (5, 6) else 0)
        if f == 10: R = Matrix.Rotation(0.95, 3, 'X') @ Matrix.Rotation(-math.pi / 2 + 0.04, 3, 'Y'); dst = Vector((-14, 0, 7.4))
        else: R = Matrix.Rotation(miring, 3, 'X'); dst = Vector((0, 0, bob))
        def T(x, y, z): v = R @ Vector((x, y, z)) + (Vector((31, 0, 0)) if f == 10 else Vector((0, 0, 0))) + dst; return T0(v.x, v.y, v.z)
        T_ = (lambda x, y, z: tuple(Vector(T(x, y, z)))) 
        buka = {7: 0, 8: 0, 9: 0, 10: -1, 11: -1}.get(f, 1)
        if f == 11:
            o = [bulat((0, 0, 9.5), 9.4), bulat((5.2, -4.5, 12.5), 5.2)]; o = lebur(o, 0.4, 'bulu'); beri_warna(o, lambda c: campur(BR, BRK, (Vector((c.x - 6, c.y + 8.5, c.z - 10)).length * -1 + 6.4) / 3))
            pipa([(-8, -3, 7), (-4, -8.6, 3.4), (4, -9.6, 3.6), (8.5, -6.5, 7)], [2.6, 3.0, 2.4, 0.8], 'ekorb', 12)
            H_ = lambda x, y, z: (5.2 + x, -9.0 + y, 12.5 + z)
            for s in (-1, 1): pipa([H_(s * 2.6 - 1, 0.1, 0.7), H_(s * 2.6, -0.5, 0.0), H_(s * 2.6 + 1, 0.1, 0.7)], [0.25, 0.4, 0.25], 'hitam', 6); bola(H_(s * 4.0, 1.0, -1.6), 1.1, 'pipi', (1, 0.5, 0.6)); bola(H_(s * 4.4, 4.0, 4.4), 1.5, 'kayug')
            bola(H_(0, -0.9, -1.0), 1.0, 'hitam', (1.2, 0.8, 0.8)); pipa([(-2, -8.2, 8.6), (3.5, -8.8, 7.0), (9.4, -5.8, 8.4)], [1.5, 1.8, 1.4], syal, 8)
            simpan(jenis, f, -21, 21, -1, 41, 6.6); continue
        hz = 27.0
        o = [bulat(T_(-0.6, 0, 9.5), 8.0, (0.98, 1.0, 1.12)), bulat(T_(0, 0, 17), 6.2, (0.95, 0.98, 1.0)), bulat(T_(1.0, 0, hz), 7.6, (1.0, 1.12, 0.92)), bulat(T_(6.3, -2.0, hz - 2.4), 3.1, (0.95, 1.1, 0.85)), bulat(T_(6.3, 2.0, hz - 2.4), 3.1, (0.95, 1.1, 0.85))]
        for sy in (-1, 1): o += [bulat(T_(-1.4, sy * 6.9, hz + 4.6), 1.9, (0.7, 1, 1)), bulat(T_(3.6, sy * 4.6, 2.4), 2.9, (1.5, 0.9, 0.75))]
        # ekor
        o.append(pipa([T_(-5, 1.5, 5), T_(-10.5, 3.0, 2.6), T_(-15.5, 3.0, 4.0 + (1.5 * math.sin(g) if f < 4 else 0))], [3.4, 2.9, 1.1], 'bulu', 14))
        ARM = {4: ((8.4, -2.4, 15.5), (8.4, 2.4, 15.5)), 5: ((8.5, -5.5, 26.5), (9.5, 4.5, 26.0)), 6: ((7.8, -5.0, 21.0), (8.6, 4.2, 21.0)), 7: ((5.6, -7.4, 22.6), (5.6, 7.4, 22.6)), 8: ((2.5, -12.0, 27.5), (6.0, 6.0, 12.5)), 9: ((5.5, -11.4, 25.5), (6.0, 6.0, 12.5)), 10: ((7.4, -3.4, 14.0), (7.4, 3.4, 14.0))}.get(f, ((6.6, -5.2 - 0.8 * math.sin(g), 13 + 1.6 * math.sin(g)), (6.6, 5.2 - 0.8 * math.sin(g), 13 - 1.6 * math.sin(g))))
        for sy, t in ((-1, ARM[0]), (1, ARM[1])): s0 = Vector((0.8, sy * 5.0, 18.6)); t = Vector(t); md = s0.lerp(t, 0.5) + Vector((0.4, sy * 1.6, -1.6)); o += [pipa([T_(*s0), T_(*md), T_(*t)], [2.3, 1.95, 1.8], 'bulu', 12), bulat(T_(*t), 2.05)]
        o = lebur(o, 0.38, 'bulu'); Ti = R.inverted(); Y = Matrix.Rotation(-yw, 3, 'Z')
        def w(c):
            q = Ti @ (Y @ c - (Vector((31, 0, 0)) if f == 10 else Vector((0, 0, 0))) - dst)
            perut = 1 - (Vector(((q.x - 6.4) * 0.8, q.y * 1.05, (q.z - 11.5) * 0.62)).length - 4.6) / 1.6; muka = 1 - (Vector(((q.x - 7.2) * 0.8, q.y * 0.80, (q.z - hz + 2.6) * 1.0)).length - 4.3) / 1.4
            return campur(BR, BRK, max(perut, muka))
        beri_warna(o, w)
        bola(T_(9.4, 0, hz - 0.9), 1.25, 'hitam', (0.8, 1.35, 0.9))
        for sy in (-1, 1):
            bola(T_(-0.6, sy * 7.2, hz + 4.7), 1.05, 'pinkk', (0.6, 0.7, 1)); mata_(T_, 6.7, sy * 4.5, hz + 1.2, 1.75, buka, sy); bola(T_(6.4, sy * 6.2, hz - 1.7), 1.6, 'pipi', (0.7, 0.62, 0.62))
            lengkung(T_, [(9.2, sy * 2.4, hz - 3.2), (9.7, sy * 1.2, hz - 3.9), (9.5, 0, hz - 2.8)], 0.27)
            if sy < 0:
                for k in (-1, 1): pipa([T_(8.8, -3.4, hz - 2.6), T_(8.0, -7.4, hz - 2.8 + k * 0.9)], [0.10, 0.04], 'krem', 4)
        # syal
        R_ = 5.9; pipa([T_(0.6 + R_ * math.cos(a), R_ * 1.02 * math.sin(a), 20.4 - 0.7 * math.cos(a)) for a in [k / 16 * math.tau for k in range(17)]], [1.65] * 17, syal, 10)
        ay = 0.8 * math.sin(g + 0.6) if f < 4 else 0; pipa([T_(5.2, -3.6, 20.0), T_(6.8, -5.0 + ay * 0.4, 16.4), T_(7.0, -5.6 + ay, 12.2)], [1.5, 1.7, 1.9], syal, 8); pipa([T_(6.9, -7.1 + ay * 0.6, 13.6), T_(7.6, -4.0 + ay * 0.6, 13.6)], [0.45, 0.45], 'putihk', 6)
        simpan(jenis, f, -21, 21, -1, 41, 6.6)
    rangkai(jenis, 12, 4)
def kerang():   # 0 tertutup, 1 terbuka dengan mutiara
    for f in range(2):
        mulai(1)
        def cangkang(naik, m):
            rows = []
            for i in range(9):
                r = i / 8; rows.append([(r * 4.6 * math.sin(a), -1.6 * math.sin(r * math.pi * 0.62) * (1 + 0.10 * math.cos(a * 11)), r * 4.4 * math.cos(a) * (1 + 0.03 * math.cos(a * 11))) for a in [(-1.25 + 2.5 * j / 32) for j in range(33)]])
            o = jala(rows, m, tebal=0.4); o.rotation_euler = (naik, 0, 0); return o
        if f == 0: cangkang(-0.1, 'pinkk')
        else: cangkang(-0.95, 'pinkk'); cangkang(1.35, 'kertas2'); bola((0, -2.6, 1.5), 1.2, 'putihk')
        bola((0, -0.2, -0.3), 0.9, 'kertas2', (1.6, 0.8, 0.8)); latar(-6, 6, -4, 8, 9, 'kerang_%02d' % f)
    rangkai('kerang', 2, 2)
def _hati(c, s, m, tebal=0.55):
    rows = []
    for i in range(13):
        th = -math.pi / 2 + math.pi * i / 12; k = math.cos(th); y = math.sin(th) * tebal * 5
        rows.append([(c[0] + s * k * 16 * math.sin(a) ** 3 / 16 * 5, c[1] + s * y * (0.6 + 0.4 * k), c[2] + s * k * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16 * 5) for a in [j / 40 * math.tau for j in range(41)]])
    return jala(rows, m)
def hati():   # 0 merah, 1 merah muda, 2 ungu muda
    for f, (n, w) in enumerate((('h0', (0.95, 0.05, 0.16)), ('h1', (1.0, 0.36, 0.52)), ('h2', (0.66, 0.42, 0.98)))):
        mulai(1); M[n] = mat(n, w, 0.0, 0.16, pancar=w, kuat=0.2, noda=False); _hati((0, 0, 0), 1.0, n); latar(-6, 6, -6.4, 5.6, 7, 'hati_%02d' % f)
    rangkai('hati', 3, 3)

# ---------------- Aura ----------------
KUPU = [((1.0, 0.16, 0.42), (1.0, 0.62, 0.74), (0.72, 0.10, 0.36)), ((0.44, 0.20, 1.0), (0.78, 0.66, 1.0), (0.32, 0.14, 0.72)), ((0.06, 0.58, 0.86), (0.55, 0.94, 0.96), (0.05, 0.38, 0.62)), ((1.0, 0.40, 0.06), (1.0, 0.84, 0.40), (0.80, 0.26, 0.10))]
def kupu():   # sayap kanan (dibalik untuk sayap kiri); empat warna
    for f, (inti, terang, tepi) in enumerate(KUPU):
        mulai(1); m = M['bulu']; m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.30
        for pts, pusat in (([(0, 0), (1.6, 4.2), (5.2, 8.6), (9.4, 10.4), (12.0, 9.2), (12.2, 6.0), (10.2, 2.6), (6.4, 0.2), (2.4, -0.6)], (6.6, 5.2)), ([(0, -0.4), (3.2, -0.6), (7.2, -1.2), (9.2, -3.8), (8.6, -7.2), (6.0, -9.2), (3.4, -8.0), (1.6, -4.4)], (5.0, -4.6))):
            tepi_ = mulus([Vector((x, 0, z)) for x, z in pts + pts[:1]], 6); rows = []
            for i in range(11): r = i / 10; rows.append([(pusat[0] + (p.x - pusat[0]) * r, (0 if pusat[1] > 0 else 0.5) - 0.5 * math.cos(r * 1.5), pusat[1] + (p.z - pusat[1]) * r) for p in tepi_])
            o = jala(rows, 'bulu', tebal=0.12); N = len(tepi_)
            at = o.data.color_attributes.new('w', 'FLOAT_COLOR', 'POINT')
            for k, v in enumerate(o.data.vertices):
                r = (k // N) / 10 if k < 11 * N else 0.5; akar = Vector((v.co.x, v.co.z)).length / 13; c = campur(terang, inti, r * 1.7 - 0.1); c = campur(c, tepi, (r - 0.80) / 0.12); c = campur(tepi, c, akar * 5); at.data[k].color = (*c, 1)
            for j in range(2, N - 2, 5):
                p = tepi_[j]; bola((pusat[0] + (p.x - pusat[0]) * 0.915, -0.75, pusat[1] + (p.z - pusat[1]) * 0.915), 0.36, 'putihk')
            for j in range(3, N - 3, 7): p = tepi_[j]; pipa([(0.6, -0.55, 0.2 if pusat[1] > 0 else -0.8), (pusat[0] + (p.x - pusat[0]) * 0.75, -0.75, pusat[1] + (p.z - pusat[1]) * 0.75)], [0.13, 0.04], 'putihk', 4)
        latar(-0.5, 13.5, -10.5, 11.5, 10, 'kupu_%02d' % f)
    rangkai('kupu', 4, 4)
def awan():   # 3 warna x 5 wajah: 0 senyum, 1 kedip, 2 mau bersin, 3 bersin, 4 tidur
    WARNA = [((1.0, 0.44, 0.60), (1.0, 0.86, 0.91)), ((0.36, 0.78, 0.88), (0.86, 0.98, 1.0)), ((0.56, 0.44, 1.0), (0.90, 0.86, 1.0))]
    k = 0
    for wi, (bw, at_) in enumerate(WARNA):
        for f in range(5):
            if UJI and f and wi: continue
            mulai(1); M['bulu'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.34; s = 0.94 if f == 2 else (1.05 if f == 3 else 1)
            o = [bulat((x, y, z * s), r, (1, 0.8, 1)) for x, y, z, r in ((0, 0, 0.5, 7.6), (-8.4, 0.5, -1.6, 5.4), (8.6, 0.5, -1.8, 5.2), (-4.4, 1.5, 4.6, 5.2), (4.4, 1.5, 5.2, 5.8), (13.0, 0.5, -3.4, 3.2), (-12.8, 0.5, -3.4, 3.4), (-3.4, -0.5, -3.0, 5.6), (4.0, -0.5, -3.0, 5.4))]
            beri_warna(lebur(o, 0.42, 'bulu'), lambda c: campur(bw, at_, (c.z + 6) / 10)); T = lambda x, y, z: (x, y - 7.2, z)
            def lk(p, r=0.36): pipa([T(*q) for q in p], [r * 0.6, r, r * 0.6], 'hitam', 7)
            for sx in (-1, 1):
                if f == 0: bola(T(sx * 3.4, 0.2, 0.6), 1.15, 'hitam', (0.85, 0.5, 1.15)); bola(T(sx * 3.4 - 0.35, -0.35, 1.15), 0.4, 'putihk')
                elif f in (1, 4): a = 1 if f == 1 else -1; lk([(sx * 3.4 - 1.1, 0.1, 0.5 - a * 0.35), (sx * 3.4, -0.2, 0.5 + a * 0.45), (sx * 3.4 + 1.1, 0.1, 0.5 - a * 0.35)])
                elif f == 2: lk([(sx * 3.4 - 1.1, 0.1, 0.5 + sx * 0.3), (sx * 3.4, -0.2, 0.6), (sx * 3.4 + 1.1, 0.1, 0.5 - sx * 0.3)])
                else: lk([(sx * 4.4, 0.1, 1.4), (sx * 2.6, -0.2, 0.6), (sx * 4.4, 0.1, -0.2)])
                bola(T(sx * 5.7, 0.5, -1.4), 1.35, 'pipi', (1.1, 0.4, 0.62))
            if f in (0, 1): lk([(-1.2, 0, -1.2), (0, -0.2, -2.1), (1.2, 0, -1.2)])
            elif f == 2: bola(T(0, 0.1, -1.9), 0.9, 'hitam', (0.8, 0.5, 1.0))
            elif f == 3: bola(T(0, 0.1, -2.0), 1.5, 'hitam', (1.2, 0.4, 1.0)); bola(T(0, -0.2, -2.6), 0.8, 'pinkk', (1.2, 0.4, 0.6))
            else: lk([(-0.7, 0, -1.6), (0, -0.2, -2.0), (0.7, 0, -1.6)], 0.3)
            latar(-18, 18, -10, 13, 8.4, 'awan_%02d' % k); k += 1
    rangkai('awan', 15, 5)
def permen():   # 0 bungkus merah muda, 1 bungkus mint, 2 lolipop, 3 bintang
    for f in range(4):
        mulai(1)
        if f < 2:
            m = ('pinkk', 'mint')[f]; bola((0, 0, 0), 2.7, m, (1.15, 1, 1))
            for a in range(3): pipa([(-2.4 + a * 2.4 - 0.7, -2.0, 2.0), (-2.4 + a * 2.4, -2.95 + 0.4 * abs(a - 1), 0), (-2.4 + a * 2.4 + 0.7, -2.0, -2.0)], [0.2, 0.42, 0.2], 'putihk', 6)
            for s in (-1, 1): jala([[(s * 2.8, y, 0.5 * math.sin(y * 2)) for y in (-0.2, 0, 0.2)], [(s * 5.4, -0.4, z) for z in (-2.0, 0, 2.0)]], m, tebal=0.4)
        elif f == 2:
            kerucut((0, 0, -6), (0, 0, 0), 0.4, 0.4, 'putihk', 8); bola((0, 0, 1.6), 3.4, 'pinkk', (1, 0.45, 1)); pts = [(r * math.cos(a), -1.55 + 0.02 * r * r, 1.6 + r * math.sin(a)) for r, a in [(0.3 + 2.7 * i / 30, i * 0.42) for i in range(31)]]; pipa(pts, [0.34] * 31, 'putihk', 6)
        else:
            n = []; 
            for i in range(10): a = math.pi / 2 + i * math.pi / 5; r = 4.6 if i % 2 == 0 else 2.3; n.append((r * math.cos(a), r * math.sin(a)))
            o = lebur([bulat((0, 0, 0), 2.6, (1, 0.6, 1), 'kuning')] + [pipa([(0, 0, 0), (n[i][0] * 0.9, 0, n[i][1] * 0.9)], [1.9, 0.75], 'kuning', 10) for i in range(0, 10, 2)], 0.22, 'kuning')
        latar(-6, 6, -6.4, 5.6, 8, 'permen_%02d' % f)
    rangkai('permen', 4, 4)
def amplop():   # 0 tertutup bersegel hati, 1 mulai terbuka, 2 terbuka dan suratnya naik
    for f in range(3):
        mulai(1); w, h = 9.0, 6.0
        def lem(p, y, m, t=0.35): rows = [[(a[0], y, a[1]) for a in p[:2]], [(a[0], y, a[1]) for a in (p[3], p[2])]]; return jala(rows, m, halus=False, tebal=t)
        lem([(-w, h), (w, h), (w, -h), (-w, -h)], 0.4, 'kertas2')
        if f == 2:
            lem([(-7.4, 10.4), (7.4, 10.4), (7.4, -3), (-7.4, -3)], 0.0, 'putihk'); _hati((0, -0.6, 7.2), 0.42, 'merahm', 0.3)
            for z in (3.6, 2.0): pipa([(-5, -0.4, z), (5, -0.4, z)], [0.2, 0.2], 'kertas2', 5)
        jala([[(-w, -0.7, h), (-w, -0.7, -h)], [(-0.4, -1.2, -0.6), (-0.4, -1.2, -0.8)]], 'kertas', halus=False, tebal=0.3); jala([[(w, -0.7, h), (w, -0.7, -h)], [(0.4, -1.2, -0.6), (0.4, -1.2, -0.8)]], 'kertas', halus=False, tebal=0.3)
        jala([[(-w, -1.0, -h), (w, -1.0, -h)], [(-0.2, -1.7, 0.4), (0.2, -1.7, 0.4)]], 'kertas', halus=False, tebal=0.3)
        z1, y1 = ((-1.4, -2.2), (2.6, -4.2), (13.0, 1.4))[f]; jala([[(-w, -0.9 if f < 2 else 0.6, h), (w, -0.9 if f < 2 else 0.6, h)], [(-0.4, y1, z1), (0.4, y1, z1)]], 'kertas2' if f < 2 else 'kertas', halus=False, tebal=0.35)
        if f < 2: _hati((0, y1 - 0.8, z1 + 0.6), 0.42, 'merahm', 0.4)
        latar(-10.5, 10.5, -7, 14, 9, 'amplop_%02d' % f)
    rangkai('amplop', 3, 3)
def sayap():   # sayap kanan mungil untuk amplop
    mulai(1)
    for lapis, (n, p0, p1, r0, m) in enumerate(((6, 5.0, 11.5, 1.5, 'busa'), (5, 3.0, 7.6, 1.35, 'putihk'), (3, 1.6, 4.6, 1.2, 'kertas'))):
        for i in range(n): a = 1.05 - i * (1.75 / n); q = p1 * (1 - 0.09 * i); pipa([(0.4, -0.5 * lapis, 0), (q * 0.55 * math.cos(a), -0.6 - 0.5 * lapis, q * 0.55 * math.sin(a) + 0.8), (q * math.cos(a), -0.3 - 0.5 * lapis, q * math.sin(a))], [r0 * 0.7, r0, r0 * 0.55], m, 10); bola((q * math.cos(a), -0.3 - 0.5 * lapis, q * math.sin(a)), r0 * 0.56, m)
    tunggal('sayap', -1.5, 12.5, -6, 13, 9)

SEMUA = {'kapibara': kapibara, 'jeruk': jeruk, 'induk': lambda: bebek('induk'), 'anak': lambda: bebek('anak'), 'berang_a': lambda: berang('berang_a'), 'berang_b': lambda: berang('berang_b'), 'kerang': kerang, 'hati': hati, 'kupu': kupu, 'awan': awan, 'permen': permen, 'amplop': amplop, 'sayap': sayap}
if __name__ == '__main__':
    for n in (sys.argv[1:] or list(SEMUA)): SEMUA[n]()
