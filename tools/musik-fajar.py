"""Lagu orisinal sinematik tahun baru "First Dawn of 2027": ceria, upbeat, 124 BPM, G mayor, tanpa vokal.
Seluruh nada ditulis untuk Marantau. Kolintang, ukulele, suling, tiup, gendang, tepuk tangan; disintesis dengan numpy.
Pakai: python3 tools/musik-fajar.py   (butuh numpy + ffmpeg) -> web/musik/fajar-pertama.mp3

Birama (1 birama = 1,935 dtk) disusun mengikuti adegan CinemaFajar.html:
  0-1   laut malam       kolintang + tepuk        2-7   pawai masuk (dtk 3,9)   irama penuh
  8-9   matahari naik    gulungan snare           10-25 "Happy New Year" (dtk 19,35)  puncak, 16 birama
  26-27 sama dengan birama 10-11: ujung putaran. Pemutar mengulang birama 11 -> 27 tanpa sambungan terdengar.
"""
import os
import subprocess
import tempfile
import wave
import numpy as np

SR, BPM = 44100, 124
KETUK = 60.0 / BPM
BIRAMA = 4 * KETUK
PUNCAK, JUMLAH = 10, 28
rng = np.random.default_rng(2027)
NADA = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'A': 9, 'B': 11}
AKOR = {'G': ['G', 'B', 'D'], 'D': ['D', 'F#', 'A'], 'Em': ['E', 'G', 'B'], 'C': ['C', 'E', 'G'], 'Am': ['A', 'C', 'E']}
N = int((JUMLAH * BIRAMA + 2.5) * SR)
JALUR = ('kolintang', 'uke', 'suling', 'tiup', 'bass', 'pad', 'kick', 'perkusi', 'tepuk')
jalur = {k: np.zeros(N) for k in JALUR}


def midi(n):
    return 12 * (int(n[-1]) + 1) + NADA[n[:-1]]


def hz(m):
    return 440.0 * 2 ** (((midi(m) if isinstance(m, str) else m) - 69) / 12)


def bar(teks):
    r = [(None if a == '-' else a, float(b)) for a, b in (x.split(':') for x in teks.split())]
    assert abs(sum(b for _, b in r) - 4) < 1e-9, teks
    return r


VERSE = [('G', 'G5:.5 B5:.5 D6:.5 B5:.5 -:.5 A5:.5 B5:1'), ('Em', 'G5:.5 B5:.5 E6:.5 B5:.5 -:.5 A5:.5 G5:1'),
         ('G', 'G5:.5 B5:.5 D6:.5 B5:.5 -:.5 A5:.5 B5:1'), ('Em', 'G5:.5 B5:.5 E6:.5 D6:.5 -:.5 B5:.5 G5:1'),
         ('C', 'E5:.5 G5:.5 C6:.5 G5:.5 -:.5 A5:.5 G5:1'), ('D', 'F#5:.5 A5:.5 D6:.5 A5:.5 -:.5 B5:.5 A5:1'),
         ('G', 'G5:.5 B5:.5 D6:.5 B5:.5 G6:.5 D6:.5 B5:1'), ('Em', 'G5:.5 B5:.5 E6:.5 B5:.5 G6:.5 E6:.5 B5:1'),
         ('C', 'E5:.5 E5:.5 G5:.5 G5:.5 A5:.5 A5:.5 B5:.5 B5:.5'), ('D', 'C6:.5 C6:.5 D6:.5 D6:.5 D6:.25 D6:.25 D6:.25 D6:.25 -:1')]
A = [('G', 'D5:.5 G5:.5 B5:1 A5:.5 G5:.5 B5:1'), ('D', 'A5:.5 F#5:.5 D5:1 F#5:.5 A5:1.5'),
     ('Em', 'G5:.5 B5:.5 E6:1 D6:.5 B5:.5 G5:1'), ('C', 'E5:.5 G5:.5 C6:1 B5:.5 A5:.5 G5:1'),
     ('G', 'D5:.5 G5:.5 B5:1 A5:.5 B5:.5 D6:1'), ('D', 'F#5:.5 A5:.5 D6:1 B5:.5 A5:.5 F#5:1'),
     ('C', 'G5:.5 E5:.5 G5:.5 C6:.5 B5:.5 A5:.5 G5:.5 E5:.5'), ('D', 'F#5:.5 A5:1 B5:.5 A5:2')]
B = [('Em', 'B5:1.5 G5:.5 E5:.5 G5:.5 B5:1'), ('C', 'C6:1.5 B5:.5 G5:1 E5:1'),
     ('G', 'D6:1.5 B5:.5 G5:.5 B5:.5 D6:1'), ('D', 'A5:.5 B5:.5 A5:.5 F#5:.5 D5:2'),
     ('Em', 'E5:.5 G5:.5 B5:.5 E6:.5 D6:.5 B5:.5 G5:1'), ('C', 'C6:.5 B5:.5 A5:.5 G5:.5 E5:1 G5:1'),
     ('Am', 'A5:.5 C6:.5 E6:1 D6:.5 C6:.5 A5:1'), ('D', 'F#5:.5 A5:.5 B5:.5 A5:.5 D6:2')]
LAGU = VERSE + A + B + A[:2]
assert len(LAGU) == JUMLAH


def taruh(nama, mulai, s, kuat=1.0):
    i = int(round(mulai * SR))
    j = min(N, i + len(s))
    if j > i:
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
def kolintang(m):
    t, f = waktu(1.1), hz(m)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / .28) + .3 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / .07) + .12 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / .02)
    return s * amplop(len(t), .002, .1)


def petik(m, lama, terang):                       # dawai: harmonik tinggi mati lebih dulu
    t, f = waktu(lama), hz(m)
    s = sum(np.sin(2 * np.pi * f * k * t) * np.sin(np.pi * k * .22) / k ** 1.1 * np.exp(-t * (3.2 + k * terang)) for k in range(1, 13) if f * k < 14000)
    return s * amplop(len(t), .002, .05)


def suling(m, lama):
    t, f = waktu(lama + .05), hz(m)
    vib = np.clip((t - .22) / .3, 0, 1) * .008 * np.sin(2 * np.pi * 5.6 * t)
    naik = 1 - .03 * np.exp(-t / .018)
    p = 2 * np.pi * np.cumsum(f * naik * (1 + vib)) / SR
    s = np.sin(p) + .3 * np.sin(2 * p) + .14 * np.sin(3 * p) + .05 * np.sin(4 * p)
    s += desis(lama + .05, f * .9, f * 3)[:len(t)] * (.05 + .22 * np.exp(-t / .03))
    return s * amplop(len(t), .015, .06)


def tiup(m, lama):                                # trompet: makin keras makin terang
    t, f = waktu(lama), hz(m)
    e = np.minimum(1, t / .03) * (.72 + .28 * np.exp(-t / .12))
    s = np.zeros(len(t))
    for d in (-.003, .0025):
        for k in range(1, 15):
            if f * k < 12000:
                s += np.sin(2 * np.pi * f * (1 + d) * k * t + k) * e ** (1 + k * .22) / k ** .95
    return s * amplop(len(t), .008, .06) * .5


def bas(m, lama):
    t, f = waktu(lama), hz(m)
    s = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.35 * np.exp(-t * k * 1.6) for k in range(1, 9))
    return s * amplop(len(t), .005, .04)


t = waktu(.32)
KICK = np.sin(2 * np.pi * np.cumsum(48 + 130 * np.exp(-t / .022)) / SR) * np.exp(-t / .11) + .25 * desis(.32, 1500, 6000) * np.exp(-t / .004)
KICK *= amplop(len(t), .001, .05)
t = waktu(.22)
SNARE = .5 * np.sin(2 * np.pi * np.cumsum(185 + 60 * np.exp(-t / .02)) / SR) * np.exp(-t / .06) + .7 * desis(.22, 1200, 9000) * np.exp(-t / .065)
t = waktu(.09)
SHAKER = desis(.09, 5500, 12500) * np.minimum(1, t / .012) * np.exp(-t / .025)
t = waktu(.3)
REBANA = desis(.3, 6500, 13000) * (np.exp(-t / .03) + .35 * np.exp(-t / .1))
t = waktu(2.4)
CRASH = desis(2.4, 3000, 13500) * np.exp(-t / .55) * amplop(len(t), .001, .5)


def tepuk():                                       # beberapa pasang tangan, tidak persis bersamaan
    s = np.zeros(int(.3 * SR))
    for _ in range(7):
        i, x = int(rng.uniform(0, .02) * SR), desis(.16, rng.uniform(750, 1050), rng.uniform(2600, 4200))
        s[i:i + len(x)] += x * np.exp(-waktu(.16)[:len(x)] / .028) * rng.uniform(.6, 1)
    return s / np.max(np.abs(s))


def tom(f):
    t = waktu(.35)
    return np.sin(2 * np.pi * np.cumsum(f + f * .6 * np.exp(-t / .03)) / SR) * np.exp(-t / .12) * amplop(len(t), .001, .05)


# --- susunan ---
for b, (akor, melodi) in enumerate(LAGU):
    w, nada = b * BIRAMA, AKOR[akor]
    fase = 'malam' if b < 2 else 'pawai' if b < 8 else 'naik' if b < PUNCAK else 'puncak'
    dasar = 12 * 3 + NADA[nada[0]]                 # akar bass: C2..B2
    akar = dasar if dasar >= 40 - 4 else dasar + 12
    # melodi
    pos = 0.0
    for nm, dur in bar(melodi):
        if nm:
            x = w + pos * KETUK
            if fase == 'puncak':
                taruh('suling', x, suling(nm, dur * KETUK * .93), .145)
                taruh('tiup', x, tiup(midi(nm) - 12, dur * KETUK * (.8 if dur < 1 else .9)), .19)
                taruh('kolintang', x, kolintang(nm), .21)
            else:
                taruh('kolintang', x, kolintang(nm), .25)
                if b >= 6:
                    taruh('suling', x, suling(nm, dur * KETUK * .9), .07)
        pos += dur
    # ukulele: pola "turun, turun-naik, naik-turun-naik"
    if b >= 1:
        suara = sorted(12 * o + 12 + NADA[n] for n in nada for o in (4, 5) if 64 <= 12 * o + 12 + NADA[n] <= 79)
        for ketuk, naik, kuat in ((0, 0, 1), (1, 0, .85), (1.5, 1, .6), (2.5, 1, .75), (3, 0, .9), (3.5, 1, .6)):
            if b == 9 and ketuk >= 3:
                continue
            for i, m in enumerate(suara[::-1] if naik else suara):
                taruh('uke', w + ketuk * KETUK + i * .011, petik(m, .42, 1.5), .135 * kuat)
    # bass melompat
    if b >= 2:
        kwint = akar + 7
        pola = ((0, akar, .7), (.75, akar, .25), (1.5, akar + 12, .4), (2, akar, .45), (2.5, kwint, .45), (3, akar, .45), (3.5, kwint, .4)) if b != 9 else ((0, akar, .45), (.5, akar, .45), (1, akar, .45), (1.5, akar, .45), (2, akar, .9))
        for ketuk, m, dur in pola:
            taruh('bass', w + ketuk * KETUK, bas(m, dur * KETUK), .24)
    # alas akor
    if fase in ('naik', 'puncak'):
        t = waktu(BIRAMA + .12)
        s = sum(np.sin(2 * np.pi * hz(48 + NADA[n]) * k * (1 + d) * t + k * 1.7 + d * 900) / k ** 1.7 for n in nada for d in (-.004, .004) for k in range(1, 7))
        taruh('pad', w, s * amplop(len(t), .06, .12), .028 if fase == 'puncak' else .014 + .007 * (b - 8))
        if fase == 'puncak':                       # aksen tiup di sela melodi
            for ketuk in ((1.5, 3.5) if b % 2 == 0 else (3.5,)):
                for n in nada:
                    taruh('tiup', w + ketuk * KETUK, tiup(60 + NADA[n] if NADA[n] < 8 else 48 + NADA[n], .16), .10)
    # perkusi
    penuh = fase in ('pawai', 'puncak')
    for k in range(4):
        x = w + k * KETUK
        if penuh or b == 8 or (b == 9 and k < 2):
            taruh('kick', x, KICK, .62)
        if (k % 2 == 1 and b != 9) or b == 0 and k == 3:
            taruh('tepuk', x, tepuk(), .46 if b >= PUNCAK else .34 if b >= 2 else .26)
            if penuh:
                taruh('perkusi', x, SNARE, .30 if fase == 'puncak' else .2)
        if penuh:
            taruh('perkusi', x + .5 * KETUK, REBANA, .2 if fase == 'puncak' else .1)
    if b >= 1 and b != 9:
        for i in range(16):
            taruh('perkusi', w + i * KETUK / 4, SHAKER, .13 if i % 4 == 2 else .07)
    if fase == 'naik':                             # gulungan makin rapat, berhenti satu ketuk sebelum puncak
        langkah = .5 if b == 8 else .25
        for i in range(int(4 / langkah) if b == 8 else 12):
            taruh('perkusi', w + i * langkah * KETUK, SNARE, .12 + .24 * ((b - 8) * 4 + i * langkah) / 8)
    if b == 9:
        for i, f in enumerate((165, 130, 98)):
            taruh('perkusi', w + (3.25 + i * .25) * KETUK, tom(f), .4)
        t = waktu(3 * KETUK)
        taruh('perkusi', w, desis(3 * KETUK, 2500, 9000)[:len(t)] * (t / t[-1]) ** 2, .12)
    if b in (2, PUNCAK, PUNCAK + 8, PUNCAK + 16):
        taruh('perkusi', w, CRASH, .22 if b >= PUNCAK else .13)
    if b in (7, PUNCAK + 7, PUNCAK + 15):          # isian gendang sebelum bagian baru
        for i, f in enumerate((150, 150, 120, 95)):
            taruh('perkusi', w + (3 + i * .25) * KETUK, tom(f), .32)

# pompa halus: alas, ukulele, dan tiup merunduk sedikit di tiap kick
kunci = np.ones(N)
t = waktu(.24)
for b in range(2, JUMLAH):
    for k in range(4):
        if b != 9 or k < 2:
            i = int((b * BIRAMA + k * KETUK) * SR)
            kunci[i:i + len(t)] = np.minimum(kunci[i:i + len(t)], 1 - .34 * np.exp(-t / .075))
for k in ('pad', 'uke', 'tiup', 'bass'):
    jalur[k] *= kunci


def gema(x, detik, benih):
    r = np.random.default_rng(benih)
    n = int(detik * SR)
    ir = saring(r.standard_normal(n), 250, 6500) * np.exp(-np.arange(n) / SR / (detik / 6))
    ir[:int(.012 * SR)] = 0
    ir /= np.sqrt(np.sum(ir ** 2))
    m = 1 << int(np.ceil(np.log2(len(x) + n)))
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)]


geser = {'kolintang': .36, 'uke': .66, 'suling': .5, 'tiup': .56, 'bass': .5, 'pad': .5, 'kick': .5, 'perkusi': .54, 'tepuk': .46}
basah = {'kolintang': .16, 'uke': .08, 'suling': .22, 'tiup': .16, 'bass': 0, 'pad': .2, 'kick': 0, 'perkusi': .07, 'tepuk': .16}
kanal = []
for c, benih in ((0, 11), (1, 23)):
    kering = sum(jalur[k] * ((1 - p) if c == 0 else p) * 2 for k, p in geser.items())
    kanal.append(kering + gema(sum(jalur[k] * basah[k] for k in JALUR), 1.1, benih))
mix = np.stack(kanal, 1)
mix[:, 0], mix[:, 1] = saring(mix[:, 0], 32, 15500), saring(mix[:, 1], 32, 15500)
# naik bertahap: pawai lebih ringan, puncak terasa meledak
mix *= np.interp(np.arange(N) / SR / BIRAMA, [0, 2, 8, 9.7, 9.99, 10], [.74, .74, .76, .9, .9, 1.06])[:, None]
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.7) * .95) * .86
mix[-int(1.5 * SR):] *= np.linspace(1, 0, int(1.5 * SR))[:, None]

if __name__ == '__main__':
    WAV = os.path.join(tempfile.mkdtemp(), 'fajar.wav')
    MP3 = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'musik', 'fajar-pertama.mp3')
    with wave.open(WAV, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix * 32767).astype('<i2').tobytes())
    # penguatan tetap (bukan loudnorm dinamis) supaya birama 11 dan 27 sama persis kerasnya
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', WAV, '-af', 'volume=-1.5dB', '-ar', '44100', '-b:a', '112k', MP3], check=True)
    print(round(N / SR, 1), 'detik ->', os.path.normpath(MP3))
    if os.environ.get('JALUR'):
        for k in JALUR:
            a = jalur[k][int(PUNCAK * BIRAMA * SR):int(26 * BIRAMA * SR)]
            print(k.ljust(10), round(20 * np.log10(np.sqrt(np.mean(a ** 2)) + 1e-9), 1), 'dB rms', round(np.max(np.abs(a)), 2))
