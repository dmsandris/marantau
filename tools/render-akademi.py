# Render aset 3D orisinal Set Akademi Bintang (Blender sebagai modul Python: pip install bpy).
# Pakai: python3 tools/render-akademi.py [nama ...]   -> web/gambar/akademi/*.webp
# Satuan model = satuan gambar kapal (x ke depan, z ke atas), kamera ortografis dari samping.
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix

_DIR = os.path.dirname(os.path.abspath(__file__))
# pinjam pembantu bentuk (obj, lempeng, pipa, kerucut, bola, cincin, lampu) dari alat Set Penyihir Besi
exec(open(os.path.join(_DIR, 'render-penyihir.py')).read().split('# ---------------- lentera')[0])
OUT = os.path.join(_DIR, '..', 'web', 'gambar', 'akademi')

SIAN = (0.12, 0.72, 1.0)
UNGU = (0.34, 0.08, 1.0)

def bahan():
    M['nila'] = mat('nila', (0.022, 0.032, 0.16), 0.15, 0.55)
    M['nilagelap'] = mat('nilagelap', (0.008, 0.012, 0.062), 0.1, 0.6)
    M['ungu'] = mat('ungu', (0.12, 0.028, 0.34), 0.25, 0.45)
    M['emas'] = mat('emas', (0.72, 0.46, 0.11), 1, 0.3)
    M['perak'] = mat('perak', (0.52, 0.6, 0.76), 1, 0.26)
    M['bulu'] = mat('bulu', (0.16, 0.23, 0.46), 0.85, 0.36)
    M['bulumuda'] = mat('bulumuda', (0.5, 0.6, 0.82), 0.8, 0.34)
    M['batu'] = mat('batu', (0.052, 0.072, 0.17), 0.1, 0.72)
    M['batugelap'] = mat('batugelap', (0.018, 0.026, 0.07), 0.1, 0.78)
    M['kayu'] = mat('kayu', (0.07, 0.035, 0.025), 0.05, 0.6)
    M['kulit'] = mat('kulit', (0.42, 0.22, 0.14), 0, 0.65, noda=False)
    M['uban'] = mat('uban', (0.62, 0.68, 0.82), 0.15, 0.42)
    M['kertas'] = mat('kertas', (0.45, 0.4, 0.33), 0, 0.85)
    M['sian'] = mat('sian', (0, 0, 0), 0, 0.5, pancar=SIAN, kuat=1.6)
    M['inti'] = mat('inti', (0, 0, 0), 0, 0.5, pancar=(0.62, 0.92, 1.0), kuat=1.9)
    M['lembayung'] = mat('lembayung', (0, 0, 0), 0, 0.5, pancar=UNGU, kuat=1.5)
    M['jendela'] = mat('jendela', (0, 0, 0), 0, 0.5, pancar=(1.0, 0.55, 0.14), kuat=1.25)
    M['hitam'] = mat('hitam', (0.004, 0.004, 0.009), 0, 0.7, noda=False)
    M['jubah'] = kain_bintang('jubah', (0.016, 0.026, 0.15))
    M['jubahdalam'] = kain_bintang('jubahdalam', (0.085, 0.02, 0.24))

def kain_bintang(nama, warna):
    """Beludru dengan titik-titik bintang menyala."""
    m = mat(nama, warna, 0.1, 0.62)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    v = nt.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 0.62
    nt.links.new(tc.outputs['Object'], v.inputs['Vector'])
    k = nt.nodes.new('ShaderNodeMath'); k.operation = 'LESS_THAN'; k.inputs[1].default_value = 0.13
    nt.links.new(v.outputs['Distance'], k.inputs[0])
    kuat = nt.nodes.new('ShaderNodeMath'); kuat.operation = 'MULTIPLY'; kuat.inputs[1].default_value = 2.2
    nt.links.new(k.outputs[0], kuat.inputs[0])
    b.inputs['Emission Color'].default_value = (0.55, 0.82, 1.0, 1)
    nt.links.new(kuat.outputs[0], b.inputs['Emission Strength'])
    return m

def jala(titik, nama_mat, tutup=False, halus=True, tebal=0.0):
    """Permukaan dari baris titik (grid); tutup = tiap baris melingkar."""
    n, k = len(titik), len(titik[0])
    verts = [p for baris in titik for p in baris]
    faces = []
    for i in range(n - 1):
        for j in range(k if tutup else k - 1):
            a, b_ = i * k + j, i * k + (j + 1) % k
            faces.append((a, b_, b_ + k, a + k))
    me = bpy.data.meshes.new('j'); me.from_pydata(verts, [], faces); me.update()
    me.materials.append(M[nama_mat])
    for f in me.polygons: f.use_smooth = halus
    o = obj('j', me)
    if tebal:
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = tebal; md.offset = 0
    return o

def bulu(pangkal, arah, panjang, lebar, nama_mat, lengkung=0.12):
    """Sehelai bulu pipih meruncing di bidang menghadap kamera."""
    p = Vector(pangkal); d = Vector(arah).normalized()
    s = d.cross(Vector((0, -1, 0))).normalized()
    baris = []
    for i in range(9):
        u = i / 8
        w = lebar * math.sin(min(1.0, u * 0.92 + 0.08) * math.pi) ** 0.7 * (1 - u * 0.35)
        c = p + d * (panjang * u) + s * (lengkung * panjang * u * u)
        baris.append([tuple(c - s * w / 2 + Vector((0, 0.25, 0))), tuple(c + Vector((0, -0.45, 0))), tuple(c + s * w / 2 + Vector((0, 0.25, 0)))])
    jala(baris, nama_mat, tebal=0.3)

def bintang(p, r, nama_mat, ujung=4, dalam=0.3, putar=0.0, tebal=0.6):
    x, y, z = p
    pts = []
    for i in range(ujung * 2):
        a = putar + i / (ujung * 2) * math.tau + math.pi / 2
        rr = r if i % 2 == 0 else r * dalam
        pts.append((x + math.cos(a) * rr, z + math.sin(a) * rr))
    return lempeng(pts, y, tebal, nama_mat, 0.18, 2)

def panggung(x0, x1, z0, z1, ppu, nama, sampel=48, naik=0.0, rim=True):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
    lebar, tinggi = x1 - x0, z1 - z0
    cam.ortho_scale = max(lebar, tinggi)
    o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o)
    tengah = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2))
    o.location = tengah + Vector((0, -400 * math.cos(naik), 400 * math.sin(naik)))
    o.rotation_euler = (math.pi / 2 - naik, 0, 0); sc.camera = o
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -0.6; mr.inputs['From Max'].default_value = 0.9; nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.035, 0.012, 0.09, 1); e[1].position = 1.0; e[1].color = (0.55, 0.68, 0.95, 1)
    a = rp.color_ramp.elements.new(0.46); a.color = (0.05, 0.06, 0.13, 1)
    b = rp.color_ramp.elements.new(0.6); b.color = (0.4, 0.46, 0.66, 1)
    nt.links.new(mr.outputs['Result'], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.9
    matahari((-0.55, -0.65, 0.62), (0.96, 0.95, 1.0), 3.4)
    if rim:
        matahari((0.85, 0.45, 0.15), (0.05, 0.7, 1.0), 5.0)          # pinggiran sian dari belakang-kanan
        matahari((-0.85, 0.5, -0.1), (0.42, 0.1, 1.0), 3.2)          # pinggiran ungu dari belakang-kiri
    sc.render.engine = 'CYCLES'; sc.cycles.samples = sampel; sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = round(lebar * ppu); sc.render.resolution_y = round(tinggi * ppu)
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 90
    sc.render.filepath = os.path.abspath(os.path.join(OUT, nama + '.webp'))
    bpy.ops.render.render(write_still=True)
    print('jadi', nama, sc.render.resolution_x, sc.render.resolution_y, os.path.getsize(sc.render.filepath), flush=True)

def lembar(nama, n, kolom, mutu=88):
    """Satukan bingkai nama_00.. menjadi satu lembar sprite."""
    from PIL import Image
    berkas = [os.path.join(OUT, '%s_%02d.webp' % (nama, i)) for i in range(n)]
    W, H = Image.open(berkas[0]).size
    s = Image.new('RGBA', (W * kolom, H * ((n + kolom - 1) // kolom)))
    for i, f in enumerate(berkas):
        s.paste(Image.open(f).convert('RGBA'), ((i % kolom) * W, (i // kolom) * H)); os.remove(f)
    s.save(os.path.join(OUT, nama + '.webp'), quality=mutu, method=6)

# ---------------- penghuni: Penyihir Rasi (kaki di z=0, menghadap +x) ----------------
def penyihir():
    bersih(); bahan(); random.seed(3)
    # jubah: cincin berlipat
    prof = [(0.0, 11.4, 8.2, 0.6), (5, 10.0, 7.4, 0.2), (13, 8.2, 6.2, -0.2), (22, 6.8, 5.2, -0.2), (29, 5.6, 4.4, 0), (35, 6.6, 5.0, 0.3), (41, 8.0, 5.4, 0.5), (45, 6.4, 4.4, 0.6), (47.5, 2.6, 2.4, 0.8)]
    rows = []
    for z, rx, ry, cx in prof:
        lip = 0.16 * max(0, 1 - z / 34)
        rows.append([(cx + rx * math.cos(t) * (1 + lip * math.sin(11 * t + z * 0.09)), ry * math.sin(t) * (1 + lip * math.sin(11 * t + z * 0.09)), z) for t in [j / 96 * math.tau for j in range(96)]])
    jala(rows, 'jubah', tutup=True)
    # lis emas di keliling bawah & sabuk
    pipa([(rows[0][j][0], rows[0][j][1], 0.5) for j in range(0, 96, 2)] + [(rows[0][0][0], rows[0][0][1], 0.5)], [0.42] * 49, 'emas', 2)
    for z, rx, ry in [(29, 6.0, 4.8), (31.4, 6.2, 4.9)]:
        o = cincin((0, 0, z), 1, 0.09, 'emas'); o.scale = (rx, ry, 5.4)
    bintang((2.6, -5.6, 30.2), 2.6, 'emas', 8, 0.45); bola((2.6, -6.3, 30.2), 0.85, 'sian')
    # selempang tengah
    lempeng([(0.6, 29), (4.6, 29), (7.4, 3.6), (4.6, 1.2), (2.0, 4.0)], -7.6, 0.6, 'ungu', 0.2)
    for z in (22, 15, 8): bintang((3.6 + (22 - z) * 0.11, -8.6, z), 1.3, 'emas', 4, 0.25)
    # mantel berkibar ke belakang
    rows = []
    for i in range(24):
        u = i / 23
        kiri = Vector((-4.0 - 22 * u ** 1.35, 4.0, 45.5 - 40 * u + 7 * u * u))
        kanan = Vector((3.0 - 8.0 * u, 5.4, 45.0 - 43 * u))
        baris = []
        for j in range(30):
            v = j / 29
            p = kiri.lerp(kanan, v)
            p.y += math.sin(v * math.pi * 4 + u * 3) * 1.7 * u + math.sin(v * math.pi) * 2.4
            p.z += math.sin(v * math.pi * 3 + 1) * 2.2 * u * u
            p.x += math.sin(u * 7 + v * 5) * 1.1 * u
            baris.append(tuple(p))
        rows.append(baris)
    jala(rows, 'jubahdalam', tebal=0.5)
    pipa([rows[i][0] for i in range(0, 24, 2)] + [rows[23][0]], [0.4] * 13, 'emas', 3)
    pipa([rows[23][j] for j in range(0, 30, 2)] + [rows[23][29]], [0.4] * 16, 'emas', 3)
    # kerah tinggi
    for s in (-1, 1):
        lempeng([(s * 0.8, 42.0), (s * 6.8, 47.0), (s * 7.6, 54.6), (s * 3.2, 49.4), (s * 0.8, 46.6)], 1.6, 1.0, 'ungu', 0.35)
        pipa([(s * 0.9, 0.3, 42.2), (s * 6.8, 0.3, 47.0), (s * 7.6, 0.3, 54.6)], [0.34, 0.34, 0.1], 'emas', 4)
    # lengan: kanan terangkat memegang tongkat, kiri merapal mantra
    def lengan(jalur, jari, y_ofs=0):
        n = 22; rows = []
        cu = [Vector(p) for p in jalur]
        for i in range(n + 1):
            u = i / n
            a = cu[0].lerp(cu[1], u); b_ = cu[1].lerp(cu[2], u); c = a.lerp(b_, u)
            d = (b_ - a).normalized(); s = d.cross(Vector((0, 1, 0))).normalized(); t = d.cross(s)
            r = jari[0] + (jari[1] - jari[0]) * u ** 2.2
            rows.append([tuple(c + (s * math.cos(q) + t * math.sin(q)) * r * (1 + 0.1 * u * math.sin(7 * q))) for q in [j / 40 * math.tau for j in range(40)]])
        jala(rows, 'jubah', tutup=True)
        pipa([rows[-1][j] for j in range(0, 40, 3)] + [rows[-1][0]], [0.42] * 15, 'emas', 3)
    lengan([(4.6, -4.0, 43.4), (6.0, -6.0, 31.0), (14.6, -7.4, 37.0)], (2.4, 4.0))
    lengan([(-4.6, -4.2, 43.0), (-12.0, -6.0, 33.0), (-14.0, -7.0, 40.0)], (2.4, 3.8))
    bola((15.8, -8.0, 37.8), 1.7, 'kulit')
    for k in range(3):
        pipa([(15.6, -8.6, 36.6 + k * 1.2), (17.8, -9.2, 36.8 + k * 1.2), (17.4, -7.6, 36.6 + k * 1.2)], [0.55, 0.5, 0.35], 'kulit')
    bola((-14.6, -7.4, 41.4), 1.6, 'kulit')
    for dx, dz, pj in [(-2.6, 1.6, 1), (-1.4, 3.4, 1.1), (0.4, 3.8, 1), (2.0, 2.4, 0.8)]:
        pipa([(-14.6, -7.6, 41.8), (-14.6 + dx * 0.6 * pj, -8.0, 41.8 + dz * 0.7 * pj), (-14.6 + dx * pj, -8.0, 41.8 + dz * pj)], [0.52, 0.42, 0.2], 'kulit')
    # kepala
    bola((1.2, -0.6, 50.6), 3.7, 'kulit', (0.95, 0.95, 1.1))
    pipa([(3.6, -3.4, 51.6), (5.8, -3.8, 50.0), (5.2, -3.8, 49.0)], [0.6, 0.75, 0.3], 'kulit')
    for x, z in [(1.0, 51.8), (3.6, 51.8)]:
        bola((x, -4.05, z), 0.62, 'inti', (1.25, 0.6, 0.6))
        pipa([(x - 1.3, -4.3, z + 1.0), (x, -4.6, z + 1.5), (x + 1.5, -4.3, z + 1.2)], [0.25, 0.55, 0.1], 'uban')
    cahaya((2.4, -9, 51.8), SIAN, 70, 0.5)
    # rambut & janggut panjang berombak
    for i in range(46):
        u = i / 45
        x = -2.6 + random.uniform(-0.8, 0.8); z = 53 - u * 4; y = -2 + random.uniform(-2.2, 2.6)
        pipa([(x, y, z), (x - 2.6 - u * 2, y, z - 5), (x - 5.6 - u * 3 + random.uniform(-1, 1), y, z - 10 - u * 4), (x - 9 - u * 3, y, z - 12 - u * 4 + random.uniform(-1, 2))], [0.55, 0.6, 0.42, 0.02], 'uban', 6)
    for i in range(70):
        a = random.uniform(-1.0, 1.0); pj = 17 * (1 - abs(a) * 0.55) + random.uniform(-2, 2)
        x = 2.4 + a * 2.9; y = -4.0 - (1 - abs(a)) * 1.1 + random.uniform(-0.4, 0.4); z = 48.8 + abs(a) * 1.4
        pipa([(x, y, z), (x + 1.0 + a, y - 2.0, z - pj * 0.3), (x + 0.2 + a * 1.5, y - 3.0, z - pj * 0.65), (x + 2.2 + a * 1.8, y - 2.8, z - pj)], [0.5, 0.6, 0.4, 0.02], 'uban', 6)
    for s in (-1, 1):
        pipa([(3.2, -4.8, 49.0), (3.2 + s * 2.6, -5.6, 47.6), (3.2 + s * 5.0, -5.4, 45.2)], [0.75, 0.55, 0.02], 'uban')
    # topi: pinggiran lebar bergelombang + kerucut yang menekuk
    rows = []
    for r_, dz in [(3.6, 0.6), (7.0, 0.0), (11.6, -0.2)]:
        rows.append([(0.8 + r_ * math.cos(t), r_ * 0.86 * math.sin(t), 54.4 + dz + (r_ - 3.6) * 0.16 * math.sin(t * 3 + 0.6) + (r_ - 3.6) * 0.13 * math.cos(t)) for t in [j / 72 * math.tau for j in range(72)]])
    jala(rows, 'jubah', tutup=True, tebal=0.8)
    pipa([rows[2][j] for j in range(0, 72, 3)] + [rows[2][0]], [0.42] * 25, 'emas', 3)
    rows = []
    pusat = [(0.8, 54.6, 4.6), (0.4, 58.6, 3.6), (-0.6, 62.6, 2.6), (-2.8, 66.2, 1.7), (-6.6, 68.0, 1.0), (-10.4, 66.4, 0.45), (-12.0, 63.6, 0.08)]
    for i, (x, z, r_) in enumerate(pusat):
        x2, z2 = pusat[min(i + 1, len(pusat) - 1)][:2]; x1, z1 = pusat[max(i - 1, 0)][:2]
        d = Vector((x2 - x1, 0, z2 - z1)).normalized(); s = d.cross(Vector((0, 1, 0)))
        rows.append([tuple(Vector((x, 0, z)) + s * math.cos(t) * r_ + Vector((0, math.sin(t) * r_, 0))) for t in [j / 48 * math.tau for j in range(48)]])
    jala(rows, 'jubah', tutup=True)
    o = cincin((0.75, 0, 56.0), 4.35, 0.62, 'emas'); o.scale = (1, 0.98, 1.6)
    bintang((2.6, -4.9, 56.2), 2.3, 'perak', 6, 0.4); bola((2.6, -5.6, 56.2), 0.75, 'sian')
    pipa([(-12.0, 0, 63.6), (-12.6, -0.4, 60.8)], [0.22, 0.22], 'emas'); bintang((-12.8, -1.0, 59.4), 1.9, 'inti', 4, 0.25)
    # tongkat: kayu berpilin, bulan sabit memeluk kristal
    for f in (0, math.pi):
        pipa([(16.6 + 0.55 * math.cos(i * 0.9 + f), -8.0 + 0.55 * math.sin(i * 0.9 + f), 0.4 + i * 2.6) for i in range(22)], [0.62] * 22, 'kayu', 6)
    for z in (6, 26, 34, 50): cincin((16.6, -8.0, z), 1.3, 0.34, 'emas')
    kerucut((16.6, -8, 1.6), (16.6, -8, -0.8), 1.3, 0.1, 'emas')
    pts = [(16.6 + 6.4 * math.cos(a), -8.0, 61.6 + 6.4 * math.sin(a)) for a in [math.radians(-90 + i * 24) for i in range(12)]]
    pipa(pts, [1.15, 1.2, 1.2, 1.2, 1.15, 1.05, 0.95, 0.8, 0.65, 0.45, 0.25, 0.02], 'emas', 6)
    kerucut((16.6, -8, 61.4), (16.6, -8, 66.4), 2.2, 0.05, 'sian', 6); kerucut((16.6, -8, 61.4), (16.6, -8, 57.4), 2.2, 0.05, 'sian', 6)
    bola((16.6, -9.6, 61.6), 1.0, 'inti')
    cahaya((16.0, -13, 61.6), SIAN, 1400, 1.5)
    panggung(-28, 26, -1.8, 70.6, 7, 'penyihir', 64)

# ---------------- haluan: burung hantu astrolab (titik asal = dada), 8 bingkai kepak ----------------
def hantu():
    for f in range(8):
        bersih(); bahan(); random.seed(5)
        kepak = math.sin(f / 8 * math.tau)
        # cincin astrolab di belakang
        cincin((-1, 7, 3), 17.5, 0.75, 'emas', (math.pi / 2, 0, 0)); cincin((-1, 7, 3), 15.2, 0.3, 'emas', (math.pi / 2, 0, 0))
        for i in range(24):
            a = i / 24 * math.tau
            pipa([(-1 + 15.2 * math.cos(a), 7, 3 + 15.2 * math.sin(a)), (-1 + 17.5 * math.cos(a), 7, 3 + 17.5 * math.sin(a))], [0.22, 0.22], 'emas', 2)
        for a in (0.5, 2.2, 3.9, 5.4): bintang((-1 + 17.5 * math.cos(a), 5.4, 3 + 17.5 * math.sin(a)), 2.2, 'inti', 4, 0.25)
        # dua sayap terangkat (jauh lalu dekat)
        for sisi, yw, skala, gelap in [(1, 4.5, 0.88, True), (-1, -5.5, 1.0, False)]:
            bahu = Vector((-1.5 if sisi < 0 else 1.5, yw, 3.6))
            angkat = math.radians(118 + kepak * 30 - (20 if gelap else 0))
            tulang = Vector((math.cos(angkat), 0, math.sin(angkat)))
            siku = bahu + tulang * 11 * skala
            ujung = siku + Vector((math.cos(angkat + 0.55 + kepak * 0.2), 0, math.sin(angkat + 0.55 + kepak * 0.2))) * 11 * skala
            pipa([tuple(bahu), tuple(siku), tuple(ujung)], [2.0, 1.3, 0.4], 'emas')
            for i in range(11):                                   # bulu primer
                u = i / 10
                p = siku.lerp(ujung, u)
                a = angkat + 2.25 - 1.55 * u ** 1.5
                bulu(p + Vector((0, 0.5 + i * 0.07 * sisi, 0)), (math.cos(a), 0, math.sin(a)), (11 + 9 * u) * skala, 3.6 * skala, 'bulu' if i % 2 or gelap else 'bulumuda', 0.1)
            for i in range(9):                                    # bulu sekunder
                u = i / 8
                p = bahu.lerp(siku, u)
                a = angkat + 2.1 + 0.2 * u
                bulu(p + Vector((0, -0.2 - i * 0.05, 0)), (math.cos(a), 0, math.sin(a)), (9 + 3 * u) * skala, 3.8 * skala, 'ungu' if i % 2 else 'bulu', 0.08)
            for i in range(14):                                   # penutup
                u = i / 13
                p = bahu.lerp(siku, min(1, u * 1.5)) if u < 0.66 else siku.lerp(ujung, (u - 0.66) * 2.4)
                a = angkat + 2.2 - 0.7 * u
                bulu(p + Vector((0, -1.0, 0)), (math.cos(a), 0, math.sin(a)), 5.6 * skala, 2.8 * skala, 'bulumuda', 0.05)
        # ekor
        for i, a in enumerate([3.75, 3.98, 4.2, 4.42, 4.64]):
            bulu((-3.5, -1 - i * 0.3, -7), (math.cos(a), 0, math.sin(a)), 12, 3.8, 'bulu' if i % 2 else 'ungu', 0.04)
        # badan & bulu dada
        bola((0, 0, -1), 7.0, 'bulu', (1.0, 0.85, 1.28))
        for baris in range(6):
            z = 2.6 - baris * 2.0
            n = 5 + (baris % 2)
            for i in range(n):
                x = -0.2 + (i - (n - 1) / 2) * 2.15
                w = max(0.05, 1 - (x / 7.4) ** 2 - ((z + 1) / 9.2) ** 2)
                bulu((x, -6.2 * math.sqrt(w) - 0.3, z), (0.06 * x, 0, -1), 3.4, 2.3, 'bulumuda', 0.0)
        # kalung & liontin
        pipa([(-5.4, -4.6, 5.4), (-1.0, -7.2, 1.8), (3.0, -6.8, 2.2), (6.0, -4.0, 5.6)], [0.45, 0.45, 0.45, 0.45], 'emas')
        bintang((1.0, -8.0, 0.8), 2.6, 'emas', 8, 0.42); bola((1.0, -8.7, 0.8), 0.95, 'sian')
        # kepala
        hx, hz = 2.0, 10.6
        bola((hx, -1.4, hz), 6.4, 'bulu', (1.08, 0.92, 0.95))
        for s in (-1, 1):
            cx = hx + 0.9 + s * 2.75
            bola((cx, -6.0, hz - 0.2), 3.1, 'bulumuda', (1.0, 0.35, 1.06))
            cincin((cx, -7.0, hz - 0.2), 2.75, 0.42, 'emas', (math.pi / 2, 0, 0))
            for i in range(14):
                a = i / 14 * math.tau
                kerucut((cx + 3.0 * math.cos(a), -6.6, hz - 0.2 + 3.0 * math.sin(a)), (cx + 4.0 * math.cos(a), -6.4, hz - 0.2 + 4.0 * math.sin(a)), 0.34, 0.02, 'emas', 8)
            bola((cx, -7.0, hz - 0.2), 1.8, 'sian', (1, 0.45, 1))
            lempeng([(cx - s * 3.1, hz - 0.7), (cx + s * 3.4, hz + 2.6), (cx + s * 2.0, hz + 3.6), (cx - s * 2.6, hz + 2.2)], -8.4, 0.9, 'nilagelap', 0.35)
            bola((cx + 0.2, -7.9, hz - 0.2), 0.82, 'hitam', (1, 0.4, 1))
            bola((cx - 0.35, -8.8, hz - 0.3), 0.3, 'inti')
            # jambul telinga & alis menukik
            pipa([(hx + s * 2.6, -4.0, hz + 3.6), (hx + s * 5.6, -3.6, hz + 6.6), (hx + s * 7.6, -3.2, hz + 10.0)], [1.5, 0.9, 0.02], 'bulumuda')
            pipa([(hx + 0.9, -7.2, hz + 1.6), (cx, -7.6, hz + 3.0), (cx + s * 3.2, -6.4, hz + 4.0)], [0.75, 0.85, 0.05], 'emas')
        pipa([(hx + 0.9, -7.0, hz - 0.6), (hx + 1.0, -8.8, hz - 2.4), (hx + 0.9, -7.6, hz - 4.4)], [1.15, 0.8, 0.02], 'emas')
        cahaya((hx + 1, -13, hz), SIAN, 200, 1)
        # cakar mencengkeram balok
        for x in (-2.4, 3.2):
            for dx in (-1.4, 0, 1.4):
                pipa([(x, -4.4, -8.6), (x + dx, -6.2, -10.4), (x + dx * 1.2, -5.2, -12.6)], [0.95, 0.65, 0.05], 'emas')
        panggung(-37, 27, -19, 43, 6, 'hantu_%02d' % f, 28)
    lembar('hantu', 8, 4)

# ---------------- aura: kitab mantra terbang, 12 bingkai kepak halaman ----------------
def kitab():
    for f in range(12):
        bersih(); bahan(); random.seed(9)
        buka = math.radians(30 + 19 * math.sin(f / 12 * math.tau))
        for s in (-1, 1):
            R = Matrix.Rotation(-s * buka, 3, 'Z')
            def T(x, y, z): return tuple(R @ Vector((s * x, y, z)))
            # sampul
            rows = [[T(x, 1.2, z) for x in (0.0, 3, 6, 9, 11.6)] for z in (-8.6, -4.3, 0, 4.3, 8.6)]
            jala(rows, 'ungu', halus=False, tebal=1.1)
            pipa([T(0.2, 0.4, 8.8), T(11.8, 0.4, 8.8), T(11.8, 0.4, -8.8), T(0.2, 0.4, -8.8)], [0.3] * 4, 'emas', 1)
            for x, z in [(10.6, 7.6), (10.6, -7.6)]: bola(T(x, 0.2, z), 1.0, 'emas')
            # halaman melengkung
            rows = []
            for k in range(3):
                rows = [[T(x, -0.2 - k * 0.55 - math.sin(x / 10.6 * math.pi) * (1.5 - k * 0.35), z) for x in [i * 10.6 / 12 for i in range(13)]] for z in (-7.7, -3.85, 0, 3.85, 7.7)]
                jala(rows, 'kertas', tebal=0.22)
            # aksara menyala
            for b in range(5):
                z = 5.2 - b * 2.5; x = 1.8
                while x < 9.0:
                    w = random.uniform(0.5, 1.8)
                    y = lambda q: -1.45 - math.sin(q / 10.6 * math.pi) * 0.85 - 0.25
                    pipa([T(x, y(x), z), T(x + w, y(x + w), z + random.uniform(-0.35, 0.35))], [0.2, 0.2], 'sian', 2)
                    x += w + 0.7
        pipa([(0, 1.0, 9.0), (0, 1.6, 0), (0, 1.0, -9.0)], [0.9, 1.0, 0.9], 'emas')
        pipa([(0.4, -1.8, -6), (1.4, -2.6, -11), (-0.4, -2.4, -14)], [0.5, 0.45, 0.2], 'lembayung')
        # bintang mantra terbit dari halaman
        naik = f / 12
        for i, (x, ph, r_) in enumerate([(-4, 0.0, 2.2), (3, 0.37, 1.7), (0, 0.68, 2.6)]):
            u = (naik + ph) % 1
            bintang((x * (0.5 + u), -6.5, 3 + u * 11), r_ * (1 - u * 0.75), 'inti', 4, 0.22, u * 2)
        cahaya((0, -7, 1), SIAN, 420, 1.2)
        panggung(-15, 15, -16, 16, 5.2, 'kitab_%02d' % f, 28, naik=0.32)
    lembar('kitab', 12, 6)

# ---------------- lambang tiang: bola ramal dalam gelang astrolab, 12 bingkai ----------------
def ramal():
    for f in range(12):
        bersih(); bahan(); random.seed(2)
        p = f / 12 * math.pi
        cincin((0, 0, 1), 13.6, 0.95, 'emas', (math.pi / 2 - 0.32, p, 0))
        cincin((0, 0, 1), 11.4, 0.5, 'perak', (p, 0.55, 0.35))
        # pusaran bintang di dalam bola
        for i in range(70):
            u = i / 70
            a = u * 9 + p * 2 + (math.pi if i % 2 else 0)
            r_ = 0.8 + u * 6.2
            bola((math.cos(a) * r_, -5.5 + math.sin(a) * 1.2, 1 + math.sin(a) * r_ * 0.6 + random.uniform(-0.5, 0.5)), 0.2 + (1 - u) * 0.55, 'inti' if i % 3 == 0 else ('sian' if i % 3 == 1 else 'lembayung'))
        bola((0, 1.5, 1), 7.8, 'nilagelap'); bola((0, -4.5, 1), 2.1, 'inti')
        cincin((0, -5.0, 1), 7.9, 0.34, 'perak', (math.pi / 2, 0, 0))
        bola((-3.6, -8.4, 5.0), 1.1, 'inti', (1.3, 0.3, 0.8))
        # dudukan cakar
        for a in (-2.3, -1.57, -0.84):
            pipa([(math.cos(a) * 3, -1, -14), (math.cos(a) * 10, -2, -10), (math.cos(a) * 9, -4, -3.6)], [1.5, 1.0, 0.1], 'emas')
        kerucut((0, 0, -16.5), (0, 0, -12.6), 4.6, 2.2, 'emas')
        bintang((0, -3.6, 18.2), 3.2, 'inti', 4, 0.22)
        cahaya((0, -12, 1), SIAN, 500, 1.5)
        panggung(-18, 18, -18, 23, 4.6, 'ramal_%02d' % f, 28)
    lembar('ramal', 12, 6)

# ---------------- lambang layar: Akademi Bintang (pusat 0,0; jari-jari gelang 20) ----------------
def lambang():
    bersih(); bahan()
    cincin((0, 0, 0), 19.0, 1.0, 'emas', (math.pi / 2, 0, 0)); cincin((0, 0, 0), 16.2, 0.4, 'emas', (math.pi / 2, 0, 0))
    for i in range(36):
        a = i / 36 * math.tau
        pipa([(16.4 * math.cos(a), 0, 16.4 * math.sin(a)), ((18.6 if i % 3 == 0 else 17.6) * math.cos(a), 0, (18.6 if i % 3 == 0 else 17.6) * math.sin(a))], [0.22, 0.22], 'emas', 2)
    for i in range(4):
        a = i * math.pi / 2
        bintang((19.4 * math.cos(a), -1.4, 19.4 * math.sin(a)), 3.4, 'perak', 4, 0.28)
    # bulan sabit
    luar = [(13.0 * math.cos(a), 1.6 + 13.0 * math.sin(a)) for a in [math.radians(115 + i * 8.5) for i in range(33)]]
    dalam = [(3.4 + 10.0 * math.cos(a), 4.0 + 10.0 * math.sin(a)) for a in [math.radians(268 - i * 8.6) for i in range(20)]]
    lempeng(luar + dalam, 0.6, 2.4, 'perak', 0.9, 3)
    # bintang delapan + kristal
    bintang((3.2, -3.0, 4.4), 10.4, 'emas', 8, 0.3)
    bintang((3.2, -4.2, 4.4), 6.6, 'perak', 4, 0.24, math.pi / 4)
    bola((3.2, -5.0, 4.4), 2.5, 'sian'); bola((2.6, -7.0, 5.1), 0.8, 'inti'); cincin((3.2, -5.2, 4.4), 2.9, 0.45, 'emas', (math.pi / 2, 0, 0))
    # kitab terbuka
    for s in (-1, 1):
        lempeng([(0, -8.0), (s * 9.6, -6.0), (s * 10.0, -12.4), (0, -14.4)], -3.4, 1.0, 'ungu', 0.35)
        lempeng([(s * 0.3, -8.4), (s * 8.8, -6.8), (s * 9.0, -11.6), (s * 0.3, -13.4)], -4.6, 0.6, 'kertas', 0.2)
        for k in range(3):
            pipa([(s * 1.6, -5.4, -9.8 - k * 1.3), (s * 7.6, -5.4, -8.6 - k * 1.3)], [0.18, 0.18], 'sian', 2)
    for x, z, r_ in [(-4.0, 9.6, 1.6), (10.6, 11.0, 1.2), (12.0, -1.6, 0.9)]: bintang((x, -2.4, z), r_, 'inti', 4, 0.25)
    cahaya((3.2, -11, 4.4), SIAN, 380, 1)
    panggung(-24, 24, -24, 24, 9, 'lambang', 56)

# ---------------- lambung: dinding akademi malam (koordinat kapal: x -72..72, z -22..48 = y -48..22) ----------------
def lengkung(x, z0, lebar, tinggi):
    r_ = lebar / 2; pts = [(x - r_, z0), (x + r_, z0), (x + r_, z0 + tinggi - lebar * 0.8)]
    for i in range(1, 7):
        u = i / 6
        pts.append((x + r_ * math.cos(u * math.pi / 2) ** 1.0 * (1 - u * 0.15), z0 + tinggi - lebar * 0.8 + math.sin(u * math.pi / 2) * lebar * 0.8))
    for x_, z_ in reversed(pts[3:-1]): pts.append((2 * x - x_, z_))
    pts.append((x - r_, z0 + tinggi - lebar * 0.8))
    return pts

def tembok():
    bersih(); bahan(); random.seed(21)
    lempeng([(-76, -26), (76, -26), (76, 52), (-76, 52)], 2.0, 0.5, 'batugelap', 0)
    z, ganjil = -26.0, False
    while z < 50:
        x = -80 + (4.5 if ganjil else 0)
        while x < 80:
            w = random.uniform(7, 10)
            lempeng([(x + 0.2, z + 0.2), (x + w - 0.2, z + 0.2), (x + w - 0.2, z + 4.6), (x + 0.2, z + 4.6)], random.uniform(-0.2, 0.7), 1.6, 'batu' if random.random() < 0.72 else 'batugelap', 0.55)
            x += w
        z += 4.8; ganjil = not ganjil
    # jendela lengkung tinggi menyala
    for i, x in enumerate([-45, -27, -9, 9, 27, 45]):
        luar = lengkung(x, 3.6, 11.0, 24.4)
        lempeng(luar, -2.6, 1.6, 'emas', 0.5)
        lempeng(lengkung(x, 5.0, 8.4, 21.4), -4.4, 0.4, 'jendela' if i != 2 else 'sian', 0.1)
        pipa([(x, -5.4, 5.0), (x, -5.4, 25.6)], [0.42, 0.42], 'hitam', 2)
        for zz in (10.4, 16.4): pipa([(x - 4.2, -5.4, zz), (x + 4.2, -5.4, zz)], [0.34, 0.34], 'hitam', 2)
        cincin((x, -5.4, 19.8), 2.4, 0.34, 'hitam', (math.pi / 2, 0, 0))
        cahaya((x, -9, 13), (1.0, 0.55, 0.15) if i != 2 else SIAN, 90, 1)
    # penopang berpuncak runcing di antara jendela
    for x in (-54, -36, -18, 0, 18, 36, 54):
        lempeng([(x - 2.6, -12), (x + 2.6, -12), (x + 2.0, 8), (x + 1.6, 8), (x + 1.3, 25), (x - 1.3, 25), (x - 1.6, 8), (x - 2.0, 8)], -4.2, 2.8, 'batu', 0.8)
        lempeng([(x - 2.2, 25), (x, 33.0), (x + 2.2, 25)], -5.0, 2.2, 'emas', 0.45)
        bola((x, -7.6, 33.6), 0.95, 'sian'); bintang((x, -7.4, 1.0), 2.0, 'emas', 4, 0.3)
    # lis emas berukir
    for z, t in [(30.0, 1.15), (1.0, 0.95), (-11.4, 0.75)]:
        pipa([(-78, -5.2, z), (0, -5.2, z), (78, -5.2, z)], [t, t, t], 'emas', 2)
    x = -74
    while x < 76:
        pipa([(x - 2.2, -4.6, 29.6), (x, -4.6, 26.6), (x + 2.2, -4.6, 29.6)], [0.3, 0.45, 0.3], 'emas', 4)
        x += 4.5
    # jendela bulat baris bawah + garis rasi
    titik = []
    for i, x in enumerate([-45, -27, -9, 9, 27, 45]):
        cincin((x, -4.0, -5.0), 3.4, 0.85, 'emas', (math.pi / 2, 0, 0))
        bola((x, -2.6, -5.0), 3.0, 'jendela', (1, 0.25, 1))
        pipa([(x - 3, -4.2, -5), (x + 3, -4.2, -5)], [0.3, 0.3], 'hitam', 2); pipa([(x, -4.2, -8), (x, -4.2, -2)], [0.3, 0.3], 'hitam', 2)
    for x in (-60, -36, -18, 0, 18, 36, 60):
        titik.append((x, random.uniform(-19, -13.5)))
    for a, b_ in zip(titik, titik[1:]):
        pipa([(a[0], -3.4, a[1]), (b_[0], -3.4, b_[1])], [0.16, 0.16], 'sian', 2)
    for x, z in titik: bintang((x, -4.0, z), 1.8, 'inti', 4, 0.25)
    panggung(-72, 72, -22, 48, 6, 'tembok', 40, rim=False)

# ---------------- kesaktian: Paus Bintang (menghadap +x), tembus pandang bercahaya ----------------
def paus():
    bersih(); bahan(); random.seed(8)
    m = bpy.data.materials.new('arwah'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); mix = nt.nodes.new('ShaderNodeMixShader')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); em = nt.nodes.new('ShaderNodeEmission')
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.22
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.035, 0.035, 0.035, 1); e[1].position = 0.8; e[1].color = (0.8, 0.8, 0.8, 1)
    warna = nt.nodes.new('ShaderNodeValToRGB'); e = warna.color_ramp.elements
    e[0].position = 0.1; e[0].color = (0.16, 0.08, 0.95, 1); e[1].position = 0.75; e[1].color = (0.28, 0.86, 1.0, 1)
    nt.links.new(lw.outputs['Facing'], rp.inputs['Fac']); nt.links.new(lw.outputs['Facing'], warna.inputs['Fac'])
    nt.links.new(warna.outputs['Color'], em.inputs['Color']); em.inputs['Strength'].default_value = 1.25
    nt.links.new(rp.outputs['Color'], mix.inputs['Fac']); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    M['arwah'] = m
    prof = [(52, 0, 0.4, 0.4), (49, 0.4, 5.4, 4.6), (41, 0.6, 10.0, 8.4), (28, 0, 13.6, 11), (12, -0.6, 13.8, 11), (-6, 0, 11.0, 8.6), (-22, 1.8, 7.4, 5.6), (-36, 4.6, 4.4, 3.2), (-48, 8.4, 2.4, 1.8), (-56, 11.6, 1.6, 1.2)]
    halus = []
    for i in range(len(prof) - 1):
        p0, p1, p2, p3 = [Vector(prof[max(0, min(len(prof) - 1, i + d))]) for d in (-1, 0, 1, 2)]
        for k in range(6):
            u = k / 6
            halus.append(0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
    halus.append(Vector(prof[-1]))
    rows = [[(q[0], q[3] * math.sin(t), q[1] + q[2] * math.cos(t)) for t in [j / 56 * math.tau for j in range(56)]] for q in halus]
    jala(rows, 'arwah', tutup=True)
    sr = bpy.data.materials.new('sirip'); sr.use_nodes = True
    n2 = sr.node_tree; n2.nodes.clear()
    o2 = n2.nodes.new('ShaderNodeOutputMaterial'); mx = n2.nodes.new('ShaderNodeMixShader'); t2 = n2.nodes.new('ShaderNodeBsdfTransparent'); e2 = n2.nodes.new('ShaderNodeEmission')
    e2.inputs['Color'].default_value = (0.14, 0.2, 0.9, 1); mx.inputs['Fac'].default_value = 0.3
    n2.links.new(t2.outputs[0], mx.inputs[1]); n2.links.new(e2.outputs[0], mx.inputs[2]); n2.links.new(mx.outputs[0], o2.inputs['Surface'])
    M['sirip'] = sr
    def sirip(pts, y):
        lempeng(pts, y, 1.2, 'sirip', 0.5)
        pipa([(x, y - 2.0, z) for x, z in pts] + [(pts[0][0], y - 2.0, pts[0][1])], [0.13] * (len(pts) + 1), 'sian', 3)
    sirip([(16, -8), (6, -12), (-10, -22), (-24, -27), (-14, -17), (-2, -8), (8, -6)], -9)
    sirip([(18, -8), (10, -12), (0, -19), (-9, -21), (-2, -13), (8, -8)], 9)
    sirip([(-52, 12), (-60, 17), (-72, 27), (-68, 16), (-62, 12), (-66, 6), (-70, -4), (-59, 6), (-53, 9)], 0.6)
    sirip([(-14, 10), (-20, 17), (-25, 15), (-21, 9)], 0.6)
    # garis perut, mata, bintang di tubuh
    for k in range(5):
        pipa([(48 - k * 1.2, -4.6 - k * 0.2, -2.6 - k * 1.9), (30, -9.6, -5.0 - k * 1.8), (6 + k * 2, -9.0, -5.6 - k * 1.4)], [0.12, 0.3, 0.03], 'sian', 8)
    pipa([(51, -2.0, -0.6), (41, -8.4, 1.0), (33, -10.6, -0.4)], [0.2, 0.5, 0.05], 'inti')
    bola((33, -11.2, 2.4), 1.25, 'inti')
    titik = [(40, 7), (30, 10.4), (20, 7.6), (9, 10.6), (-3, 6.4), (-14, 7.6), (-26, 5.6), (-38, 8.0), (-48, 10.4)]
    for a, b_ in zip(titik, titik[1:]): pipa([(a[0], -12, a[1]), (b_[0], -12, b_[1])], [0.13, 0.13], 'sian', 2)
    for x, z in titik: bintang((x, -12.4, z), 2.4, 'inti', 4, 0.2)
    for i in range(130):
        x = random.uniform(-48, 46); z = random.uniform(-9, 11)
        bola((x, -12, z + max(0, -x - 20) * 0.2), random.uniform(0.14, 0.42), 'inti')
    panggung(-76, 56, -30, 30, 5, 'paus', 56, rim=False)

SEMUA = {'penyihir': penyihir, 'hantu': hantu, 'kitab': kitab, 'ramal': ramal, 'lambang': lambang, 'tembok': tembok, 'paus': paus}
os.makedirs(OUT, exist_ok=True)
for n in (sys.argv[1:] or SEMUA):
    SEMUA[n]()
