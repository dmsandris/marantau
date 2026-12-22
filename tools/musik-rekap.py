"""Instrumental orisinal Rekap Pelayaran: suling, talempong, bass, gandang, kecrek, ombak.
Seluruh nada ditulis untuk Marantau (bukan turunan lagu lain). Disintesis dengan numpy.
Pakai: python3 tools/musik-rekap.py   (butuh numpy + ffmpeg) -> web/musik/rekap-dermaga-ceria.mp3
"""
import os
import subprocess
import tempfile
import wave
import numpy as np

SR = 44100
BPM = 112
KETUK = 60.0 / BPM
rng = np.random.default_rng(7)

NADA = {'C': 0, 'C#': 1, 'D': 2, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'B': 11, 'A': 9, 'Bb': 10}


def hz(n):
    nama, okt = n[:-1], int(n[-1])
    midi = 12 * (okt + 1) + NADA[nama]
    return 440.0 * 2 ** ((midi - 69) / 12)


AKOR = {
    'D': ['D', 'F#', 'A'], 'G': ['G', 'B', 'D'], 'A': ['A', 'C#', 'E'],
    'Bm': ['B', 'D', 'F#'], 'F#m': ['F#', 'A', 'C#'], 'Em': ['E', 'G', 'B'],
}

def bar(teks):
    return [(None if a == '-' else a, float(b)) for a, b in (x.split(':') for x in teks.split())]

HOOK = [bar(x) for x in (
    'D5:.5 F#5:.5 A5:.5 F#5:.5 B5:1 A5:1', 'G5:.5 B5:.5 A5:.5 G5:.5 F#5:1 D5:.5 -:.5',
    'E5:.5 A5:.5 C#5:.5 E5:.5 G5:.5 F#5:.5 E5:1', 'D5:.5 F#5:.5 A5:1 D6:1 -:1')]
AKOR_HOOK = ['D', 'G', 'A', 'D']
TEMA_A = [bar(x) for x in (
    'F#5:.5 A5:1 F#5:.5 E5:.5 D5:.5 E5:1', 'G5:1 B4:.5 D5:.5 G5:.5 F#5:.5 E5:1',
    'E5:.5 C#5:.5 E5:.5 A5:1 G5:.5 E5:1', 'F#5:1.5 D5:.5 A4:1 -:1',
    'B4:.5 D5:.5 F#5:1 E5:.5 D5:.5 B4:1', 'D5:.5 G5:1 F#5:.5 E5:.5 D5:.5 B4:1',
    'C#5:.5 E5:.5 A5:.5 G5:.5 F#5:.5 E5:.5 C#5:1', 'D5:3 -:1')]
AKOR_A = ['D', 'G', 'A', 'D', 'Bm', 'G', 'A', 'D']
TEMA_B = [bar(x) for x in (
    'B5:1 A5:.5 G5:.5 D5:1 G5:1', 'A5:1.5 E5:.5 C#5:1 E5:1',
    'F#5:.5 A5:.5 C#5:1 F#5:.5 E5:.5 C#5:1', 'D5:.5 F#5:.5 B5:2 -:1',
    'G5:.5 G5:.5 B5:1 A5:.5 G5:.5 D5:1', 'F#5:1 A4:.5 D5:.5 F#5:1 A5:1',
    'G5:.5 F#5:.5 E5:1 B4:.5 E5:.5 G5:1', 'A5:2 G5:.5 E5:.5 C#5:1')]
AKOR_B = ['G', 'A', 'F#m', 'Bm', 'G', 'D', 'Em', 'A']
AKHIR = [bar(x) for x in (
    'B5:1 A5:1 G5:1 E5:1', 'A5:1 G5:.5 E5:.5 C#5:1 E5:1',
    'D5:.5 F#5:.5 A5:.5 B5:.5 D6:2', 'D6:1 -:3')]

# susunan: (jumlah bar, akor, melodi, gandang, pad, pembuka)
BAGIAN = [
    (4, AKOR_HOOK, HOOK, False, False, True),
    (8, AKOR_A, TEMA_A, True, False, False),
    (8, AKOR_B, TEMA_B, True, True, False),
    (8, AKOR_A, TEMA_A, True, True, False),
    (8, AKOR_B, TEMA_B, True, True, False),
    (8, AKOR_A, TEMA_A, True, True, False),
    (4, ['G', 'A', 'D', 'D'], AKHIR, True, True, False),
]

TOTAL_BAR = sum(b[0] for b in BAGIAN)
N = int((TOTAL_BAR * 4 * KETUK + 3) * SR)
jalur = {k: np.zeros(N) for k in ('suling', 'talempong', 'bass', 'gandang', 'pad')}

def taruh(nama, mulai, sinyal):
    i = int(mulai * SR)
    j = min(N, i + len(sinyal))
    jalur[nama][i:j] += sinyal[:j - i]

def amplop(n, naik, lepas):
    e = np.ones(n)
    a, r = min(n, int(naik * SR)), min(n, int(lepas * SR))
    e[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    e[n - r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return e

def saring(x, bawah, atas):
    f = np.fft.rfft(x)
    fr = np.fft.rfftfreq(len(x), 1 / SR)
    g = 1 / (1 + (fr / atas) ** 6)
    if bawah:
        g *= 1 - 1 / (1 + (fr / bawah) ** 6)
    return np.fft.irfft(f * g, len(x))

def suling(mulai, f, lama, sebelum):
    n = int((lama + .09) * SR)
    t = np.arange(n) / SR
    fr = np.full(n, f)
    if sebelum:  # luncuran khas suling bambu
        g = min(n, int(.04 * SR))
        fr[:g] = sebelum * (f / sebelum) ** (np.linspace(0, 1, g) ** .6)
    if lama > .9:  # cengkok pendek di awal nada panjang
        a, b = int(.11 * SR), int(.19 * SR)
        fr[a:b] *= 1 + .1 * np.sin(np.linspace(0, np.pi, b - a))
    vib = np.clip((t - .35) / .5, 0, 1) * .011 * np.sin(2 * np.pi * 5.1 * t)
    fase = 2 * np.pi * np.cumsum(fr * (1 + vib)) / SR
    s = np.sin(fase) + .22 * np.sin(2 * fase) + .09 * np.sin(3 * fase) + .03 * np.sin(4 * fase)
    napas = saring(rng.standard_normal(n), f * .9, f * 3.2) * .16
    napas *= 1 + 1.6 * np.exp(-t / .05)
    e = amplop(n, .025, .08) * (.86 + .14 * np.sin(np.pi * np.clip(t / (lama + .09), 0, 1)))
    taruh('suling', mulai, (s + napas) * e * .30)


def talempong(mulai, f, kuat):
    n = int(1.6 * SR)
    t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * t) * np.exp(-t / .55)
         + .35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / .16)
         + .16 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / .06)
         + .4 * np.sin(2 * np.pi * f * 1.004 * t) * np.exp(-t / .7))
    taruh('talempong', mulai, s * amplop(n, .003, .2) * .11 * kuat)


def bass(mulai, f, lama):
    n = int(lama * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t)
    taruh('bass', mulai, s * np.exp(-t / 1.8) * amplop(n, .02, .2) * .22)


def gandang(mulai, jenis, kuat):
    n = int(.4 * SR)
    t = np.arange(n) / SR
    if jenis == 'dum':
        fr = 68 + 55 * np.exp(-t / .03)
        s = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / .13)
    else:
        s = saring(rng.standard_normal(n), 900, 4200) * np.exp(-t / .035) * .8
    taruh('gandang', mulai, s * amplop(n, .002, .05) * .28 * kuat)


def pad(mulai, nada, lama):
    n = int((lama + .6) * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for nm in nada:
        f = hz(nm + '3')
        for d in (-.004, .004):
            for k in range(1, 7):
                s += np.sin(2 * np.pi * f * (1 + d) * k * t + rng.random() * 6.28) / k ** 1.8
    taruh('pad', mulai, s * amplop(n, .9, .9) * .022)


def kecrek(mulai, kuat):
    n = int(.12 * SR)
    t = np.arange(n) / SR
    x = saring(rng.standard_normal(n), 5000, 11000) * np.exp(-t / .03)
    taruh('gandang', mulai, x * amplop(n, .004, .02) * .10 * kuat)

waktu = 0.0
sebelum = None
for jumlah, akor, melodi, pakai_gandang, pakai_pad, pembuka in BAGIAN:
    for b in range(jumlah):
        nada = AKOR[akor[b]]
        atas = [nada[0] + '5', nada[1] + '5', nada[2] + '5', nada[0] + '6']
        for i, k in enumerate([0, 2, 1, 2, 3, 2, 1, 2]):
            talempong(waktu + i * .5 * KETUK, hz(atas[k]), (.8 if i % 2 else .45) * (.6 if pembuka else 1))
        akar, kwint = nada[0] + '2', nada[2] + '2'
        for ketuk, nm, dur in [(0, akar, 1.2), (1.5, akar, .5), (2, akar, .9), (3, kwint, .9)]:
            bass(waktu + ketuk * KETUK, hz(nm), dur * KETUK)
        if pakai_pad:
            pad(waktu, nada, 4 * KETUK)
        if pakai_gandang:
            for ketuk, jenis, kuat in [(0, 'dum', 1), (1, 'tak', .8), (1.5, 'dum', .7), (2, 'dum', .9),
                                       (2.5, 'tak', .45), (3, 'tak', .85), (3.5, 'tak', .5)]:
                gandang(waktu + ketuk * KETUK, jenis, kuat)
            for i in range(16):
                kecrek(waktu + i * .25 * KETUK, 1 if i % 4 == 2 else .45)
        if pembuka:
            for ketuk in ([0, 2] if b < 3 else [0, 2, 2.5, 3, 3.25, 3.5, 3.75]):
                gandang(waktu + ketuk * KETUK, 'dum' if ketuk < 3 else 'tak', .8)
        posisi = 0.0
        for nm, dur in melodi[b]:
            if nm:
                if pembuka:
                    talempong(waktu + posisi * KETUK, hz(nm), 2.4)
                else:
                    suling(waktu + posisi * KETUK, hz(nm), dur * KETUK * (.86 if dur <= .5 else .95), sebelum)
                    sebelum = hz(nm)
            else:
                sebelum = None
            posisi += dur
        assert abs(posisi - 4) < 1e-9, (akor[b], posisi)
        waktu += 4 * KETUK

# ombak sangat pelan di latar
t = np.arange(N) / SR
ombak = saring(rng.standard_normal(N), 120, 900)
ombak *= .003 + .012 * np.clip(np.sin(2 * np.pi * t / 9.5), 0, 1) ** 2
ombak[t > 7] *= .5


def gema(x, detik, benih):
    r = np.random.default_rng(benih)
    n = int(detik * SR)
    ir = r.standard_normal(n) * np.exp(-np.arange(n) / SR / (detik / 6))
    ir[:int(.018 * SR)] = 0
    ir /= np.sqrt(np.sum(ir ** 2))
    m = 1 << int(np.ceil(np.log2(len(x) + n)))
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)]


geser_kiri = {'suling': .5, 'talempong': .32, 'bass': .5, 'gandang': .58, 'pad': .5}
basah = {'suling': .30, 'talempong': .24, 'bass': .04, 'gandang': .12, 'pad': .35}
kanal = []
for c, benih in ((0, 11), (1, 23)):
    kering = sum(jalur[k] * ((1 - p) if c == 0 else p) * 2 for k, p in geser_kiri.items())
    kirim = sum(jalur[k] * basah[k] for k in jalur)
    kanal.append(kering + gema(kirim, 1.6, benih) + np.roll(ombak, c * int(.4 * SR)))

mix = np.stack(kanal, 1)
mix *= amplop(N, .05, 3.0)[:, None]
mix *= .89 / np.max(np.abs(mix))
WAV = os.path.join(tempfile.mkdtemp(), 'rekap.wav')
MP3 = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'musik', 'rekap-dermaga-ceria.mp3')
with wave.open(WAV, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', WAV, '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '96k', MP3], check=True)
print(round(N / SR, 1), 'detik ->', os.path.normpath(MP3))
