# Lembar bingkai api sihir & asap Set Penyihir Besi (prosedural, orisinal). Pakai: python3 tools/render-penyihir-api.py
import os, numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'gambar', 'penyihir')
rng = np.random.default_rng(7)

def bising(x, y, grid):   # value noise berulang (periode = ukuran grid)
    h, w = grid.shape
    xi = np.floor(x).astype(int); yi = np.floor(y).astype(int)
    fx = x - xi; fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    a = grid[yi % h, xi % w]; b = grid[yi % h, (xi + 1) % w]; c = grid[(yi + 1) % h, xi % w]; d = grid[(yi + 1) % h, (xi + 1) % w]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def ramp(v, stop):
    xs = [s[0] for s in stop]
    return np.stack([np.interp(v, xs, [s[1][k] for s in stop]) for k in range(4)], -1)

def api():
    W, H, N, SS = 96, 160, 16, 2
    G = [rng.random((n, n)) for n in (4, 8, 16)]
    lembar = Image.new('RGBA', (W * 8, H * 2))
    yy, xx = np.mgrid[0:H * SS, 0:W * SS].astype(float)
    u = (xx / (W * SS) - 0.5) * 2          # -1..1
    v = 1 - yy / (H * SS)                  # 0 dasar .. 1 puncak
    for f in range(N):
        t = f / N
        n1 = bising(u * 1.6 + 2, v * 2.4 - t * 4, G[0])
        n2 = bising(u * 3.4 + 5, v * 4.6 - t * 8, G[1])
        n3 = bising(u * 7.5 + 1, v * 9.0 - t * 16, G[2])
        nz = n1 * 0.55 + n2 * 0.3 + n3 * 0.15 - 0.5
        lidah = u + nz * 1.5 * (0.15 + v)
        lebar = 0.66 * np.clip(1 - v, 0, 1) ** 0.75 * np.clip(v * 5 + 0.35, 0, 1)
        d = 1 - np.abs(lidah) / (lebar + 1e-4)
        panas = np.clip(d * 1.15 + nz * 1.5 - v * 0.42 + 0.06, 0, 1) * np.clip(v * 9, 0, 1) * np.clip((0.99 - v) * 6, 0, 1)
        rgba = ramp(panas, [(0, (0, 40, 12, 0)), (0.12, (2, 90, 28, 90)), (0.34, (6, 190, 48, 215)), (0.6, (40, 255, 80, 250)), (0.82, (170, 255, 150, 255)), (1, (248, 255, 232, 255))])
        im = Image.fromarray(rgba.astype(np.uint8), 'RGBA').resize((W, H), Image.LANCZOS)
        lembar.paste(im, ((f % 8) * W, (f // 8) * H))
    lembar.save(os.path.join(OUT, 'api.webp'), quality=88, method=6)

def asap():
    S = 192
    G = [rng.random((n, n)) for n in (5, 11, 23)]
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    u = (xx / S - 0.5) * 2; v = (yy / S - 0.5) * 2
    n = bising(u * 2.2, v * 2.2, G[0]) * 0.55 + bising(u * 5, v * 5, G[1]) * 0.3 + bising(u * 11, v * 11, G[2]) * 0.15
    r = np.sqrt(u * u + v * v)
    a = np.clip((1 - r) * 1.5 + (n - 0.55) * 1.9, 0, 1) * np.clip((1 - r) * 3, 0, 1)
    terang = np.clip((n - 0.5) * 2.6, 0, 1)
    rgba = np.stack([3 + terang * 6, 10 + terang * 42, 8 + terang * 20, a * 235], -1)
    Image.fromarray(rgba.astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'asap.webp'), quality=82, method=6)

api(); asap()
for n in ('api', 'asap'):
    print(n, os.path.getsize(os.path.join(OUT, n + '.webp')))
