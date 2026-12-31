"""Lagu orisinal BroomBack Island: karnaval pantai yang riang, 140 BPM berayun, F mayor, tanpa vokal.
Seluruh nada ditulis untuk Marantau. Orgel uap, kolintang, siulan, akordeon, ukulele, tuba, terompet, gendang, tepuk; disintesis dengan numpy.
Pakai: python3 tools/musik-broomback.py   (butuh numpy + ffmpeg) -> web/musik/broomback-karnaval.mp3

48 birama (1 birama = 1,714 dtk): A tema orgel | A2 tema dan suara kedua | B siulan di atas akordeon | C kolintang dijawab tepuk
| D rehat ukulele dan siulan | A3 semua bermain. Birama 48 mengulang birama 0, jadi pemutar mengulang birama 1 -> 49 tanpa sambungan.
"""
import os
import subprocess
import tempfile
import wave
import numpy as np

SR, BPM = 44100, 140
KETUK = 60.0 / BPM
BIRAMA = 4 * KETUK
rng = np.random.default_rng(31)
NADA = {'C': 0, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'A': 9, 'Bb': 10, 'B': 11}
AKOR = {'F': ['F', 'A', 'C'], 'C7': ['C', 'E', 'G', 'Bb'], 'Bb': ['Bb', 'D', 'F'], 'Dm': ['D', 'F', 'A'], 'Gm': ['G', 'Bb', 'D'], 'G7': ['G', 'B', 'D', 'F']}
A = [('F', 'C5:.5 F5:.5 A5:.5 F5:.5 C6:1 A5:1'), ('F', 'Bb5:.5 A5:.5 G5:.5 A5:.5 F5:1 C5:1'),
     ('C7', 'E5:.5 G5:.5 Bb5:.5 G5:.5 D6:1 Bb5:1'), ('C7', 'C6:.5 Bb5:.5 A5:.5 G5:.5 A5:1 -:1'),
     ('F', 'C5:.5 F5:.5 A5:.5 F5:.5 C6:1 A5:1'), ('Dm', 'D6:.5 C6:.5 A5:.5 F5:.5 D5:1 F5:1'),
     ('Gm C7', 'G5:.5 A5:.5 Bb5:.5 D6:.5 C6:.5 Bb5:.5 G5:.5 E5:.5'), ('F', 'F5:1 A5:.5 C6:.5 F6:1 -:1')]
A2 = A[:5] + [('Dm', 'D6:.5 F6:.5 D6:.5 A5:.5 F5:1 A5:1'), ('Gm C7', 'Bb5:.5 D6:.5 G6:.5 D6:.5 E6:.5 C6:.5 Bb5:.5 G5:.5'), ('F', 'A5:.5 C6:.5 F6:1 C6:.5 F6:.5 -:1')]
B = [('Bb', 'D6:1.5 C6:.5 Bb5:1 F5:1'), ('F', 'C6:1.5 Bb5:.5 A5:1 F5:1'), ('C7', 'Bb5:1.5 A5:.5 G5:.5 A5:.5 Bb5:1'), ('F', 'A5:.5 C6:.5 A5:.5 F5:.5 C5:2'),
     ('Bb', 'D6:1.5 F6:.5 D6:1 Bb5:1'), ('F', 'C6:1.5 A5:.5 F5:1 A5:1'), ('G7', 'B5:.5 D6:.5 B5:.5 G5:.5 F5:.5 G5:.5 B5:1'), ('C7', 'C6:.5 C6:.5 C6:.5 D6:.5 E6:1 C6:1')]
C = [('F', 'F6:.5 E6:.5 F6:.5 C6:.5 A5:1 -:1'), ('Dm', 'A5:.5 D6:.5 F6:.5 D6:.5 A5:1 -:1'), ('C7', 'G5:.5 C6:.5 E6:.5 C6:.5 G5:1 -:1'), ('C7', 'E6:.5 D6:.5 E6:.5 Bb5:.5 G5:1 -:1'),
     ('F', 'A5:.5 C6:.5 F6:.5 C6:.5 A5:1 -:1'), ('Bb', 'D6:.5 F6:.5 D6:.5 Bb5:.5 F5:1 -:1'), ('C7', 'G5:.5 A5:.5 Bb5:.5 B5:.5 C6:.5 D6:.5 E6:1'), ('F', 'F6:1 C6:.5 A5:.5 F5:1 -:1')]
D = [('Dm', 'A5:1.5 F5:.5 D5:1 F5:1'), ('Bb', 'D6:1.5 Bb5:.5 F5:2'), ('Gm', 'Bb5:1 A5:.5 G5:.5 D5:1 G5:1'), ('C7', 'E5:.5 G5:.5 Bb5:1 G5:2'),
     ('Dm', 'A5:.5 A5:.5 D6:1 C6:.5 A5:.5 F5:1'), ('Bb', 'D6:.5 C6:.5 Bb5:.5 A5:.5 Bb5:1 D6:1'), ('Gm', 'Bb5:.5 D6:.5 G6:1 F6:.5 D6:.5 Bb5:1'), ('C7', 'C6:.5 C6:.5 D6:.5 E6:.5 G6:1 -:1')]
LAGU = [('A', x) for x in A] + [('A2', x) for x in A2] + [('B', x) for x in B] + [('C', x) for x in C] + [('D', x) for x in D] + [('A3', x) for x in A2]
PUTAR = len(LAGU)
assert PUTAR == 48
LAGU += LAGU[:2]                                   # ujung putaran sama dengan awalnya
JUMLAH = len(LAGU)
N = int((JUMLAH * BIRAMA + 1.5) * SR)
JALUR = ('orgel', 'kolintang', 'siul', 'tiup', 'akordeon', 'uke', 'tuba', 'kick', 'perkusi', 'tepuk', 'lucu')
jalur = {k: np.zeros(N) for k in JALUR}


def midi(n):
    return 12 * (int(n[-1]) + 1) + NADA[n[:-1]]


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def bar(teks):
    r = [(None if a == '-' else midi(a), float(b)) for a, b in (x.split(':') for x in teks.split())]
    assert abs(sum(b for _, b in r) - 4) < 1e-9, teks
    return r


def ayun(k):                                       # setengah ketukan kedua sedikit terlambat: iramanya melompat
    u, p = divmod(k, 1)
    return u + (p * 1.2 if p <= .5 else .6 + (p - .5) * .8)


def taruh(nama, mulai, s, kuat=1.0):
    i = int(round(mulai * SR))
    j = min(N, i + len(s))
    if j > i >= 0:
        jalur[nama][i:j] += s[:j - i] * kuat


def amplop(n, naik, lepas):
    e = np.ones(n)
    a, r = min(n, int(naik * SR)), min(n, int(lepas * SR))
    if a:
        e[:a] *= np.linspace(0, 1, a)
    if r:
        e[n - r:] *= np.linspace(1, 0, r) ** 1.5
    return e


def saring(x, bawah, atas):
    m = len(x) + 2048
    fr = np.fft.rfftfreq(m, 1 / SR)
    g = 1 / (1 + (fr / atas) ** 6)
    if bawah:
        g *= 1 - 1 / (1 + (fr / bawah) ** 6)
    return np.fft.irfft(np.fft.rfft(x, m) * g, m)[:len(x)]


def desis(detik, bawah, atas):
    x = saring(rng.standard_normal(int(detik * SR)), bawah, atas)
    return x / np.max(np.abs(x))


def waktu(detik):
    return np.arange(int(detik * SR)) / SR


# --- alat musik ---
def orgel(m, lama):                                # orgel uap: peluit dengan embusan di awal dan getar ringan
    t, f = waktu(lama + .04), hz(m)
    p = 2 * np.pi * f * t + .05 * np.sin(2 * np.pi * 6.3 * t)
    s = np.sin(p) + .42 * np.sin(2 * p) + .16 * np.sin(3 * p) + .1 * np.sin(4 * p) + .5 * np.sin(.5 * p)
    s *= 1 + .07 * np.sin(2 * np.pi * 6.3 * t)
    s += desis(lama + .04, f * 1.5, f * 5)[:len(t)] * (.03 + .3 * np.exp(-t / .016))
    return s * amplop(len(t), .009, .045) * .62


def kolintang(m):
    t, f = waktu(.9), hz(m)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / .2) + .34 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / .055) + .13 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / .016)
    return s * amplop(len(t), .0015, .1)


def siul(m, lama):
    t, f = waktu(lama + .05), hz(m)
    vib = np.clip((t - .16) / .25, 0, 1) * .011 * np.sin(2 * np.pi * 5.8 * t)
    p = 2 * np.pi * np.cumsum(f * (1 - .055 * np.exp(-t / .024)) * (1 + vib)) / SR
    s = np.sin(p) + .07 * np.sin(2 * p) + desis(lama + .05, f * .85, f * 1.6)[:len(t)] * .09
    return s * amplop(len(t), .026, .07)


def tiup(m, lama):
    t, f = waktu(lama), hz(m)
    e = np.minimum(1, t / .022) * (.68 + .32 * np.exp(-t / .1))
    s = np.zeros(len(t))
    for d in (-.003, .0025):
        for k in range(1, 14):
            if f * k < 11000:
                s += np.sin(2 * np.pi * f * (1 + d) * k * t + k) * e ** (1 + k * .22) / k ** .98
    return s * amplop(len(t), .006, .05) * .5


def akordeon(m, lama):
    t, f = waktu(lama), hz(m)
    s = np.zeros(len(t))
    for d in (-.0032, 0, .0036):                   # tiga lidah sedikit sumbang: suara musette
        for k in range(1, 11):
            if f * k < 7500:
                s += np.sin(2 * np.pi * f * (1 + d) * k * t + k * 1.3 + d * 700) / k ** (1.05 if k % 2 else 1.5)
    return s * amplop(len(t), .02, .05) * .3


def petik(m, lama, terang):
    t, f = waktu(lama), hz(m)
    s = sum(np.sin(2 * np.pi * f * k * t) * np.sin(np.pi * k * .22) / k ** 1.1 * np.exp(-t * (3.4 + k * terang)) for k in range(1, 13) if f * k < 14000)
    return s * amplop(len(t), .002, .05)


def tuba(m, lama):
    t, f = waktu(lama), hz(m)
    e = np.minimum(1, t / .02) * (.55 + .45 * np.exp(-t / .13))
    s = sum(np.sin(2 * np.pi * f * k * t) * e ** (1 + k * .3) / k ** 1.05 for k in range(1, 11))
    return s * amplop(len(t), .008, .05) * .7


t = waktu(.3)
KICK = np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t / .02)) / SR) * np.exp(-t / .09) + .2 * desis(.3, 1500, 5000) * np.exp(-t / .004)
KICK *= amplop(len(t), .001, .05)
t = waktu(.2)
SNARE = .4 * np.sin(2 * np.pi * np.cumsum(200 + 60 * np.exp(-t / .02)) / SR) * np.exp(-t / .045) + .7 * desis(.2, 1500, 9500) * np.exp(-t / .05)
t = waktu(.08)
SHAKER = desis(.08, 5500, 12500) * np.minimum(1, t / .01) * np.exp(-t / .02)
t = waktu(.3)
REBANA = desis(.3, 6500, 13000) * (np.exp(-t / .028) + .35 * np.exp(-t / .1))
t = waktu(2)
CRASH = desis(2, 3000, 13500) * np.exp(-t / .45) * amplop(len(t), .001, .5)


def balok(f):                                      # balok kayu
    t = waktu(.12)
    return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.6 * t)) * np.exp(-t / .018) * amplop(len(t), .001, .03)


def tepuk():
    s = np.zeros(int(.3 * SR))
    for _ in range(7):
        i, x = int(rng.uniform(0, .018) * SR), desis(.16, rng.uniform(750, 1050), rng.uniform(2600, 4200))
        s[i:i + len(x)] += x * np.exp(-waktu(.16)[:len(x)] / .026) * rng.uniform(.6, 1)
    return s / np.max(np.abs(s))


def tom(f):
    t = waktu(.32)
    return np.sin(2 * np.pi * np.cumsum(f + f * .6 * np.exp(-t / .03)) / SR) * np.exp(-t / .1) * amplop(len(t), .001, .05)


def klakson(f, lama):                              # terompet karet badut
    t = waktu(lama)
    p = 2 * np.pi * np.cumsum(f * (1 + .05 * np.exp(-t / .03) - .06 * t / lama)) / SR
    s = np.tanh(2.2 * (np.sin(p) + .6 * np.sin(2 * p + .4) + .5 * np.sin(3 * p)))
    return saring(s * amplop(len(t), .008, .05), 250, 3200)


def seluncur(f0, f1, lama):                        # peluit geser
    t = waktu(lama)
    p = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** ((t / lama) ** 1.3) * (1 + .012 * np.sin(2 * np.pi * 7 * t))) / SR
    return (np.sin(p) + .12 * np.sin(2 * p)) * amplop(len(t), .03, .05)


def suara_kedua(m, nada):                          # nada akor terdekat di bawah melodi, minimal 3 semiton
    for d in range(3, 10):
        if (m - d) % 12 in {NADA[n] for n in nada}:
            return m - d
    return m - 12


# --- susunan ---
for b, (bg, (akor, melodi)) in enumerate(LAGU):
    w, ak = b * BIRAMA, akor.split()
    at = lambda k: w + ayun(k) * KETUK
    nada_di = lambda k: AKOR[ak[0] if len(ak) == 1 or k < 2 else ak[1]]
    ke = b % 8
    penuh = bg in ('A', 'A2', 'A3', 'B')
    # melodi
    pos = 0.0
    for m, dur in bar(melodi):
        if m:
            x, lama = at(pos), (ayun(pos + dur) - ayun(pos)) * KETUK
            if bg in ('A', 'A2', 'A3'):
                taruh('orgel', x, orgel(m, lama * (.72 if dur <= .5 else .86)), .2)
                taruh('kolintang', x, kolintang(m + 12 if bg == 'A2' else m), .13)
                if bg != 'A':
                    taruh('orgel', x, orgel(suara_kedua(m, nada_di(pos)), lama * .72), .1)
                if bg == 'A3':
                    taruh('tiup', x, tiup(m - 12, lama * .8), .13)
            elif bg == 'B':
                taruh('siul', x, siul(m, lama * .94), .17)
                taruh('akordeon', x, akordeon(m - 12, lama * .92), .1)
                if ke >= 4:
                    taruh('kolintang', x, kolintang(m), .1)
            elif bg == 'C':
                taruh('kolintang', x, kolintang(m), .25)
                taruh('orgel', x, orgel(m - 12, lama * .5), .075)
            else:
                taruh('siul', x, siul(m, lama * .95), .2)
        pos += dur
    # tuba: um-pah, um-pah
    if bg != 'D' or ke >= 6:
        for k in (0, 2):
            n = nada_di(k)
            akar = 29 + (NADA[n[0]] - 5) % 12      # F1..E2
            m = akar + 12 if akar < 33 else akar
            if k == 2 and len(ak) == 1:
                m = m + 7 if m + 7 <= 46 else m - 5
            if bg == 'C' and k == 2 and ke != 6:
                continue
            taruh('tuba', at(k), tuba(m, .62 * KETUK), .23)
        if ke == 7 and bg != 'C':                  # langkah turun menuju bagian baru
            for k, m in ((3, 36), (3.5, 40)):
                taruh('tuba', at(k), tuba(m, .4 * KETUK), .19)
    # ukulele di ketukan lemah, akordeon menahan
    for k, kuat in (((1, 1), (1.5, .55), (3, 1), (3.5, .55)) if bg != 'D' else ((0, 1), (1, .8), (1.5, .6), (2.5, .75), (3, .9), (3.5, .6))):
        if bg == 'C' and k >= 3:
            continue
        for i, m in enumerate(sorted(12 * o + 12 + NADA[n] for n in nada_di(k) for o in (4, 5) if 64 <= 12 * o + 12 + NADA[n] <= 79)[::1 if k % 1 == 0 else -1]):
            taruh('uke', at(k) + i * .009, petik(m, .34 if bg != 'D' else .5, 1.5), .13 * kuat)
    if penuh:
        for k in (1, 3):
            for n in nada_di(k):
                taruh('akordeon', at(k), akordeon(60 + NADA[n] if NADA[n] < 8 else 48 + NADA[n], .34 * KETUK), .075 if bg != 'B' else .055)
    # terompet menyahut di akhir kalimat
    if bg in ('A2', 'A3', 'B') and ke in (3, 7):
        for k, m in ((3, 72), (3.5, 77)) if ke == 7 else ((3, 77), (3.5, 72)):
            for j in (0, -5 if m == 77 else -3):
                taruh('tiup', at(k), tiup(m + j, .3 * KETUK), .1)
    # perkusi
    if bg != 'D':
        for k in (0, 2):
            taruh('kick', at(k), KICK, .5 if not (bg == 'C' and k == 2) else 0)
        for k in (1, 3):
            if bg != 'C':
                taruh('perkusi', at(k), SNARE, .2 if bg != 'A3' else .26)
                taruh('perkusi', at(k), REBANA, .1)
    for i in range(8):
        taruh('perkusi', at(i * .5), SHAKER, (.1 if i % 2 else .055) * (1.25 if bg == 'D' else 1))
    if bg == 'D':
        for k, f in ((0, 95), (1.5, 130), (2, 95), (2.5, 130), (3.5, 150)):
            taruh('perkusi', at(k), tom(f), .2)
        for k in (1, 3):
            taruh('perkusi', at(k), balok(1250), .12)
    if bg == 'C' and ke not in (6,):               # pertanyaan kolintang, jawaban tepuk
        for k in (3, 3.5):
            taruh('tepuk', at(k), tepuk(), .42)
        taruh('perkusi', at(2.5), balok(1450), .12)
    if bg in ('A3', 'A2') or bg == 'B' and ke >= 4:
        for k in (1, 3):
            taruh('tepuk', at(k), tepuk(), .3 if bg == 'A3' else .18)
    if bg in ('A', 'A2', 'A3') and ke in (1, 5):
        for i, k in enumerate((2, 2.5, 3, 3.5)):
            taruh('perkusi', at(k), balok((1050, 1250, 1050, 1500)[i]), .09)
    if ke == 0 and b % 48 in (8, 16, 24, 40):
        taruh('perkusi', w, CRASH, .15)
    if ke == 7 and bg in ('A', 'B', 'C', 'A3'):
        for i, f in enumerate((150, 150, 120, 95)):
            taruh('perkusi', w + (3 + i * .25) * KETUK, tom(f), .24)
    if bg == 'D' and ke == 7:                      # gulungan dan peluit geser: semua masuk lagi
        for i in range(8):
            taruh('perkusi', w + (2 + i * .25) * KETUK, SNARE, .06 + .025 * i)
        taruh('lucu', w + 2.9 * KETUK, seluncur(700, 2100, 1.05 * KETUK), .13)
    if (bg, ke) in (('A2', 7), ('C', 7)):          # klakson Buddy: dua kali saja dalam satu putaran
        taruh('lucu', at(3), klakson(311, .13), .11)
        taruh('lucu', at(3.5), klakson(233, .2), .12)

kunci = np.ones(N)                                 # orgel, akordeon, dan tiup merunduk tipis di tiap kick
t = waktu(.2)
for b, (bg, _) in enumerate(LAGU):
    if bg != 'D':
        for k in (0, 2):
            i = int((b * BIRAMA + k * KETUK) * SR)
            kunci[i:i + len(t)] = np.minimum(kunci[i:i + len(t)], 1 - .2 * np.exp(-t / .06))
for k in ('akordeon', 'uke', 'tiup', 'orgel'):
    jalur[k] *= kunci


def gema(x, detik, benih):
    r = np.random.default_rng(benih)
    n = int(detik * SR)
    ir = saring(r.standard_normal(n), 300, 6500) * np.exp(-np.arange(n) / SR / (detik / 6))
    ir[:int(.01 * SR)] = 0
    ir /= np.sqrt(np.sum(ir ** 2))
    m = 1 << int(np.ceil(np.log2(len(x) + n)))
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)]


geser = {'orgel': .44, 'kolintang': .64, 'siul': .5, 'tiup': .4, 'akordeon': .34, 'uke': .68, 'tuba': .5, 'kick': .5, 'perkusi': .54, 'tepuk': .47, 'lucu': .6}
basah = {'orgel': .13, 'kolintang': .14, 'siul': .24, 'tiup': .15, 'akordeon': .1, 'uke': .08, 'tuba': .02, 'kick': 0, 'perkusi': .07, 'tepuk': .16, 'lucu': .16}
kanal = []
for c, benih in ((0, 11), (1, 23)):
    kering = sum(jalur[k] * ((1 - p) if c == 0 else p) * 2 for k, p in geser.items())
    kanal.append(kering + gema(sum(jalur[k] * basah[k] for k in JALUR), .9, benih))
mix = np.stack([saring(x, 34, 15000) for x in kanal], 1)
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.7) * .9) * .84

if __name__ == '__main__':
    WAV = os.path.join(tempfile.mkdtemp(), 'karnaval.wav')
    MP3 = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'musik', 'broomback-karnaval.mp3')
    with wave.open(WAV, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', WAV, '-af', 'volume=-2dB', '-ar', '44100', '-b:a', '112k', MP3], check=True)
    print(round(N / SR, 1), 'detik ->', os.path.normpath(MP3))
    if os.environ.get('JALUR'):
        for bg, a in (('A', 0), ('A2', 8), ('B', 16), ('C', 24), ('D', 32), ('A3', 40)):
            i, j = int(a * BIRAMA * SR), int((a + 8) * BIRAMA * SR)
            print(bg.ljust(3), 'campur', round(20 * np.log10(np.sqrt(np.mean(mix[i:j] ** 2))), 1), '|', '  '.join(k + ' ' + str(round(20 * np.log10(np.sqrt(np.mean(jalur[k][i:j] ** 2)) + 1e-9))) for k in JALUR))
        i, j = int(BIRAMA * SR), int(49 * BIRAMA * SR)
        q = int(.5 * SR)
        print('sambungan putaran, korelasi:', round(float(np.corrcoef(mix[i:i + q, 0], mix[j:j + q, 0])[0, 1]), 3), 'puncak', round(float(np.max(np.abs(mix))), 2))
