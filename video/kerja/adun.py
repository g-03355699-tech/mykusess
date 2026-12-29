"""Gubah muzik dan kesan bunyi, kemudian adun dengan suara. Gubahan dan bunyi sama seperti video Murai; semuanya dijana di sini (tiada sampel luar)."""
import json
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

HERE = Path(__file__).resolve().parent
R = 48000
DUR = 120.0
N = int(R * DUR)
line = json.loads((HERE / "garis.json").read_text(encoding="utf-8"))
AT = {row[0]: row[1] for row in line["scenes"]}
AYAT, KATA = line["ayat"], line["kata"]
rng = np.random.default_rng(73)


def filt(x, kind, cut, order=2):
    return sosfilt(butter(order, cut, kind, fs=R, output="sos"), x)


def add(bus, at, x, gain=1.0, pan=0.0):
    i = int(round(at * R))
    if i < 0:
        x, i = x[-i:], 0
    x = x[:max(0, bus.shape[0] - i)]
    if len(x):
        bus[i:i + len(x), 0] += x * gain * np.cos((pan + 1) * np.pi / 4) * 1.414
        bus[i:i + len(x), 1] += x * gain * np.sin((pan + 1) * np.pi / 4) * 1.414


def env(n, a, d):
    t = np.arange(n) / R
    return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)


def hz(note):
    return 440.0 * 2 ** ((note - 69) / 12)


def pluck(note, length=.7, bright=1.0):
    n = int(length * R)
    t = np.arange(n) / R
    f = hz(note)
    return (np.sin(2 * np.pi * f * t) * env(n, .003, .20) + .38 * bright * np.sin(2 * np.pi * 3.93 * f * t) * env(n, .001, .05)
            + .22 * np.sin(2 * np.pi * 2 * f * t) * env(n, .002, .11))


def bass(note, length):
    n = int(length * R)
    t = np.arange(n) / R
    f = hz(note)
    x = np.sin(2 * np.pi * f * t) + .45 * np.sin(4 * np.pi * f * t) + .2 * np.sin(6 * np.pi * f * t)
    return np.tanh(1.3 * x) * np.minimum(1, t / .006) * np.minimum(1, (length - t) / .05) * np.exp(-t / .55)


def pad(notes, length):
    n = int(length * R)
    t = np.arange(n) / R
    left, right = np.zeros(n), np.zeros(n)
    for note in notes:
        for detune, side in ((-.06, 0), (.05, 1), (0, 2)):
            phase = (hz(note + detune) * t + rng.random()) % 1
            saw = 2 * phase - 1
            if side != 1:
                left += saw
            if side != 0:
                right += saw
    shape = np.minimum(1, t / .35) * np.minimum(1, (length - t) / .35)
    return np.stack([filt(left, "low", 1100), filt(right, "low", 1100)], 1) * shape[:, None] / len(notes) / 2


KICK = (lambda t: np.sin(2 * np.pi * (48 * t + 14 * (1 - np.exp(-t / .028)))) * np.exp(-t / .13))(np.arange(int(.35 * R)) / R)
HAT = filt(rng.standard_normal(int(.09 * R)), "high", 7500) * np.exp(-np.arange(int(.09 * R)) / R / .018)
CLAP = filt(rng.standard_normal(int(.25 * R)), "band", [900, 4200]) * np.exp(-np.arange(int(.25 * R)) / R / .055)
SHAKE = filt(rng.standard_normal(int(.07 * R)), "band", [4500, 9500]) * np.sin(np.linspace(0, np.pi, int(.07 * R)))

# ---------------------------------------------------------------- muzik: 112 BPM, D major
BEAT = 60 / 112
BAR = 4 * BEAT
GRID = AT["s2"] - 4 * BAR
CHORDS = [([62, 66, 69], 38), ([59, 62, 66], 35), ([55, 59, 62, 66], 31), ([57, 61, 64], 33)]
ARP = [0, 2, 1, 2, 3, 2, 1, 2]
LEAD = [[78, None, 76, 74, None, 76, 78, None], [74, None, 73, 71, None, 69, 71, None], [71, None, 74, 78, None, 76, 74, None], [76, None, 73, 76, None, 81, 78, None]]
music = np.zeros((N, 2))


def level(t):
    """(dram, bes/arpeggio, melodi, pad) mengikut babak"""
    if t < AT["s2"] - .05:
        return 0, .45, 0, 1.0
    if t < AT["s3"] - .05:
        return 1, 1, .55, .7
    if AT["s8"] - .05 <= t < AT["s9"] - .05:
        return .55, .85, .2, .9
    if AT["s10"] - .05 <= t < AT["s11"] - .05:
        return .7, .9, .2, .85
    if t >= AT["s11"] - .05:
        return 1, 1, .8, 1.0
    return .85, .95, .32, .75


bar = 0
while GRID + bar * BAR < DUR - 1.3:
    start = GRID + bar * BAR
    notes, root = CHORDS[bar % 4]
    drums, body, lead, wash = level(start)
    chunk = pad([n - 12 for n in notes] + notes[:1], BAR + .3) * .20 * wash
    i = max(0, int(start * R))
    chunk = chunk[max(0, -int(start * R)):][:N - i]
    music[i:i + len(chunk)] += chunk
    ladder = [n + 12 for n in notes] + [notes[0] + 24]
    for step in range(8):
        at = start + step * BEAT / 2
        if at < 0:
            continue
        add(music, at, pluck(ladder[ARP[step] % len(ladder)], .6), .115 * body * (1 if step % 2 == 0 else .72), .45 * (-1) ** step)
        if lead and LEAD[bar % 4][step]:
            add(music, at, pluck(LEAD[bar % 4][step] + 0, .9, 1.4), .10 * lead, -.15)
        if drums:
            if body > .5 and step in (0, 3, 4, 7):
                add(music, at, bass(root + (12 if step == 7 else 0), BEAT * (.9 if step in (0, 4) else .45)), .21 * body)
            add(music, at + BEAT / 4, HAT, .045 * drums, .3)
            add(music, at, SHAKE, .035 * drums, -.4)
    if drums:
        for beat in range(4):
            add(music, start + beat * BEAT, KICK, .42 * drums)
            if beat % 2:
                add(music, start + beat * BEAT, CLAP, .17 * drums, .05)
        if bar % 8 == 7:
            for k in range(4):
                add(music, start + 3 * BEAT + k * BEAT / 4, CLAP, .06 + .03 * k)
    bar += 1
# akor penutup
for k, note in enumerate((38, 50, 62, 66, 69, 74)):
    add(music, 118.35 + .02 * k, pluck(note, 1.6) if note > 45 else bass(note, 1.6), .16)
fade = np.ones(N)
fade[:int(.6 * R)] = np.linspace(0, 1, int(.6 * R))
fade[-int(.7 * R):] = np.linspace(1, 0, int(.7 * R)) ** 1.5
music *= fade[:, None]

# ---------------------------------------------------------------- kesan bunyi
fx = np.zeros((N, 2))


def whoosh(length=.65, up=True):
    n = int(length * R)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    edges = np.linspace(0, n, 13).astype(int)
    for k in range(12):
        c = 350 * 2 ** ((k if up else 11 - k) * .36)
        part = filt(noise, "band", [c, c * 1.9])
        window = np.interp(np.arange(n), [edges[max(0, k - 1)], edges[k], edges[k + 1], edges[min(12, k + 2)]], [0, 1, 1, 0])
        out += part * window
    return out * np.sin(np.linspace(0, np.pi, n)) ** 1.3


def pop(f=520):
    t = np.arange(int(.11 * R)) / R
    return np.sin(2 * np.pi * (f * t + f * .9 * t * t * 4)) * np.exp(-t / .028)


def click(f=1900):
    n = int(.05 * R)
    t = np.arange(n) / R
    return (filt(rng.standard_normal(n), "band", [f * .6, f * 2]) * np.exp(-t / .006) + .5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / .012))


def chime(notes, gap=.075, length=.9):
    n = int((gap * len(notes) + length) * R)
    out = np.zeros(n)
    for k, note in enumerate(notes):
        x = pluck(note, length, 1.6)
        i = int(k * gap * R)
        out[i:i + len(x)] += x
    return out


def riser(length):
    n = int(length * R)
    t = np.linspace(0, 1, n)
    return filt(rng.standard_normal(n), "high", 1800) * t ** 2.4


def buzz():
    t = np.arange(int(.32 * R)) / R
    return np.tanh(3 * np.sin(2 * np.pi * 118 * t)) * np.minimum(1, t / .01) * np.minimum(1, (.32 - t) / .05)


def cue(scene, at, sound, gain, pan=0.0):
    add(fx, AT[scene] + at, sound, gain, pan)


for index, (name, begin, _) in enumerate(line["scenes"]):
    if index:
        add(fx, begin - .18, whoosh(), .17, .3 * (-1) ** index)
add(fx, AYAT[1][0] + .4, riser(1.3), .06)
add(fx, AT["s11"] - 1.0, riser(1.0), .05)
SUCCESS, BIG = [74, 78, 81], [74, 78, 81, 86, 90]


def w(i, kata, n=0):
    """masa kata disebut (sama seperti W dalam video.html)"""
    x = [k[0] for k in KATA[i] if k[1] == kata]
    return x[n] if len(x) > n else AYAT[i][0]


for at, sound, gain in [
    (.2, pop(420), .20), (w(0, "borang"), pop(520), .17), (w(0, "borang") + .55, pop(700), .12), (w(0, "jadual"), pop(580), .17), (w(0, "jadual") + .5, pop(760), .12), (w(0, "rekod"), pop(640), .17),
    (w(0, "rekod") + .55, pop(820), .12), (w(0, "entah"), pop(500), .14), (w(0, "mana"), pop(880), .14), (AYAT[1][0] + .4, whoosh(1.5), .13), (w(1, "satu"), chime(BIG), .17),
    (AT["s2"] + .15, whoosh(1.5), .11), (AT["s2"] + 1.55, chime(SUCCESS), .15), *[(w(3, k), pop(480 + 90 * i), .17) for i, k in enumerate(("guru", "murid", "ibu"))],
    *[(w(4, k), pop(520 + 90 * i), .16) for i, k in enumerate(("telefon", "tablet", "komputer"))],
    (AT["s3"] + .3, pop(420), .16), *[(AYAT[i][0], pop(460 + 70 * (i - 6)), .19) for i in (6, 7, 8, 9)], *[(AYAT[i][0] + .2 + k * .1, click(2400), .09) for i in (6, 7, 9) for k in range(4)], (AYAT[9][1], chime(SUCCESS), .14),
    (w(10, "jubin") + .2, click(), .34), (w(10, "baca") + .02, pop(620), .13), (w(10, "baca") + .5, pop(420), .15), (w(10, "masuk") + .1, click(1300), .38), (w(10, "masuk") + .16, chime(BIG), .15),
    (w(11, "delima") - .2, chime(SUCCESS), .14), *[(w(11, "jubin") + .15 + i * .28, pop(500 + 90 * i), .16) for i in range(3)],
    *[(AT["s5"] + .4 + i * .16, pop(440 + 70 * i), .12) for i in range(3)], (w(12, "guruku"), pop(560), .17), (w(12, "pdpcku"), pop(640), .17), *[(w(12, "menyemak") + i * .28, pluck(81 + i * 2, .35), .12) for i in range(5)], (w(13, "kelasku"), pop(720), .17), (w(13, "resit"), chime([81, 86]), .14),
    (AT["s6"] + .6, pop(420), .15), *[(w(14, "isi") + i * .42, whoosh(.5), .10) for i in range(3)], (w(14, "erelief") + .1, chime(SUCCESS), .16), (AYAT[15][0], whoosh(.45), .11), (w(15, "ebooking") - .1, click(), .26), (w(15, "ebooking") + .1, click(), .26), (w(15, "ebooking") + .4, chime(SUCCESS), .15),
    (AYAT[16][0], whoosh(.45), .11), (w(16, "sekolah") + .05, pop(300), .26), (w(16, "rekod") + .35, click(1400), .30), (w(16, "kehadiran") + .25, chime(SUCCESS), .16),
    (AT["s7"] + .8, pop(420), .16), *[(w(17, k), pop(500 + 80 * i), .16) for i, k in enumerate(("kelab", "pertandingan", "pajsk"))], (w(17, "koku"), chime(BIG), .20), (w(18, "laporan"), whoosh(.45), .12), (w(18, "slip"), whoosh(.45), .12), (w(18, "pdf"), chime([81, 88]), .17),
    (AT["s8"] + .55, pop(400), .16), (w(19, "permohonan"), pop(560), .15), (w(19, "dihantar") - .25, whoosh(.7), .11), (w(19, "diluluskan") - .35, whoosh(.7), .11), (w(19, "diluluskan") + .4, chime(BIG), .17), (AYAT[20][0] + .1, pop(380), .20), (AYAT[20][0] + .3, chime(SUCCESS), .13), (w(20, "amalan"), pop(640), .15),
    (AT["s9"] + .3, pop(440), .16), (w(21, "murid") + .1, pop(600), .13), (w(21, "ibu") - .2, pop(520), .16), (w(21, "turun"), whoosh(.6), .10), (w(21, "turun") + .9, chime([78, 85]), .14), (AYAT[22][0], whoosh(.45), .11), (w(22, "tanpa"), chime(SUCCESS), .17),
    (AT["s10"] + .3, pop(360), .20), (w(23, "dilindungi"), click(1100), .34), (w(23, "dilindungi") + .06, chime(SUCCESS), .13), *[(w(23, "setiap") + i * .13, pop(480 + 60 * i), .12) for i in range(6)],
    (AYAT[24][0], whoosh(.45), .10), (w(24, "utama") - .35, whoosh(.6), .11), (w(24, "utama") + .3, chime(BIG), .17), (w(24, "gunakannya") + .15, click(1700), .24),
    (AT["s11"] + .35, chime(BIG), .18), *[(AT["s11"] + .95 + i * .16, pop(450 + 60 * i), .11) for i in range(6)], (AYAT[26][0] + .3, pop(560), .18), (AYAT[26][0] + .8, pop(700), .15), (AYAT[26][1] + .3, chime(SUCCESS), .18),
]:
    add(fx, at, sound, gain)

# ---------------------------------------------------------------- suara
voice = np.zeros(N)
klip = [sf.read(HERE / line["suara"] / f"{k:02d}.wav")[0] for k in range(len(AYAT))]
gabung = np.concatenate(klip)
aras = .13 / np.sqrt(np.mean(gabung[np.abs(gabung) > .02] ** 2))          # satu aras bagi semua ayat supaya lenggok asal kekal
for at, x in zip(line["letak"], klip):
    x = filt(x, "high", 70) * aras
    i = int(at * R)
    voice[i:i + len(x)] += x[:N - i]
follow = np.sqrt(np.maximum(0, filt(voice ** 2, "low", 4, 1)))
speech = np.clip(follow / .035, 0, 1)
smooth = lambda x, f: sosfilt(butter(1, f, "low", fs=R, output="sos"), x[::-1])[::-1]
duck = 1 - .70 * np.clip(smooth(speech, 3), 0, 1)
mix = music * duck[:, None] * .80 + fx * (1 - .40 * np.clip(smooth(speech, 5), 0, 1))[:, None] * .75 + np.stack([voice, voice], 1) * 1.35
puncak = np.abs(mix).max()
print("puncak", puncak, "suara lawan muzik semasa bercakap (dB)", round(20 * np.log10(np.sqrt(np.mean((voice[speech > .9] * 1.35) ** 2)) / np.sqrt(np.mean((music * duck[:, None] * .80)[speech > .9] ** 2))), 1))
mix *= min(1, .89 / puncak)               # tiada herotan: aras akhir dan had puncak dibuat oleh ffmpeg
sf.write(HERE / "campuran.wav", mix.astype(np.float32), R, subtype="PCM_24")
