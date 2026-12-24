# Set Drakula "Sang Count": istana gotik, lambang bermahkota, haluan naga emas, menara buritan, dan tempat lilin emas.
# Desain orisinal (hitam obsidian, emas, beludru merah). Butuh: pip install bpy numpy pillow.
# Pakai: python3 tools/render-drakula.py [nama...]  -> web/gambar/drakula/*.webp
import os, sys, math, random

_DIR = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_DIR, 'render-naga-langit.py')).read().split('# ---------------- naga Eropa')[0])

OUT = os.path.join(_DIR, '..', 'web', 'gambar', 'drakula')
os.makedirs(OUT, exist_ok=True)

def bahan_count():
    M['emas'] = mat('emas', (0.85, 0.55, 0.13), 1.0, 0.24, pancar=(0.55, 0.3, 0.04), kuat=0.16, noda=False)
    M['emastua'] = mat('emastua', (0.34, 0.2, 0.05), 1.0, 0.34, noda=False)
    M['batu'] = mat('batu', (0.055, 0.042, 0.085), 0.3, 0.55)
    M['batu2'] = mat('batu2', (0.028, 0.02, 0.045), 0.3, 0.6)
    M['atap'] = mat('atap', (0.11, 0.006, 0.02), 0.45, 0.34)
    M['lak'] = mat('lak', (0.006, 0.004, 0.008), 0.55, 0.14, noda=False)
    M['beludru'] = mat('beludru', (0.16, 0.003, 0.02), 0.0, 0.7, pancar=(0.3, 0.0, 0.03), kuat=0.2, noda=False)
    M['rubi'] = mat('rubi', (0.6, 0.0, 0.03), 0.3, 0.06, pancar=(0.9, 0.0, 0.05), kuat=0.9, noda=False)
    M['jendela'] = mat('jendela', (0.2, 0.08, 0.0), 0, 0.5, pancar=(1.0, 0.52, 0.1), kuat=1.7)
    M['kacamerah'] = mat('kacamerah', (0.2, 0.0, 0.02), 0, 0.5, pancar=(1.0, 0.04, 0.07), kuat=1.6)
    M['mutiara'] = mat('mutiara', (0.85, 0.82, 0.78), 0.2, 0.16, pancar=(0.6, 0.55, 0.5), kuat=0.2, noda=False)
    M['gading'] = mat('gadingC', (0.85, 0.76, 0.55), 0, 0.45, pancar=(0.75, 0.55, 0.25), kuat=0.3, noda=False)

def potret(x0, x1, z0, z1, ppu, nama, sampel=32, kunci=2.6, tepi=((1.0, 0.12, 0.14), (0.45, 0.2, 1.0), (1.0, 0.5, 0.2))):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
    lebar, tinggi = x1 - x0, z1 - z0; cam.ortho_scale = max(lebar, tinggi)
    o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o)
    o.location = ((x0 + x1) / 2, -600, (z0 + z1) / 2); o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -0.7; mr.inputs['From Max'].default_value = 0.9; nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.12, 0.01, 0.03, 1); e[1].position = 1.0; e[1].color = (0.75, 0.66, 0.62, 1)
    a = rp.color_ramp.elements.new(0.45); a.color = (0.02, 0.012, 0.03, 1)
    b = rp.color_ramp.elements.new(0.68); b.color = (0.36, 0.26, 0.3, 1)
    nt.links.new(mr.outputs['Result'], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], bg.inputs['Color'])
    matahari((-0.45, -0.6, 0.66), (1.0, 0.9, 0.76), kunci)
    matahari((0.75, 0.55, 0.3), tepi[0], 6.0); matahari((-0.72, 0.55, 0.25), tepi[1], 4.6); matahari((0.2, -0.3, -0.92), tepi[2], 1.6)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = sampel; sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = round(lebar * ppu); sc.render.resolution_y = round(tinggi * ppu)
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 90
    sc.render.filepath = os.path.abspath(os.path.join(OUT, nama + '.webp'))
    bpy.ops.render.render(write_still=True)
    print('jadi', nama, sc.render.resolution_x, sc.render.resolution_y, os.path.getsize(sc.render.filepath), flush=True)

def lancet(cx, z0, w, h, n=8):
    """Titik (x,z) lengkung lancip gotik."""
    pts = [(cx - w / 2, z0)]
    for i in range(n + 1):
        u = i / n; pts.append((cx - w / 2 * (1 - u ** 1.7), z0 + h * (0.6 + 0.4 * math.sin(u * math.pi / 2))))
    for i in range(1, n + 1):
        u = 1 - i / n; pts.append((cx + w / 2 * (1 - u ** 1.7), z0 + h * (0.6 + 0.4 * math.sin(u * math.pi / 2))))
    pts.append((cx + w / 2, z0))
    return pts

def bingkai_lancet(pts, y, r, m='emas'):
    lengkung = [(x, y, z) for x, z in pts[1:-1]]                     # busur saja; sisi tegak & dasar lurus
    pipa(lengkung, [r] * len(lengkung), m, 6)
    for a, b in ((pts[0], pts[1]), (pts[-2], pts[-1]), (pts[-1], pts[0])):
        pipa([(a[0], y, a[1]), (b[0], y, b[1])], [r, r], m, 4)

def jendela(cx, z0, w, h, y, kaca='jendela', bingkai=0.0):
    pts = lancet(cx, z0, w, h); r = bingkai or max(0.45, w * 0.09)
    lempeng(pts, y, 0.6, kaca, 0)
    bingkai_lancet(pts, y - 0.9, r)
    pipa([(cx, y - 1.0, z0), (cx, y - 1.0, z0 + h * 0.97)], [r * 0.55] * 2, 'emastua', 4)
    pipa([(cx - w / 2, y - 1.0, z0 + h * 0.48), (cx + w / 2, y - 1.0, z0 + h * 0.48)], [r * 0.55] * 2, 'emastua', 4)

def puncak(x, y, z, t=8.0, r=0.9):
    """Ujung emas: batang, bola, duri."""
    pipa([(x, y, z), (x, y, z + t)], [r, 0.12], 'emas', 6); bola((x, y, z + t * 0.3), r * 1.7, 'emas')

def menara(x, y, z0, z1, r, tinggi_atap, jendela_=True, baris=3):
    kerucut((x, y, z0), (x, y, z1), r * 1.06, r, 'batu', 8)
    for z, rr, m in ((z1, r * 1.3, 'emastua'), (z1 + 2.2, r * 1.22, 'batu2'), (z0 + (z1 - z0) * 0.55, r * 1.12, 'emastua')):
        kerucut((x, y, z - 1.1), (x, y, z + 1.1), rr, rr, m, 8)
    kerucut((x, y, z1 + 3), (x, y, z1 + 3 + tinggi_atap), r * 1.24, 0.15, 'atap', 8)
    for sd in (-1, 0, 1):                                            # lis emas di rusuk atap
        pipa([(x + sd * r * 0.86, y - r * (1.0 if not sd else 0.75), z1 + 3.5), (x, y - 0.4, z1 + 3 + tinggi_atap)], [0.55, 0.15], 'emas', 4)
    puncak(x, y - 0.3, z1 + 2 + tinggi_atap, 9 + r * 0.3, 0.8 + r * 0.02)
    for k in range(8):                                               # pinakel keliling
        a = k / 8 * math.tau + 0.2
        if math.sin(a) > 0.3: continue
        px, py = x + r * 1.22 * math.cos(a), y + r * 1.22 * math.sin(a)
        kerucut((px, py, z1 + 2), (px, py, z1 + 9), 1.3, 0.1, 'emas', 6)
    if jendela_:
        for k in range(baris):
            z = z0 + (z1 - z0) * (0.18 + 0.72 * k / max(1, baris)) 
            jendela(x, z, r * 0.52, min(17, (z1 - z0) / baris * 0.62), y - r * 1.09)

def tembok(x0, x1, z0, z1, y, tebal=14):
    lempeng([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y, tebal, 'batu', 0.6)
    n = max(2, int((x1 - x0) / 8))
    for i in range(n):
        a = x0 + (x1 - x0) * i / n
        lempeng([(a, z1), (a + (x1 - x0) / n * 0.6, z1), (a + (x1 - x0) / n * 0.6, z1 + 5), (a, z1 + 5)], y - 1, tebal, 'batu2', 0.3)
    pipa([(x0, y - tebal - 0.6, z1 - 3), (x1, y - tebal - 0.6, z1 - 3)], [0.8, 0.8], 'emastua', 4)

# ---------------- istana: menjulang di belakang kapal (z=0 = permukaan air) ----------------
def istana():
    global P
    bersih(); _bahan_asli(); random.seed(12); bahan_count()
    # karang
    for i in range(70):
        x = random.uniform(-168, 168); z = random.uniform(-4, 20) * (1 - abs(x) / 260)
        o = bola((x, 36 + random.uniform(-12, 14), z), random.uniform(9, 22), 'batu2', (1.0, 0.8, random.uniform(0.6, 1.1)))
    tembok(-150, -46, 14, 56, 36); tembok(46, 150, 14, 56, 36)
    for x in (-118, -96, -74, 74, 96, 118): jendela(x, 27, 7, 19, 21)
    # badan utama
    lempeng([(-44, 14), (44, 14), (44, 132), (-44, 132)], 40, 20, 'batu', 1.0)
    lempeng([(-48, 132), (48, 132), (48, 138), (-48, 138)], 40, 24, 'emastua', 0.8)
    lempeng([(-42, 138), (42, 138), (0, 196)], 40, 16, 'atap', 0.6)
    pipa([(-44, 22, 138), (0, 22, 198), (44, 22, 138)], [1.6, 2.0, 1.6], 'emas', 4) if False else None
    for sd in (-1, 1):
        pipa([(sd * 43, 22, 139), (sd * 0.2, 22, 197)], [1.5, 1.1], 'emas', 4)
        for k in range(1, 7):                                        # duri tepi atap
            u = k / 7; kerucut((sd * 43 * (1 - u), 24, 139 + 58 * u), (sd * (43 * (1 - u) + 4.5), 24, 139 + 58 * u + 7), 1.2, 0.1, 'emas', 6)
    menara(0, 34, 138, 206, 13, 52, True, 2)                        # menara induk
    for sd in (-1, 1):
        menara(sd * 45, 20, 14, 160, 11.5, 46, True, 4)
        menara(sd * 88, 30, 30, 128, 9.5, 40, True, 3)
        menara(sd * 142, 24, 8, 98, 13, 44, True, 3)
        menara(sd * 115, 44, 40, 110, 6, 30, True, 2)
        menara(sd * 24, 28, 120, 172, 5.5, 26, True, 1)
        # penopang layang
        pipa([(sd * 140, 26, 70), (sd * 112, 26, 96), (sd * 92, 28, 100)], [2.6, 2.0, 2.0], 'batu', 10)
        pipa([(sd * 86, 26, 108), (sd * 66, 24, 132), (sd * 48, 22, 136)], [2.4, 1.8, 1.8], 'batu', 10)
    # jendela mawar kaca patri
    zc, R, y = 112.0, 17.0, 18.0
    bola((0, y + 1.5, zc), R, 'kacamerah', (1, 0.08, 1)); bola((0, y - 0.6, zc), R * 0.42, 'jendela', (1, 0.1, 1))
    for r_, t_ in ((R, 1.5), (R * 0.72, 0.6), (R * 0.42, 0.8)):
        cincin((0, y - 2, zc), r_, t_, 'emas', (math.pi / 2, 0, 0))
    for k in range(12):
        a = k / 12 * math.tau
        pipa([(R * 0.42 * math.cos(a), y - 2, zc + R * 0.42 * math.sin(a)), (R * math.cos(a), y - 2, zc + R * math.sin(a))], [0.55, 0.55], 'emas', 4)
        bola((R * 0.86 * math.cos(a + math.pi / 12), y - 2, zc + R * 0.86 * math.sin(a + math.pi / 12)), 1.5, 'emas')
    for k in range(6):                                               # kelopak mawar
        a = k / 6 * math.tau + math.pi / 2
        cincin((R * 0.57 * math.cos(a), y - 2.4, zc + R * 0.57 * math.sin(a)), R * 0.2, 0.75, 'emas', (math.pi / 2, 0, 0))
    for x in (-30, 30): jendela(x, 66, 11, 46, 19)
    for x in (-16, 0, 16): jendela(x, 55, 8.5, 30, 19)
    # gerbang
    gerbang = lancet(0, 12, 30, 40)
    lempeng(gerbang, 19, 1.5, 'jendela', 0)
    bingkai_lancet(gerbang, 16, 2.0)
    for x in (-9, -3, 3, 9): pipa([(x, 16.4, 12), (x, 16.4, 46 - abs(x) * 0.7)], [0.7, 0.7], 'lak', 4)
    for z in (20, 30): pipa([(-14, 16.2, z), (14, 16.2, z)], [0.7, 0.7], 'lak', 4)
    potret(-176, 176, -6, 278, 3.0, 'istana', 28)

# ---------------- lambang: mahkota, perisai berbatu rubi, sayap kelelawar emas ----------------
def sayap_kelelawar(sd, pangkal, jari, y, tebal_tulang, nama_selaput='beludru'):
    """pangkal (x,z), jari = daftar ujung (x,z) dari atas ke bawah; selaput bergerigi di antara ujung."""
    px, pz = pangkal; siku = (jari[0][0] * 0.55 + px * 0.45, max(jari[0][1], pz) + 5)
    tepi = [(px, pz + 3), siku, jari[0]]
    for i in range(len(jari) - 1):
        a, b = jari[i], jari[i + 1]
        for k in range(1, 9):
            u = k / 9; s = math.sin(u * math.pi)
            tepi.append((a[0] + (b[0] - a[0]) * u + (px - (a[0] + b[0]) / 2) * 0.28 * s, a[1] + (b[1] - a[1]) * u + (pz - (a[1] + b[1]) / 2) * 0.28 * s))
        tepi.append(b)
    tepi.append((px, pz - 6))
    lempeng([(sd * x, z) for x, z in tepi], y + 1.2, 1.0, nama_selaput, 0.25, 2)
    pipa([(sd * px, y - 0.6, pz), (sd * siku[0], y - 0.8, siku[1]), (sd * jari[0][0], y - 0.8, jari[0][1])], [tebal_tulang * 1.5, tebal_tulang * 1.1, 0.15], 'emas', 10)
    for q in jari[1:]:
        pipa([(sd * siku[0], y - 0.6, siku[1]), (sd * (siku[0] + q[0]) / 2, y - 0.6, (siku[1] + q[1]) / 2 + 3), (sd * q[0], y - 0.6, q[1])], [tebal_tulang * 0.9, tebal_tulang * 0.6, 0.12], 'emas', 10)
        bola((sd * q[0], y - 0.6, q[1]), tebal_tulang * 0.55, 'emas')
    pipa([(sd * siku[0], y - 1, siku[1]), (sd * (siku[0] - 1), y - 1, siku[1] + 6), (sd * (siku[0] + 3), y - 1, siku[1] + 8)], [tebal_tulang, tebal_tulang * 0.6, 0.1], 'emas', 8)
    pipa([(sd * x, y - 0.2, z) for x, z in tepi[2:]], [tebal_tulang * 0.32] * (len(tepi) - 2), 'emastua', 4)

def lambang():
    bersih(); _bahan_asli(); bahan_count()
    for sd in (-1, 1):
        sayap_kelelawar(sd, (9, 0), [(45, 18), (44, -1), (34, -13), (21, -18)], 3, 1.5)
    perisai = [(-13, 11), (13, 11), (13.5, -2), (11, -11), (6, -18), (0, -23), (-6, -18), (-11, -11), (-13.5, -2)]
    lempeng(perisai, 0, 4, 'lak', 1.4)
    for k, r in ((1.0, 1.55), (0.76, 0.6)):
        pt = [(x * k, -3, (z + 4) * k - 4) for x, z in perisai]
        pt = [(x, -5 + (1 - k) * -1, z) for x, y_, z in pt]
        pipa(pt + [pt[0]], [r] * (len(pt) + 1), 'emas', 4)
    bola((0, -5.5, -4), 6.2, 'rubi', (0.82, 0.55, 1.15))
    cincin((0, -6.6, -4), 6.6, 0.9, 'emas', (math.pi / 2, 0, 0)) 
    for a in range(4):
        u = a / 4 * math.tau + math.pi / 4
        pipa([(math.cos(u) * 6.4, -7.5, -4 + math.sin(u) * 8), (math.cos(u) * 3.6, -9, -4 + math.sin(u) * 4.6)], [0.9, 0.2], 'emas', 6)
    # mahkota
    lempeng([(-13, 12.5), (13, 12.5), (14.5, 18), (-14.5, 18)], -1, 5, 'emas', 0.7)
    lempeng([(-11, 18), (11, 18), (7, 25), (0, 27), (-7, 25)], 2, 2, 'beludru', 0.6)
    for x, t in ((-14, 27), (-7, 29), (0, 33), (7, 29), (14, 27)):
        pipa([(x * 0.9, -5, 17), (x * 1.04, -5, (17 + t) / 2), (x, -5, t)], [1.9, 1.0, 0.45], 'emas', 8)
        bola((x, -5.5, t + 1.0), 1.5, 'mutiara')
    pipa([(-12.6, -5.5, 18), (-6, -6, 24), (0, -6, 31), (6, -6, 24), (12.6, -5.5, 18)], [0.6] * 5, 'emas', 8)
    for x, r, m in ((-9, 1.6, 'mutiara'), (-4.5, 1.9, 'rubi'), (0, 2.5, 'rubi'), (4.5, 1.9, 'rubi'), (9, 1.6, 'mutiara')):
        bola((x, -6.4, 15.3), r, m)
    for z in (12.6, 18): pipa([(-14.2, -6, z), (14.2, -6, z)], [0.75, 0.75], 'emas', 4)
    potret(-48, 48, -26, 37, 7.0, 'lambang', 40, 2.4)

# ---------------- haluan: naga emas Ordo (menghadap +x; (0,0) = pangkal di haluan) ----------------
def haluan():
    bersih(); _bahan_asli(); bahan_count(); random.seed(5)
    leher = [(-9, 0, -3), (2, 0, -5), (11, 0, 0), (13, 0, 10), (14, 0, 19), (20, 0, 25)]
    pipa(leher, [6.5, 6.2, 5.4, 4.4, 3.8, 3.9], 'emas', 24)
    jalur = mulus([Vector(p) for p in leher], 8)
    for i in range(3, len(jalur) - 3, 2):                            # sisik dada dan duri tengkuk
        p = jalur[i]; d = (jalur[i + 1] - jalur[i - 1]).normalized(); n = Vector((-d.z, 0, d.x))
        r = 6.4 - 2.6 * i / len(jalur)
        kerucut(tuple(p + n * r * 0.8), tuple(p + n * (r + 5.5) - d * 3.5), 1.3, 0.08, 'emas', 6)
        pipa([tuple(p - n * r * 0.2 + Vector((0, -r * 0.98, 0)) - d * 1.2), tuple(p - n * r * 0.9 + Vector((0, -r * 0.55, 0)))], [0.55, 0.3], 'emastua', 6)
    bola((21.5, 0, 26), 5.2, 'emas', (1.15, 0.9, 0.9))
    pipa([(22, 0, 28), (29, 0, 27.5), (36, 0, 25)], [4.2, 2.7, 1.1], 'emas', 12)          # moncong atas
    pipa([(22, 0, 22.5), (28, 0, 20), (33, 0, 18)], [2.8, 1.8, 0.7], 'emas', 12)          # rahang bawah
    pipa([(23, -3.4, 24.6), (29, -2.6, 23), (34, -1.4, 22.4)], [1.0, 0.8, 0.3], 'beludru', 8)
    for x, z in ((27, 24.6), (30.5, 24.2), (33, 23.6)):
        kerucut((x, -2.2, z), (x + 0.3, -2.2, z - 2.8), 0.55, 0.05, 'mutiara', 6)
    bola((23.6, -4.6, 27.6), 1.35, 'rubi'); pipa([(21, -4.6, 29.2), (24, -5.2, 30), (27, -4.4, 28.6)], [0.5, 1.0, 0.2], 'emastua', 8)
    for yy, ln in ((-3, 1.0), (3, 0.85)):
        pipa([(20, yy, 30), (13, yy * 1.3, 36 * ln), (5, yy * 1.5, 37.5 * ln)], [1.9, 1.1, 0.1], 'emastua', 14)
        pipa([(19, yy, 27), (12, yy * 1.4, 28), (8, yy * 1.6, 31)], [1.2, 0.7, 0.1], 'emas', 10)
    sayap_kelelawar(1, (3, 2), [(-22, 34), (-28, 21), (-27, 9), (-18, 0)], -6.5, 1.3)
    pipa([(-6, 0, -4), (-16, 0, -10), (-20, 0, -18), (-13, 0, -21), (-9, 0, -17), (-12, 0, -14)], [5.0, 3.6, 2.6, 1.8, 1.0, 0.4], 'emas', 18)   # ekor mengikal
    for x in (7, 15):                                                # cakar mencengkeram rubi
        pipa([(x - 2, -5, -1), (x, -7.5, -5), (11 + (x - 11) * 0.4, -8, -10)], [2.0, 1.2, 0.3], 'emas', 8)
    bola((11, -6, -7), 4.2, 'rubi'); cincin((11, -6, -7), 4.6, 0.55, 'emas', (math.pi / 2, 0, 0))
    potret(-32, 40, -24, 41, 6.0, 'haluan', 40, 2.4)

# ---------------- menara buritan: anjungan gotik kecil berjendela menyala ----------------
def buritan():
    bersih(); _bahan_asli(); bahan_count()
    lempeng([(-17, -3), (17, -3), (19, 2), (-19, 2)], 0, 6, 'emas', 0.6)
    for x in (-13, -6, 0, 6, 13): pipa([(x, -3, -3), (x * 0.82, -3, -8.5)], [1.4, 0.2], 'emastua', 8)
    lempeng([(-16, 2), (16, 2), (16, 23), (-16, 23)], 1, 6, 'lak', 0.8)
    for x, w, h in ((-10, 7, 17), (0, 8.4, 19), (10, 7, 17)): jendela(x, 3.5, w, h, -5.6, 'jendela', 0.75)
    for x in (-16, -5.2, 5.2, 16):
        pipa([(x, -6.6, 2), (x, -6.6, 24)], [1.1, 0.9], 'emas', 4); kerucut((x, -6.6, 25), (x, -6.6, 33), 1.3, 0.1, 'emas', 6)
    lempeng([(-18.5, 23), (18.5, 23), (17.5, 26.5), (-17.5, 26.5)], -1, 7, 'emas', 0.5)
    for x, r, t in ((-10.5, 5.0, 14), (0, 6.2, 21), (10.5, 5.0, 14)):
        kerucut((x, 0, 26), (x, 0, 29), r, r * 0.95, 'batu', 8)
        kerucut((x, 0, 29), (x, 0, 29 + t), r * 1.08, 0.1, 'atap', 8)
        pipa([(x, -r, 29.4), (x, -0.4, 29 + t)], [0.45, 0.12], 'emas', 4)
        puncak(x, -0.4, 28 + t, 6, 0.65)
    bola((0, -7.2, 24.6), 2.0, 'rubi'); cincin((0, -7.2, 24.6), 2.3, 0.45, 'emas', (math.pi / 2, 0, 0))
    potret(-22, 22, -10, 60, 6.5, 'buritan', 40, 2.4)

# ---------------- tempat lilin emas bercabang tiga (nyala digambar di kanvas) ----------------
def kandil():
    bersih(); _bahan_asli(); bahan_count()
    pipa([(0, 0, -17), (0, 0, -9), (0, 0, 1)], [1.0, 1.7, 1.0], 'emas', 12)
    bola((0, 0, -10), 2.3, 'emas'); bola((0, -2, -10), 1.0, 'rubi'); bola((0, 0, -17.5), 1.7, 'emas')
    pipa([(0, 0, -19), (0, 0, -23)], [0.9, 0.1], 'emas', 6)
    for sd in (-1, 1):
        pipa([(0, 0, -7), (sd * 5, 0, -10), (sd * 9.4, 0, -6), (sd * 9.5, 0, -1)], [1.0, 0.95, 0.9, 0.8], 'emas', 18)
        pipa([(sd * 1.5, 0, -12), (sd * 6, 0, -15), (sd * 8.5, 0, -12.5), (sd * 6.5, 0, -11)], [0.55, 0.5, 0.4, 0.15], 'emas', 14)
    for x, z in ((-9.5, 0), (0, 3.5), (9.5, 0)):
        kerucut((x, 0, z - 1.6), (x, 0, z), 1.2, 3.1, 'emas', 16); cincin((x, 0, z), 3.0, 0.45, 'emas')
        kerucut((x, 0, z), (x, 0, z + 8.5), 1.65, 1.55, 'gading', 14)
        pipa([(x - 1.2, -1.4, z + 8.3), (x - 1.5, -1.6, z + 5.6)], [0.55, 0.3], 'gading', 6)
    potret(-14, 14, -24, 14, 7.0, 'kandil', 40, 2.6)

SEMUA = {'istana': istana, 'lambang': lambang, 'haluan': haluan, 'buritan': buritan, 'kandil': kandil}
for n in (sys.argv[1:] or SEMUA):
    SEMUA[n]()
