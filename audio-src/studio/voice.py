"""Arrange and mix the vocal stem: sung hooks, screams, growls and gang shouts."""
import numpy as np
import scipy.signal as ss

from amps import around, delay, pan, room
from dsp import SR, compress, db, eq, match_eq, saturate
from singer import Singer, parse, performance

VOICE = ("f1_row_vibrato", 0.95, 1.0)
SECOND = ("f2_row_straight", 0.95, 1.0)  # doubles and harmonies: another throat thickens more than a copy
SCREAM = [("20", "HardcoreScream", "Mid", 1.03), ("6", "BlackShriek", "Mid", 0.97), ("18", "HardcoreScream", "Mid", 0.96)]
GROWL = [("6", "DeathGrowl", "Mid", 0.96), ("25", "DeathGrowl", "Low", 1.03), ("18", "DeathGrowl", "Low", 0.95)]
GANG = [("18", "HardcoreScream", "Mid", 0.96), ("20", "HardcoreScream", "Low", 0.95), ("25", "HardcoreScream", "Mid", 1.04), ("6", "DeathGrowl", "Mid", 0.96), ("20", "HardcoreScream", "Mid", 1.03)]
TRIADS = {"Em": (4, 7, 11), "C": (0, 4, 7), "G": (7, 11, 2), "D": (2, 6, 9), "Am": (9, 0, 4), "B": (11, 3, 6), "F": (5, 9, 0), "E": (4, 8, 11)}
# spectral balance of an upfront lead vocal, 1/3-octave levels
SING_CURVE = {125: -30, 200: -16, 250: -10, 315: -7, 400: -5, 500: -4, 630: -4, 800: -5, 1000: -6, 1250: -7, 1600: -9, 2000: -10, 2500: -11, 3150: -12,
              4000: -14, 5000: -16, 6300: -18, 8000: -20, 10000: -23, 12500: -28}
HARSH_CURVE = {100: -26, 160: -16, 200: -13, 250: -11, 315: -9, 400: -7, 500: -5.5, 630: -5, 800: -4.5, 1000: -5, 1250: -6, 1600: -7.5, 2000: -9, 2500: -10,
               3150: -11, 4000: -13, 5000: -15.5, 6300: -18, 8000: -21, 10000: -25, 12500: -30}


def harmony(notes, song, bar_s):
    """The highest chord tone at least a third under the tune."""
    out = []
    for w, m, a, b, k in notes:
        if k != 1:
            triad = TRIADS[song.CHORUS[int((a + 0.02) // bar_s)]]
            m = next(q for q in range(m - 3, m - 13, -1) if q % 12 in triad)
        out.append([w, m, a, b, k])
    return out


def active_level(x):
    y = eq(x, ("hp", 180), ("hs", 1800, 4))
    p = np.convolve(y**2, np.ones(2400) / 2400, "same")
    return np.sqrt(p[p > p.max() * 0.05].mean())


def upsample(y):
    y = ss.resample_poly(y - y.mean(), 2, 1)
    f = int(0.01 * SR)
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    return y


def air(x, amount):
    """The model stops at 12 kHz. Fold a little of the top octave up by rectifying it."""
    hi = around(lambda v: eq(v, ("hp", 5200), ("hp", 5200)), x)
    top = around(lambda v: eq(np.abs(ss.resample_poly(v, 2, 1))[::2], ("hp", 9500), ("hp", 9500), ("lp", 17000)), hi)
    return x + top * amount


class Bus:
    def __init__(self, n):
        self.x, self.n = np.zeros((n, 2)), n

    def put(self, y, at_s, gain, p, early_ms=0.0):
        i = (np.arange(len(y)) + int(round((at_s - early_ms / 1000) * SR))) % self.n
        self.x[i] += pan(y * gain, p)


def render(song, src, n, step):
    singer = Singer(src, [VOICE, SECOND] + sorted(set(SCREAM + GROWL + GANG)))
    bar_s = 16 * step / SR
    sung, harsh = Bus(n), Bus(n)
    report = []

    def best(prompt, notes, words, seeds, vib=0.38, voiced=True, retries=()):
        """Takes from clearest to least clear. Retries are only sung while no take is clear."""
        cands = []
        for sd in (*seeds, *retries):
            if sd in retries and min(c[3] for c in cands) < 0.1:
                break
            meta, t0, f0 = performance(notes, np.random.default_rng(sd * 7 + 1), vib=vib)
            if not voiced:
                meta["f0"] = " ".join(["0.0"] * len(f0))
            y = singer.take(prompt, meta, sd, steps=32 if voiced else 24)
            text = singer.heard(y)
            err = singer.misheard(words, text)
            cands.append((err + (singer.off_pitch(y, f0)[0] if voiced else 0), sd, text, err, y, t0))
        cands.sort(key=lambda c: c[:2])
        return cands

    def lay(bus, cand, gain, p):
        y = upsample(cand[4])
        bus.put(y / active_level(y) * 0.1, cand[5], gain, p)

    for (style, start, text), words in zip(song.VOCALS, song.LYRICS, strict=True):
        notes = parse(text, start * step / SR, step)
        if style == "sing":
            c = best(VOICE, notes, words, (1, 2, 3, 4), retries=range(41, 53))
            lay(sung, c[0], 1.0, 0.0)
            for d, p in zip(best(SECOND, notes, words, (1, 2)), (-0.75, 0.75)):
                lay(sung, d, db(-9), p)
            low = harmony(notes, song, bar_s)
            lay(sung, best(SECOND, low, words, (11, 12))[0], db(-8), -0.45)
            lay(sung, best(VOICE, low, words, (11, 12))[0], db(-8), 0.45)
            lay(harsh, best(SCREAM[0], notes, words, (1,), voiced=False)[0], db(-15), 0.0)
        elif style == "shout":
            c = None
            for k, who in enumerate(GANG):
                d = best(who, notes, words, (k + 1, k + 21), voiced=False)
                c = c or d
                lay(harsh, d[0], db(-5), (-0.8, -0.4, 0.0, 0.4, 0.8)[k])
                lay(harsh, d[1], db(-9), (0.6, 0.9, -0.6, -0.9, 0.2)[k])
        else:
            team = SCREAM if style == "scream" else GROWL
            c = best(team[0], notes, words, (1, 2, 3), voiced=False, retries=range(41, 49))
            lay(harsh, c[0], 1.0, 0.0)
            lay(harsh, best(team[1], notes, words, (1,), voiced=False)[0], db(-6), -0.6)
            lay(harsh, best(team[2], notes, words, (1,), voiced=False)[0], db(-6), 0.6)
        report.append((style, words, c[0][2], c[0][3]))
    for r in report:
        print(f"  {r[0]:6} {r[1]:32} heard: {r[2]:36} error {r[3]:.2f}")

    def polish(x, curve, thresh, drive):
        x = around(lambda v: eq(v, ("hp", 115), ("hp", 95)), x)
        x, _ = match_eq(x, curve, lo=180, hi=11000, amount=0.75, limit_db=8)
        rms = active_level(x.mean(1))
        x = around(lambda v: compress(v, 20 * np.log10(rms) + thresh, 4.0, 0.003, 0.09), x)
        x = around(lambda v: compress(v, 20 * np.log10(rms) + thresh + 1, 2.5, 0.02, 0.25), x)
        pk = np.percentile(np.abs(x), 99.7)
        x = around(lambda v: saturate(v, drive), x / pk) * pk
        sib = around(lambda v: eq(v, ("hp", 5500), ("hp", 5500), ("lp", 11000)), x)
        tame = around(lambda v: compress(v, 20 * np.log10(rms) - 7, 5, 0.001, 0.05), sib)
        x = x - sib + tame
        x = np.stack([air(x[:, 0], 0.5), air(x[:, 1], 0.5)], 1)
        return x / active_level(x.mean(1)) * 0.1

    beat = 60 / song.BPM
    a = polish(sung.x, SING_CURVE, -4, 1.5)
    b = polish(harsh.x, HARSH_CURVE, -5, 5.0)
    dry = a * db(0.5) + b
    wet = room(a, 1.9, 3, -13, 300, 8000, 0.035) + room(b, 0.7, 4, -14, 300, 6000, 0.012)
    echo = 0.20 * delay(a, beat * 0.75, 0.4, 3800) + 0.14 * delay(b, beat * 0.5, 0.35, 3000)
    key = np.abs(dry).max(1)
    echo = around(lambda v: compress(v[:, :2], -26, 3, 0.01, 0.3, key=v[:, 2]), np.column_stack([echo, key]))
    out = dry + wet + echo
    return around(lambda v: compress(v, 20 * np.log10(v.std()) + 3, 2.0, 0.01, 0.15), out)
