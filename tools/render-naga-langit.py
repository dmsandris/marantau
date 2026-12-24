# Penghuni Naga Langit (Kedai Rantau): 3 naga Eropa (model naga Set Naga Hitam, warna berbeda) dan
# 3 Shenlong (model baru, gaya render sama). Desain orisinal. Butuh: pip install bpy numpy pillow
# Pakai: python3 tools/render-naga-langit.py [nama ...]   -> web/gambar/naga/*.webp
# UJI=1 hanya merender bingkai 0 ke /tmp/naga (cek rupa sebelum merender semua).
import os, sys, math, random, shutil, tempfile

_DIR = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_DIR, 'render-naga.py')).read().split('SEMUA = {')[0])

UJI = os.environ.get('UJI') == '1'
ASLI = os.path.join(_DIR, '..', 'web', 'gambar', 'naga')
OUT = '/tmp/naga' if UJI else ASLI
_bahan_asli, _lembar_asli = bahan, lembar

# warna: (dasar bahan), pancar = warna retakan/nyala, tepi = tiga lampu pinggir, tanah = langit bawah
EROPA = {
    'eropa_hitam': dict(sisik=(0.010, 0.009, 0.012), besar=(0.016, 0.011, 0.014), lempeng=(0.035, 0.022, 0.028), perut=(0.075, 0.045, 0.05), tanduk=(0.16, 0.11, 0.075),
                        selaput=(0.035, 0.007, 0.012), pancar=(1.0, 0.12, 0.02), mata=(1.0, 0.36, 0.02), inti=(1.0, 0.75, 0.4), tepi=[(1.0, 0.14, 0.05), (0.5, 0.06, 0.2), (0.9, 0.1, 0.02)], tanah=(0.3, 0.03, 0.02)),
    'eropa_biru': dict(sisik=(0.004, 0.045, 0.2), besar=(0.006, 0.06, 0.26), lempeng=(0.008, 0.09, 0.34), perut=(0.19, 0.42, 0.66), tanduk=(0.5, 0.66, 0.8),
                       selaput=(0.006, 0.09, 0.36), pancar=(0.08, 0.7, 1.0), mata=(0.35, 0.95, 1.0), inti=(0.7, 0.95, 1.0), tepi=[(0.2, 0.75, 1.0), (0.05, 0.3, 1.0), (0.04, 0.35, 1.0)], tanah=(0.02, 0.2, 0.6)),
    'eropa_merah': dict(sisik=(0.22, 0.008, 0.004), besar=(0.3, 0.012, 0.005), lempeng=(0.38, 0.02, 0.006), perut=(0.62, 0.27, 0.05), tanduk=(0.66, 0.46, 0.2),
                        selaput=(0.3, 0.025, 0.004), pancar=(1.0, 0.36, 0.02), mata=(1.0, 0.78, 0.08), inti=(1.0, 0.85, 0.45), tepi=[(1.0, 0.42, 0.08), (1.0, 0.12, 0.03), (1.0, 0.25, 0.02)], tanah=(0.55, 0.09, 0.01)),
}
TIMUR = {
    'timur_merah': dict(sisik=(0.36, 0.006, 0.004), logam=0.45, kasar=0.24, perut=(0.83, 0.5, 0.07), sirip=(0.004, 0.11, 0.62), surai=(0.006, 0.16, 0.8), tanduk=(0.85, 0.55, 0.1),
                        pancar=(1.0, 0.45, 0.03), retak=0.0, mata=(1.0, 0.82, 0.2), mutiara=(1.0, 0.45, 0.05), tepi=[(1.0, 0.5, 0.15), (0.15, 0.4, 1.0), (1.0, 0.3, 0.05)], tanah=(0.45, 0.08, 0.02)),
    'timur_hitam': dict(sisik=(0.009, 0.008, 0.011), logam=0.75, kasar=0.2, perut=(0.8, 0.5, 0.08), sirip=(0.78, 0.47, 0.05), surai=(0.86, 0.56, 0.08), tanduk=(0.85, 0.58, 0.14),
                        pancar=(1.0, 0.55, 0.03), retak=1.2, mata=(1.0, 0.16, 0.02), mutiara=(1.0, 0.55, 0.05), tepi=[(1.0, 0.68, 0.2), (0.8, 0.4, 0.05), (1.0, 0.5, 0.08)], tanah=(0.3, 0.16, 0.02)),
    'timur_perak': dict(sisik=(0.66, 0.76, 0.88), logam=1.0, kasar=0.13, perut=(0.05, 0.32, 0.86), sirip=(0.008, 0.24, 0.9), surai=(0.12, 0.58, 1.0), tanduk=(0.82, 0.9, 1.0),
                        pancar=(0.15, 0.7, 1.0), retak=0.0, mata=(0.3, 0.9, 1.0), mutiara=(0.12, 0.6, 1.0), tepi=[(0.55, 0.85, 1.0), (0.05, 0.35, 1.0), (0.6, 0.8, 1.0)], tanah=(0.06, 0.3, 0.75)),
}
P = {}

def ubah(nama, warna=None, pancar=None, logam=None, kasar=None):
    b = M[nama].node_tree.nodes['Principled BSDF']
    if warna is not None:
        b.inputs['Base Color'].default_value = (*warna, 1)
        for n in M[nama].node_tree.nodes:   # bahan bernoda: ramp warnanya ikut diganti
            if n.type == 'VALTORGB' and b.inputs['Base Color'].is_linked:
                e = n.color_ramp.elements
                if len(e) == 2: e[0].color = (*[c * 0.34 for c in warna], 1); e[1].color = (*warna, 1)
    if pancar is not None: b.inputs['Emission Color'].default_value = (*pancar, 1)
    if logam is not None: b.inputs['Metallic'].default_value = logam
    if kasar is not None: b.inputs['Roughness'].default_value = kasar

def latar(x0, x1, z0, z1, ppu, nama, sampel=48, rim=True):
    """Seperti panggung naga asli, tetapi warna cahaya pinggir mengikuti naganya."""
    f = int(nama.rsplit('_', 1)[1])
    if UJI and f: return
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
    e[0].position = 0.0; e[0].color = (*P['tanah'], 1); e[1].position = 1.0; e[1].color = (0.66, 0.72, 0.86, 1)
    a = rp.color_ramp.elements.new(0.45); a.color = (0.018, 0.018, 0.035, 1)
    b = rp.color_ramp.elements.new(0.68); b.color = (0.28, 0.3, 0.4, 1)
    nt.links.new(mr.outputs['Result'], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], bg.inputs['Color'])
    matahari((-0.3, -0.55, 0.78), (0.95, 0.95, 1.0), 3.4)
    t = P['tepi']
    matahari((0.75, 0.55, 0.3), t[0], 6.5); matahari((-0.7, 0.55, 0.25), t[1], 4.0); matahari((0.25, -0.2, -0.94), t[2], 3.0)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    ppu = 3.0
    sc.render.resolution_x = round(lebar * ppu); sc.render.resolution_y = round(tinggi * ppu)
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 90
    sc.render.filepath = os.path.abspath(os.path.join(OUT, nama + '.webp'))
    bpy.ops.render.render(write_still=True)
    print('jadi', nama, sc.render.resolution_x, sc.render.resolution_y, flush=True)

# ---------------- naga Eropa: model terbang() asli, warnanya diganti ----------------
def eropa(nama):
    global bahan, lembar, P, OUT
    P = EROPA[nama]
    if UJI: lembar = lambda *a, **k: None
    def bahan_warna():
        _bahan_asli()
        ubah('sisik', P['sisik'], P['pancar']); ubah('sisikbesar', P['besar'], P['pancar']); ubah('selaput', P['selaput'], P['pancar'])
        ubah('lempeng', P['lempeng']); ubah('perut', P['perut']); ubah('tanduk', P['tanduk'])
        ubah('mata', pancar=P['mata']); ubah('inti', pancar=P['inti']); ubah('biru', pancar=P['pancar'])
    bahan = bahan_warna
    if UJI: terbang(); os.replace(os.path.join(OUT, 'terbang_00.webp'), os.path.join(OUT, nama + '.webp')); return
    # terbang() menamai lembarnya 'terbang' (milik Set Naga Hitam): rangkai di folder sementara agar aslinya tidak tertimpa
    asli = OUT
    with tempfile.TemporaryDirectory() as tmp:
        OUT = tmp; terbang(); shutil.move(os.path.join(tmp, 'terbang.webp'), os.path.join(asli, nama + '.webp'))
    OUT = asli

# ---------------- naga Tionghoa: badan panjang melilit, 12 bingkai ----------------
def helai(pangkal, arah, panjang, lebar, nama_mat, lengkung=0.14):
    """Lidah api pipih berujung runcing (surai, sirip, jumbai)."""
    p = Vector(pangkal); d = Vector(arah).normalized(); s = d.cross(Vector((0, -1, 0))).normalized(); baris = []
    for i in range(12):
        u = i / 11
        w = lebar * (0.55 + 1.9 * u) * (1 - u) ** 1.25 + 0.06
        c = p + d * (panjang * u) + s * (lengkung * panjang * math.sin(u * math.pi * 1.35) * u)
        baris.append([tuple(c - s * w / 2 + Vector((0, 0.2, 0))), tuple(c + Vector((0, -0.55, 0))), tuple(c + s * w / 2 + Vector((0, 0.2, 0)))])
    jala(baris, nama_mat, tebal=0.35)

def kepala_timur(p0, ang, s=1.0):
    """Kepala di ujung leher p0 (x, z), menghadap +x, condong ang radian."""
    ca, sa = math.cos(ang), math.sin(ang)
    def T(x, y, z): return (p0[0] + (x * ca - z * sa) * s, y * s, p0[1] + (x * sa + z * ca) * s)
    def loft(prof, nama_mat):
        rows = []
        for q in mulus([Vector(p) for p in prof], 5):
            x, zc, rz, ry = q
            rows.append([T(x, ry * math.sin(t), zc + rz * math.cos(t)) for t in [j / 36 * math.tau for j in range(36)]])
        jala(rows, nama_mat, tutup=True)
    loft([(-4, 0.5, 5.2, 5.0), (1, 2.4, 7.4, 6.6), (7, 2.6, 6.0, 5.6), (12, 1.0, 3.8, 4.2), (18, 1.0, 3.2, 3.9), (23, 2.4, 3.8, 3.8), (26, 2.2, 2.4, 2.4), (27.4, 1.6, 0.4, 0.5)], 'sisik')
    loft([(-2, -5.0, 3.4, 4.4), (4, -6.6, 2.8, 4.0), (10, -7.8, 2.1, 3.2), (16, -8.2, 1.7, 2.6), (20.5, -7.6, 1.5, 1.8), (22.4, -7.2, 0.3, 0.3)], 'perut')
    bola(T(8, 0, -3.6), 2.6 * s, 'rongga', (2.6, 0.9, 0.55))
    pipa([T(6, -1, -5.6), T(13, -1.4, -6.2), T(19, -1.6, -5.2), T(24, -1.8, -6.6)], [1.3 * s, 1.1 * s, 0.9 * s, 0.25 * s], 'lidah', 8)
    for x, z, pj in [(11, -1.6, 2.2), (15, -2.0, 1.8), (19, -2.0, 2.0), (22.6, -0.8, 4.4)]:
        for sy in (-1, 1): kerucut(T(x, sy * 2.8, z), T(x - 0.4, sy * 3.1, z - pj), (0.5 + pj * 0.1) * s, 0.02, 'gigi', 8)
    for x, pj in [(12, 1.6), (16, 1.6), (19.6, 3.6)]:
        for sy in (-1, 1): kerucut(T(x, sy * 2.0, -7.0), T(x, sy * 2.3, -7.0 + pj), (0.45 + pj * 0.09) * s, 0.02, 'gigi', 8)
    # hidung naik + lubang
    bola(T(24.6, -2.2, 4.4), 1.9 * s, 'sisik', (1.1, 0.8, 0.9)); bola(T(25.6, -3.7, 4.6), 0.7 * s, 'hitam')
    # mata besar menyala + alis tebal
    bola(T(6.4, -5.2, 4.2), 2.3 * s, 'mata', (1.15, 0.6, 1.0)); bola(T(7.2, -6.6, 4.1), 1.05 * s, 'hitam', (0.8, 0.5, 1.15)); bola(T(7.8, -7.2, 4.9), 0.36 * s, 'inti')
    tanduk([Vector(T(11.6, -4.0, 6.0)), Vector(T(7.6, -6.4, 8.2)), Vector(T(2.6, -6.2, 8.0)), Vector(T(-4.0, -5.6, 10.6))], 1.7 * s, 'surai', False)
    # tanduk rusa bercabang
    for sy, g, m_ in [(-3.0, 0.0, 'tanduk'), (3.0, 4.0, 'tanduk')]:
        tanduk([Vector(T(1 + g, sy, 7)), Vector(T(-5 + g, sy * 1.4, 14)), Vector(T(-13 + g, sy * 1.7, 17)), Vector(T(-22 + g, sy * 1.8, 17.6))], 2.3 * s, m_, False)
        tanduk([Vector(T(-6 + g, sy * 1.5, 14.6)), Vector(T(-7 + g, sy * 1.6, 20)), Vector(T(-12 + g, sy * 1.6, 23.6))], 1.5 * s, m_, False)
        tanduk([Vector(T(-15 + g, sy * 1.7, 17.2)), Vector(T(-18 + g, sy * 1.8, 21.4))], 1.0 * s, m_, False)
    # telinga, surai api, janggut
    bulu(T(0, -6.0, 3.6), Vector(T(-10, 0, 10)) - Vector(T(0, 0, 0)), 9 * s, 4.6 * s, 'sisik', 0.1)
    random.seed(31)
    for i, (x, y, z, dx, dz, pj, lb) in enumerate([(-1, -3, 7, -1, 0.55, 19, 5.4), (-3, -5, 3, -1, 0.2, 23, 6.0), (-3, -5.6, -1, -1, -0.12, 22, 5.8), (-1, -5, -4, -1, -0.45, 19, 5.2), (1, 3, 8, -1, 0.75, 17, 4.8), (-3, 3, 0, -1, 0.05, 21, 5.6),
                                                   (3, -3.6, -8.6, -0.7, -1, 12, 3.8), (8, -3.0, -9.6, -0.55, -1, 11, 3.4), (13, -2.4, -9.8, -0.45, -1, 8, 2.6)]):
        d = Vector(T(dx, 0, dz)) - Vector(T(0, 0, 0))
        helai(T(x, y, z), d, pj * s * 1.12, lb * s, 'surai', 0.2 * math.sin(P['fase'] + i * 1.3))
    # kumis panjang melambai
    for sy, arah in [(-4.4, 1), (3.6, -1)]:
        a = math.sin(P['fase'] + (0 if arah > 0 else 2)) * 4
        pipa([T(23.5, sy, 1.6), T(33, sy * 1.6, 8 * arah + a * 0.5), T(26, sy * 1.9, 17 * arah + a * 0.3), T(10, sy * 2.0, 15 * arah - a), T(-4, sy * 2.0, 18 * arah - a * 1.4)], [1.0 * s, 0.85 * s, 0.7 * s, 0.45 * s, 0.08 * s], 'surai', 10)
    return T

def kaki_timur(x, z, maju, sy, goyang):
    a = Vector((x, sy, z)); b = a + Vector((maju * 6 + goyang * 2, sy * 0.3, -10.5)); c = b + Vector((maju * 9, sy * 0.1, -3.5 + goyang))
    bola(tuple(a), 3.9, 'sisik', (1.1, 0.8, 1.2))
    pipa([tuple(a), tuple(b), tuple(c)], [3.4, 2.3, 1.7], 'sisik', 8)
    helai(tuple(b), (-maju * 0.9 - 0.5, 0, 0.5), 13, 4.0, 'surai', 0.2)
    bola(tuple(c), 2.0, 'perut')
    for i, (dx, dz) in enumerate([(5.0, 2.6), (6.0, -0.6), (4.4, -3.6), (-3.2, -2.6)]):
        u = c + Vector((dx * maju, sy * 0.1 * (i % 2), dz))
        pipa([tuple(c), tuple((c + u) / 2 + Vector((0, 0, 1.0))), tuple(u)], [1.2, 0.95, 0.7], 'sisik', 6)
        tanduk([u, u + Vector((1.8 * maju, 0, -0.2)), u + Vector((2.4 * maju, 0, -3.0))], 0.75, 'gigi', False)

# jalur badan (x, kedalaman, z) dari ujung ekor ke leher: ekor mengulur, satu lilitan penuh, lalu leher naik.
# Kedalaman membuat bagian lilitan yang belakang lewat di balik yang depan.
BIDANG = (-246, 148, -54, 68)   # x0, x1, z0, z1 bingkai
JALUR = [(-200, 0, 4), (-176, 0, -14), (-150, 0, 4), (-124, 0, 15), (-98, 3, -4), (-68, 9, -20), (-36, 12, -13), (-19, 12, 11), (-28, 9, 36),
         (-54, 3, 45), (-78, -4, 31), (-80, -9, 5), (-62, -13, -16), (-32, -13, -24), (-2, -7, -15), (22, -2, 7), (44, 0, 17), (62, 0, 10), (76, 0, 14)]
LANGKAH = 9

def badan_timur(h):
    """Tabung bersisik berkedalaman: h = Vector(x, y, z, jari)."""
    rows, rusuk = [], []
    for i, q in enumerate(h):
        c = Vector((q.x, q.y, q.z)); r = q.w
        a = h[min(i + 1, len(h) - 1)]; b = h[max(i - 1, 0)]
        d = Vector((a.x - b.x, 0, a.z - b.z)).normalized(); naik = Vector((-d.z, 0, d.x))
        rows.append([tuple(c + naik * (math.cos(t) * r) + Vector((0, math.sin(t) * r * 0.82, 0))) for t in [j / 36 * math.tau for j in range(36)]])
        rusuk.append((c, d, naik, r))
    jala(rows, 'sisik', tutup=True)
    for i in range(1, len(rusuk) - 1):   # lempeng perut, rapat dan membungkus sisi yang terlihat
        c, d, naik, r = rusuk[i]
        if r > 1.2:
            pipa([tuple(c - naik * r * 0.3 + Vector((0, -r * 0.8, 0)) + d * r * 0.14), tuple(c - naik * r * 0.72 + Vector((0, -r * 0.66, 0))), tuple(c - naik * r * 1.02 + Vector((0, -r * 0.2, 0)) - d * r * 0.1)], [r * 0.09, r * 0.2, r * 0.13], 'perut', 6)
    return rusuk

def jalur_timur(fase):
    """Jalur + gelombang yang merambat dari kepala ke ekor (mengulur dan meliuk, berulang mulus)."""
    dasar = mulus([Vector(p) for p in JALUR], LANGKAH)
    n = len(dasar); jarak = [0.0]
    for i in range(1, n): jarak.append(jarak[-1] + (dasar[i] - dasar[i - 1]).length)
    h = []
    for i, p in enumerate(dasar):
        u = jarak[i] / jarak[-1]
        a = dasar[min(i + 1, n - 1)]; b = dasar[max(i - 1, 0)]
        d = Vector((a.x - b.x, 0, a.z - b.z)).normalized(); naik = Vector((-d.z, 0, d.x))
        amp = 9.0 * (1 - u / 0.3) + 4.0 * (u / 0.3) if u < 0.3 else 4.0 if u < 0.8 else 4.0 - 2.5 * (u - 0.8) / 0.2
        c = p + naik * (amp * math.sin(jarak[i] / 92 * math.tau + fase))
        r = 0.7 + 7.7 * (u / 0.32) ** 0.75 if u < 0.32 else 8.4 if u < 0.84 else 8.4 - 2.8 * (u - 0.84) / 0.16
        h.append(Vector((c.x, c.y, c.z, r)))
    return h

def timur(nama):
    global P
    P = dict(TIMUR[nama])
    for f in range(1 if UJI else 12):
        bersih(); _bahan_asli(); random.seed(21)
        M['sisik'] = bersisik('sisikT', P['sisik'], P['logam'], P['kasar'], 0.55, 0.75, P['retak'])
        ubah('sisik', pancar=P['pancar'])
        M['perut'] = mat('perutT', P['perut'], 0.95, 0.24, noda=False); M['sirip'] = mat('siripT', P['sirip'], 0.55, 0.28, noda=False)
        M['surai'] = mat('suraiT', P['surai'], 0.35, 0.34, noda=False); ubah('tanduk', P['tanduk'], logam=1.0, kasar=0.24)
        M['lidah'] = mat('lidahT', (0.5, 0.02, 0.04), 0, 0.4, noda=False)
        ubah('mata', pancar=P['mata']); ubah('inti', pancar=(1, 1, 1))
        M['mutiara'] = mat('mutiaraT', (0.6, 0.6, 0.6), 0.2, 0.15, pancar=P['mutiara'], kuat=1.05)
        fase = f / 12 * math.tau; P['fase'] = fase
        h = jalur_timur(fase)
        rusuk = badan_timur(h)
        # sirip punggung berlidah api
        for i in range(8, len(rusuk) - 6, 4):
            c, d, naik, r = rusuk[i]
            helai(tuple(c + naik * r * 0.75), tuple(naik - d * 1.0), r * 1.5 + 2.5, r * 0.85 + 1.4, 'sirip', 0.2)
        ekor = rusuk[1][0]; d0 = (rusuk[0][0] - rusuk[9][0]).normalized()
        for k, (putar, pj) in enumerate([(-0.75, 20), (-0.35, 28), (0.0, 34), (0.38, 26), (0.8, 18)]):
            d = Matrix.Rotation(putar + math.sin(fase + k) * 0.1, 3, 'Y') @ d0
            helai(tuple(ekor + Vector((0, (k % 2) * 0.8 - 0.4, 0))), tuple(d), pj * 1.1, 7.0, 'surai', 0.22 * math.sin(fase + k * 1.7))
        for cp, maju, sisi, gy in [(3.4, -1, 5.0, 1.9), (15.6, 1, 5.0, 0.6), (3.0, -1, -7.0, 0.0), (15.1, 1, -7.0, 3.6)]:
            q = h[int(cp * LANGKAH)]
            kaki_timur(q.x, q.z - q.w * 0.45, maju, q.y + sisi, math.sin(fase + gy))
        ujung = h[-1]; lalu = h[-12]
        kepala_timur((ujung.x - 1, ujung.z), max(-0.2, min(0.2, math.atan2(ujung.z - lalu.z, ujung.x - lalu.x) * 0.4)), 1.3)
        # mutiara berpusar di depan moncong
        mx, mz = ujung.x + 55, ujung.z - 3 + math.sin(fase) * 3.5
        bola((mx, 0, mz), 5.6, 'mutiara')
        for k in range(3):
            a = fase + k * math.tau / 3
            pts = [(mx + math.cos(a - j * 0.42) * (7.0 + j * 1.6), -1.0, mz + math.sin(a - j * 0.42) * (7.0 + j * 1.6)) for j in range(5)]
            pipa(pts, [1.6, 1.25, 0.9, 0.5, 0.08], 'mutiara', 8)
        cahaya((mx, -9, mz), P['mutiara'], 260, 1.5)
        latar(*BIDANG, 2.6, '%s_%02d' % (nama, f))
    if UJI: os.replace(os.path.join(OUT, nama + '_00.webp'), os.path.join(OUT, nama + '.webp'))
    else: _lembar_asli(nama, 12, 2, 84)

# ---------------- semburan api merah (bentuk sama dengan semburan biru) ----------------
def napas_merah():
    global OUT, _warna_api
    asli_warna, asli_out = _warna_api, OUT
    _warna_api = lambda panas, stop=None: asli_warna(panas, [(0, (60, 2, 0, 0)), (0.12, (130, 10, 4, 90)), (0.32, (225, 34, 8, 210)), (0.56, (255, 112, 16, 245)), (0.8, (255, 206, 70, 255)), (1, (255, 248, 205, 255))])
    with tempfile.TemporaryDirectory() as tmp:
        OUT = tmp; napas(); shutil.move(os.path.join(tmp, 'napas.webp'), os.path.join(asli_out, 'napas_merah.webp'))
    _warna_api, OUT = asli_warna, asli_out

os.makedirs(OUT, exist_ok=True)
for n in (sys.argv[1:] or list(EROPA) + list(TIMUR) + ['napas_merah']):
    if n in EROPA: eropa(n)
    elif n in TIMUR: timur(n)
    else: napas_merah()
