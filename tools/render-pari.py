# Render aset 3D orisinal Bentuk Kapal "Pari Besi": kapal selam berbentuk ikan pari (Blender: pip install bpy).
# Pakai: python3 tools/render-pari.py   -> web/gambar/pari/badan.webp
# Satuan model = satuan gambar kapal (x ke depan, z ke atas, garis air z=0), kamera ortografis dari samping.
import bpy, bmesh, math, os, sys, random
from mathutils import Vector

_DIR = os.path.dirname(os.path.abspath(__file__))
# pinjam pembantu bentuk dari alat set sebelumnya (tanpa menjalankan modelnya)
exec(open(os.path.join(_DIR, 'render-akademi.py')).read().split('# ---------------- penghuni')[0])
OUT = os.path.join(_DIR, '..', 'web', 'gambar', 'pari')

def bahan():
    M['baja'] = mat('baja', (0.86, 0.44, 0.003), 0.3, 0.32, noda=False)
    M['bajamuda'] = mat('bajamuda', (0.92, 0.52, 0.008), 0.3, 0.3, noda=False)
    M['bajagelap'] = mat('bajagelap', (0.006, 0.022, 0.06), 0.6, 0.36)
    M['tembaga'] = mat('tembaga', (0.008, 0.035, 0.09), 0.6, 0.3, noda=False)
    M['kuningan'] = mat('kuningan', (0.72, 0.5, 0.14), 1, 0.27)
    M['hitam'] = mat('hitam', (0.003, 0.005, 0.01), 0, 0.6, noda=False)
    M['sian'] = mat('sian', (0, 0, 0), 0, 0.5, pancar=(0.05, 0.75, 1.0), kuat=1.5)
    M['lampu'] = mat('lampu', (0, 0, 0), 0, 0.5, pancar=(1.0, 0.72, 0.3), kuat=1.5)
    M['jendela'] = mat('jendela', (0, 0, 0), 0, 0.5, pancar=(1.0, 0.55, 0.14), kuat=1.1)
    M['dalam'] = mat('dalam', (0, 0, 0), 0, 0.5, pancar=(0.95, 0.45, 0.1), kuat=0.55)
    k = mat('kaca', (0.55, 0.85, 0.95), 0.0, 0.04, noda=False)
    k.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = 0.92
    k.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.12
    M['kaca'] = k

def mulus(P, n=10):
    P = [Vector(p) for p in P]; h = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = [P[max(0, min(len(P) - 1, i + d))] for d in (-1, 0, 1, 2)]
        for k in range(n):
            u = k / n
            h.append(0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
    h.append(P[-1])
    return h

# badan: (x, pusat z, jari z, jari y)
BADAN = [(-68, 11, 1.5, 1.5), (-58, 11, 6, 7), (-44, 12, 12, 14), (-24, 12.5, 19, 20), (0, 13, 22, 23), (22, 13, 22, 23), (42, 13, 19, 19), (55, 13, 13.5, 13), (63, 12.5, 6, 6), (65, 12.5, 0.4, 0.4)]
EKS = 0.86
HALUS = mulus([tuple(p) for p in BADAN[:4]], 1) if False else None

def prof(x):
    pts = prof.cache
    for a, b in zip(pts, pts[1:]):
        if a[0] <= x <= b[0]:
            u = (x - a[0]) / ((b[0] - a[0]) or 1)
            return [a[i] + (b[i] - a[i]) * u for i in (1, 2, 3)]
    return list(pts[0 if x < pts[0][0] else -1][1:])
def _cache():
    P = [Vector((p[0], p[1], p[2], p[3])) for p in BADAN]
    prof.cache = [tuple(v) for v in mulus(P, 10)]

def sup(v, e): return math.copysign(abs(v) ** e, v)

def permukaan_y(x, z, lebih=0.0):
    zc, rz, ry = prof(x)
    q = min(1.0, abs((z - zc) / max(rz, 0.01)))
    return -(ry * max(0.0, 1 - q ** (2 / EKS)) ** (EKS / 2)) - lebih

def badan():
    rows = []
    for x, zc, rz, ry in prof.cache:
        rows.append([(x, ry * sup(math.sin(j / 64 * math.tau), EKS), zc + rz * sup(math.cos(j / 64 * math.tau), EKS)) for j in range(64)])
    o = jala(rows, 'baja', tutup=True)
    o.data.materials.append(M['tembaga'])
    for f in o.data.polygons:
        c = f.center; zc, rz, ry = prof(c.x)
        if c.z < zc - 0.3 * rz: f.material_index = 1
    xs = [-60 + i * 4 for i in range(31)]
    # lis kuningan di batas perut, garis cahaya di atasnya
    for tinggi, jari, m_, maju in ((-0.3, 1.25, 'kuningan', 0.2), (-0.12, 0.55, 'sian', 0.35), (0.72, 0.6, 'kuningan', 0.1)):
        pts = [(x, permukaan_y(x, prof(x)[0] + tinggi * prof(x)[1], maju), prof(x)[0] + tinggi * prof(x)[1]) for x in xs]
        pipa(pts, [jari] * len(pts), m_, 6)
    # sambungan pelat melingkar + paku keling
    for x in (-38, -16, 34, 49):
        zc, rz, ry = prof(x)
        zs = [zc + rz * k for k in (-0.95, -0.75, -0.5, -0.2, 0.1, 0.4, 0.65, 0.85, 0.97)]
        pipa([(x, permukaan_y(x, z), z) for z in zs], [0.42] * len(zs), 'bajagelap', 6)
        for z in zs[1:-1]:
            for dx in (-2, 2): bola((x + dx, permukaan_y(x + dx, z, 0.1), z), 0.55, 'kuningan')

def sayap_dekat():
    pts = [(31, 15), (19, 5), (-2, -5), (-26, -11), (-52, -14), (-39, -6), (-29, 3), (-26, 12), (-13, 18), (12, 19)]
    lempeng(pts, -22.5, 3.2, 'bajamuda', 1.3, 3)
    tepi = mulus([(31, -26, 15), (19, -26, 5), (-2, -26, -5), (-26, -26, -11), (-52, -26, -14)], 4)
    pipa([tuple(p) for p in tepi], [1.7 - 1.3 * i / (len(tepi) - 1) for i in range(len(tepi))], 'kuningan', 6)
    garis = mulus([(24, -26.4, 14), (12, -26.4, 6), (-6, -26.4, -1), (-26, -26.4, -7), (-42, -26.4, -11)], 4)
    pipa([tuple(p) for p in garis], [0.65 - 0.45 * i / (len(garis) - 1) for i in range(len(garis))], 'sian', 6)
    for a, b in (((10, 17), (0, 1)), ((-6, 17), (-18, -5)), ((-18, 14), (-34, -8))):
        pipa([(a[0], -26.1, a[1]), ((a[0] + b[0]) / 2 - 1, -26.3, (a[1] + b[1]) / 2 + 1), (b[0], -26.1, b[1])], [0.75, 0.55, 0.3], 'bajagelap', 8)
    for x, z in ((24, 16), (8, 18), (-8, 17.4), (-21, 13)): bola((x, -26.2, z), 1.0, 'kuningan')

def sayap_jauh():
    pts = [(14, 30), (-6, 34), (-28, 46), (-48, 62), (-38, 46), (-34, 32), (-22, 24), (2, 24)]
    lempeng(pts, 20, 2.4, 'bajagelap', 1.0, 2)
    pipa([(14, 18, 30), (-6, 18, 34), (-28, 18, 46), (-48, 18, 62)], [1.4, 1.1, 0.8, 0.25], 'kuningan', 8)

def ekor():
    pipa([(-64, 0, 11), (-74, 0, 13), (-82, 0, 21), (-85, 0, 34)], [3.6, 2.2, 1.3, 0.55], 'baja', 14)
    for z, x in ((13, -73), (19.5, -80.3)): cincin((x, 0, z), 2.3, 0.55, 'kuningan', (0, math.radians(90 if z < 15 else 55), 0))
    lempeng([(-85.8, 33), (-90, 36), (-84.6, 45), (-82.6, 36)], 0.5, 1.2, 'kuningan', 0.4, 2)
    lempeng([(-57, 17), (-43, 24), (-52, 27), (-60, 35), (-59, 24)], 1, 2, 'bajamuda', 0.6, 2)

def tanduk_sirip():
    # dua sirip kepala pari (bilah pipih melengkung) di haluan, ujungnya lampu sorot
    for y, m_, dz in ((9, 'bajagelap', 4), (-14, 'bajamuda', 0)):
        atas = mulus([(48, y, 30 + dz), (62, y, 33.5 + dz), (74, y, 30 + dz), (80, y, 21 + dz), (79.5, y, 12 + dz)], 6)
        bawah = mulus([(79.5, y, 12 + dz), (73, y, 17 + dz), (68, y, 20.5 + dz), (60, y, 20 + dz), (50, y, 16 + dz)], 6)
        lempeng([(p.x, p.z) for p in atas[:-1] + bawah], y, 3.4, m_, 1.4, 3)
        pipa([(p.x, y - 3.6, p.z) for p in atas], [1.5 - 0.6 * i / (len(atas) - 1) for i in range(len(atas))], 'kuningan', 4)
        pipa([(p.x - 1.5, y - 3.8, p.z - 3.6) for p in atas[2:-5]], [0.6] * (len(atas) - 7), 'sian', 4)
        bola((78.6, y - 2.6, 12.5 + dz), 3.1, 'kuningan')
        bola((79.3, y - 4.8, 11.6 + dz), 1.9, 'lampu')

def menara():
    # anjungan: (z, pusat x, jari x, jari y)
    lapis = [(30, -1, 19, 13), (36, -1.5, 17, 12), (46, -1.5, 14.5, 11), (54, -1, 13, 10), (57.5, -1, 11, 8.5), (59, -1, 4, 3)]
    rows = [[(xc + rx * sup(math.sin(j / 48 * math.tau), 0.8), ry * sup(math.cos(j / 48 * math.tau), 0.8), z) for j in range(48)] for z, xc, rx, ry in [tuple(v) for v in mulus(lapis, 5)]]
    jala(rows, 'baja', tutup=True)
    for z, rx, ry, xc in ((54.5, 13.4, 10.4, -1), (36, 17.5, 12.4, -1.5)):
        pts = [(xc + rx * sup(math.sin(a / 20 * math.pi - math.pi / 2), 0.8), -ry * sup(math.cos(a / 20 * math.pi - math.pi / 2), 0.8) - 0.2, z) for a in range(21)]
        pipa(pts, [0.9] * len(pts), 'kuningan', 6)
    # lencana bundar (tempat lambang layar)
    cincin((-4, -12.3, 45.5), 6.4, 0.9, 'kuningan', (math.pi / 2, 0, 0))
    bola((-4, -11.4, 45.5), 6.1, 'bajagelap', (1, 0.22, 1))
    for i in range(8):
        a = i / 8 * math.tau; pj = 4.6 if i % 2 == 0 else 2.4
        kerucut((-4, -12.9, 45.5), (-4 + math.cos(a) * pj, -12.9, 45.5 + math.sin(a) * pj), 0.8, 0.05, 'kuningan', 8)
    for x in (8.2,):
        cincin((x, -11.6, 46), 2.7, 0.7, 'kuningan', (math.pi / 2, 0, 0)); bola((x, -11.0, 46), 2.4, 'jendela', (1, 0.3, 1))
    # pagar anjungan
    for x in (-10, -5, 0, 5, 10): pipa([(x, -7.5, 57), (x, -7.5, 63)], [0.45, 0.45], 'kuningan', 4)
    pipa([(-11, -7.5, 63), (0, -7.8, 63.2), (11, -7.5, 63)], [0.6] * 3, 'kuningan', 6)
    # periskop & tiang antena
    pipa([(6, 0, 58), (6, 0, 84)], [1.9, 1.6], 'bajamuda', 4)
    pipa([(6, 0, 83), (6.4, 0, 88), (10, 0, 89.4), (13.5, 0, 89.4)], [1.6, 2.1, 2.2, 2.2], 'kuningan', 10)
    cincin((13.6, 0, 89.4), 2.2, 0.55, 'kuningan', (0, math.pi / 2, 0)); bola((13.7, -0.7, 89.4), 1.6, 'sian', (0.55, 1, 1))
    for z in (66, 76): cincin((6, 0, z), 2.0, 0.55, 'kuningan')
    pipa([(-8, 0, 57), (-8, 0, 103)], [1.0, 0.5], 'kuningan', 4)
    pipa([(-14, 0, 92), (-2, 0, 92)], [0.45, 0.45], 'kuningan', 4)
    bola((-8, 0, 104), 1.5, 'lampu')

def kubah():
    # kubah kaca haluan dengan ruang kemudi di dalamnya
    c = Vector((40, -19.5, 27))
    bola((40, -16.5, 27), 10, 'dalam', (1, 0.12, 1))
    cincin((42, -19.5, 25.5), 3.4, 0.6, 'kuningan', (math.pi / 2, 0, 0))
    for i in range(6):
        a = i / 6 * math.tau; pipa([(42, -19.5, 25.5), (42 + math.cos(a) * 4.6, -19.5, 25.5 + math.sin(a) * 4.6)], [0.4, 0.4], 'kuningan', 3)
    bola((35.5, -19, 28.5), 2.4, 'hitam'); bola((35.5, -19, 23.5), 3.4, 'hitam', (1, 0.8, 1.2))
    bola(tuple(c), 11, 'kaca', (1.05, 0.62, 1))
    cincin((40, -21.5, 27), 11.3, 1.35, 'kuningan', (math.pi / 2, 0, 0))
    for a in (math.radians(90), math.radians(200), math.radians(-20)):
        bola((40 + math.cos(a) * 11.3, -22.5, 27 + math.sin(a) * 11.3), 1.2, 'kuningan')
    pipa([(36, -26.5, 36.6), (33.4, -27, 33), (31.8, -26.5, 28)], [0.25, 0.7, 0.2], 'lampu', 8)   # kilau kaca

def geladak():
    for x0, x1 in ((-42, -20), (18, 30)):
        atas = []
        x = x0
        while x <= x1 + 0.1:
            zc, rz, ry = prof(x); z = zc + rz - 1.2
            pipa([(x, -5, z), (x, -5, z + 6)], [0.45, 0.45], 'kuningan', 3); atas.append((x, -5, z + 6)); x += (x1 - x0) / 4
        pipa(atas, [0.6] * len(atas), 'kuningan', 6)

def lubang():
    for u in [0.14 + i * 0.1725 for i in range(5)]:
        x = -44 + 84 * u; z = 26
        y = permukaan_y(x, z, 1.5)
        cincin((x, y, z), 3.1, 0.85, 'kuningan', (math.pi / 2, 0, 0))
        bola((x, y + 1.1, z), 2.7, 'hitam', (1, 0.45, 1))

def baling():
    for y in (-19,):
        cincin((-60, y, -1), 9, 1.9, 'kuningan', (math.pi / 2, 0, math.radians(24)))
        pipa([(-52, -10, 6), (-57, -17, 3), (-60, -19, 0)], [2.2, 1.6, 1.4], 'bajagelap', 8)

def latar_siang(x0, x1, z0, z1, ppu, nama, sampel=64):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
    lebar, tinggi = x1 - x0, z1 - z0; cam.ortho_scale = max(lebar, tinggi)
    o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o)
    naik = math.radians(9)
    o.location = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2)) + Vector((0, -400 * math.cos(naik), 400 * math.sin(naik)))
    o.rotation_euler = (math.pi / 2 - naik, 0, 0); sc.camera = o
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -0.7; mr.inputs['From Max'].default_value = 0.9; nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.03, 0.16, 0.26, 1); e[1].position = 1.0; e[1].color = (0.8, 0.88, 1.0, 1)
    a = rp.color_ramp.elements.new(0.45); a.color = (0.1, 0.16, 0.24, 1)
    b = rp.color_ramp.elements.new(0.62); b.color = (0.85, 0.82, 0.74, 1)
    nt.links.new(mr.outputs['Result'], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.95
    matahari((-0.35, -0.7, 0.62), (1.0, 0.94, 0.84), 3.6)
    matahari((0.7, -0.6, 0.15), (1.0, 0.9, 0.7), 1.0)
    matahari((0.8, 0.55, 0.3), (1.0, 0.92, 0.7), 3.0)
    matahari((-0.8, 0.5, 0.2), (1.0, 0.7, 0.35), 2.0)
    matahari((-0.1, -0.7, -0.55), (1.0, 0.72, 0.45), 1.7)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = sampel; sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = round(lebar * ppu); sc.render.resolution_y = round(tinggi * ppu)
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 92
    sc.render.filepath = os.path.abspath(os.path.join(OUT, nama + '.webp'))
    bpy.ops.render.render(write_still=True)
    print('jadi', nama, sc.render.resolution_x, sc.render.resolution_y, os.path.getsize(sc.render.filepath), flush=True)

bersih(); M.clear(); bahan(); _cache()
sayap_jauh(); ekor(); badan(); geladak(); menara(); kubah(); lubang(); tanduk_sirip(); baling(); sayap_dekat()
latar_siang(-94, 86, -18, 110, 6, 'badan', int(sys.argv[1]) if len(sys.argv) > 1 else 64)
