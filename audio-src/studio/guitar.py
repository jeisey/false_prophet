"""Guitar and bass players: score notes -> a DI signal made of real plucks.

The guitars come from the Guitar-TECHS DI recordings (two different players, so the left and
right tracks are true double tracking). Chords are summed as single strings with a strum
before the amp, which is what makes the amp intermodulate the way a real power chord does.
"""
import pickle

import numpy as np
import scipy.signal as ss

from dsp import SR, db, hz

OPEN = [40, 45, 50, 55, 59, 64]


def playback(x, ratio, n):
    """Varispeed by cubic interpolation on a 2x oversampled source. ratio: scalar or per-sample."""
    x2 = ss.resample_poly(x, 2, 1)
    r = np.broadcast_to(np.asarray(ratio, float), (n,))
    pos = 2 * (np.cumsum(r) - r[0]) + 1
    pos = pos[pos < len(x2) - 3]
    i = pos.astype(np.int64)
    t = pos - i
    a, b, c, d = x2[i - 1], x2[i], x2[i + 1], x2[i + 2]
    y = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
    return np.pad(y, (0, n - len(y)))


class Track:
    """A circular mono buffer: a note that rings past the loop end lands at its start."""

    def __init__(self, n):
        self.x = np.zeros(n)
        self.gate = np.zeros(n)

    def add(self, at, y, gate=None):
        n = len(self.x)
        i = np.arange(int(round(at)), int(round(at)) + len(y)) % n
        self.x[i] += y  # a note is always shorter than the loop, so indices are unique
        g = len(y) if gate is None else min(gate, len(y))
        self.gate[i[:g]] = 1.0


def fade_out(y, ms):
    g = min(len(y), int(ms * SR / 1000))
    y[-g:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, g))
    return y


class Guitarist:
    def __init__(self, bank_path, who, seed, sloppy_ms=2.2):
        with open(bank_path, "rb") as fh:
            self.bank = pickle.load(fh)
        self.who, self.rng, self.sloppy = who, np.random.default_rng(seed), sloppy_ms
        self.recent = {}

    def pluck(self, art, midi, string):
        """Choose a real take: near the wanted pitch and string, never the one just used."""
        pool = self.bank[(self.who, art)]
        near = sorted(
            (abs(z["midi"] - midi) + (0 if string is None else 2.0 * abs(z["string"] - string)) + (0.8 if z["midi"] > midi else 0), k)
            for k, z in enumerate(pool)
            if abs(z["midi"] - midi) <= (4 if art in ("mute", "pinch") else 3)
        )[: 5 if art in ("mute", "norm") else 3]
        assert near, (art, midi)
        used = self.recent.setdefault((art, midi, string), [])
        fresh = [q for q in near if q[1] not in used[-(len(near) - 1) :]] or near
        w = np.exp(-np.array([q[0] for q in fresh]) / 2)
        k = fresh[self.rng.choice(len(fresh), p=w / w.sum())][1]
        used.append(k)
        return pool[k]

    def shake(self, curve, dur, start=0.2, depth=0.42):
        """Finger vibrato on a held note. It only ever bends sharp, and it widens as it goes."""
        if dur < 0.42:
            return curve
        t = np.arange(0, dur, 0.004)
        rate = self.rng.uniform(5.1, 5.7)
        grow = np.clip((t - start) / 0.35, 0, 1)
        y = grow * depth * (0.5 - 0.5 * np.cos(2 * np.pi * rate * np.maximum(0, t - start)))
        return list(zip(t, y + np.interp(t, [c[0] for c in curve], [c[1] for c in curve])))

    def tone(self, art, midi, seconds, vel=1.0, string=None, bend=None, rel_ms=14):
        z = self.pluck(art, midi, string)
        n = int(seconds * SR)
        cents = self.rng.normal(0, 1.8)
        r = 2 ** ((midi - z["midi"] - (z["cents"] - cents) / 100) / 12)
        if bend is not None:
            t = np.arange(n) / SR
            r = r * 2 ** (np.interp(t, [b[0] for b in bend], [b[1] for b in bend]) / 12)
        src = z["x"][: int(n * np.max(r)) + 2400].astype(np.float64)
        return fade_out(playback(src, r, n), rel_ms) * vel

    @staticmethod
    def string_for(midi, low):
        if low:
            return 0 if midi <= 46 else 1 if midi <= 52 else 2
        frets = [(abs(midi - o - 10) + (99 if midi < o else 0), s) for s, o in enumerate(OPEN)]
        return min(frets)[1]

    def play(self, track, notes, step, low=True, shift=0, level=1.0, swing=0.0):
        """shift: transpose in semitones (for a harmony line)."""
        prev = None
        for nt in notes:
            m = nt.midi + shift
            late = abs(self.rng.normal(0, self.sloppy)) * SR / 1000
            at = nt.step * step + (swing * step if nt.step % 2 else 0) + late
            dur = nt.len * step / SR
            beat = 1.0 if nt.step % 4 == 0 else 0.9
            v = level * beat * (1 + self.rng.normal(0, 0.035))
            s = self.string_for(m, low)
            a = nt.art
            if a == "m":
                y = self.tone("mute", m, dur * 0.97, v * 1.15, s, rel_ms=9)
                track.add(at, y)
            elif a == "M":
                for k, iv in enumerate((0, 7)):
                    y = self.tone("mute", m + iv, dur * 0.94, v * (1.1, 0.7)[k], s + k, rel_ms=9)
                    track.add(at + k * self.rng.uniform(1, 3) * SR / 1000, y)
            elif a in "pc":
                parts = ((0, 1.0), (7, 0.82), (12, 0.66)) if a == "p" else ((0, 1.0), (12, 0.9))
                spread = self.rng.uniform(3, 7) * SR / 1000
                for k, (iv, g) in enumerate(parts):
                    y = self.tone("norm", m + iv, dur * 0.965 - k * spread / SR, v * 0.8 * g, min(5, s + (k if a == "p" else 2 * k)), rel_ms=12)
                    track.add(at + k * spread, y)
            elif a == "x":  # a rubbed minor second
                for k, iv in enumerate((0, 1)):
                    track.add(at + k * 0.003 * SR, self.tone("norm", m + iv, dur * 0.96, v * 0.8, s - k if s else 0))
            elif a in "on":
                legato = 0.985 if a == "n" else 0.97
                track.add(at, self.tone("norm", m, dur * legato, v * 0.95, s, rel_ms=10))
            elif a == "v":
                track.add(at, self.tone("vib", m, dur * 0.985, v, s, bend=self.shake([(0, 0)], dur), rel_ms=18))
            elif a == "b":
                up = min(0.16, dur * 0.35)
                b = [(0, 0), (0.03, 0), (up, nt.arg), (dur, nt.arg)]
                track.add(at, self.tone("norm", m, dur * 0.985, v, s, bend=self.shake(b, dur, up + 0.12), rel_ms=18))
            elif a == "s":
                b = [(0, (prev if prev is not None else m - 2) - m), (min(0.09, dur * 0.4), 0), (dur, 0)]
                track.add(at, self.tone("vib" if nt.len >= 6 else "norm", m, dur * 0.985, v, s, bend=self.shake(b, dur), rel_ms=16))
            elif a == "d":  # dive: ring, then fall away
                b = [(0, 0), (dur * 0.45, 0), (dur, nt.arg or -12)]
                track.add(at, self.tone("norm", m, dur * 0.98, v, s, bend=b, rel_ms=60))
            elif a == "h":
                b = [(0, 0), (dur * 0.3, 0), (dur, nt.arg)] if nt.arg else None
                track.add(at, self.tone("pinch", m, dur * 0.98, v, None, bend=b, rel_ms=25))
            else:
                raise ValueError(a)
            prev = m


def detune(x, midi, a=0.05, b=0.6, span=0.9):
    """Cents above the nominal pitch, by autocorrelation within +-span semitones."""
    g = x[int(a * SR) : int(b * SR)]
    g = g - g.mean()
    n = len(g)
    ac = np.fft.irfft(np.abs(np.fft.rfft(g * np.hanning(n), 4 * n)) ** 2)
    lo, hi = SR / hz(midi + span), SR / hz(midi - span)
    lag = np.arange(int(lo), int(hi) + 2)
    fine = np.linspace(lo, hi, 2000)
    best = fine[np.argmax(np.interp(fine, lag, ac[lag]))]
    return 1200 * np.log2(SR / best / hz(midi))


class Bassist:
    """Growlybass: a picked Jazz bass, round-robin sustains and staccatos (CC0)."""

    def __init__(self, folder, seed):
        import re
        from pathlib import Path

        from dsp import load
        from score import pitch

        self.rng, self.takes, self.recent = np.random.default_rng(seed), {}, {}
        for p in sorted(Path(folder).rglob("*.wav")):
            m = re.fullmatch(r"([a-g]b?)(\d)_(ff|f|staccato)_rr(\d)", p.stem)
            if not m:
                continue
            note = pitch(m[1][0].upper() + m[1][1:] + m[2]) - 12  # the files are named an octave high
            x = load(p).mean(1)
            pk = np.abs(x[: SR // 4]).max()
            on = max(0, int(np.argmax(np.abs(x) > pk * 0.06)) - 40)
            self.takes.setdefault((m[3], note), []).append(x[on:])
        for (_, note), xs in self.takes.items():
            for i, x in enumerate(xs):  # level-match by body and measure how sharp the pick pulled it
                xs[i] = (x * 0.12 / np.sqrt(np.mean(x[: SR // 8] ** 2)), detune(x, note))

    def play(self, track, notes, step, octave=0):
        prev = None
        for nt in notes:
            m = nt.midi + octave
            kind = "staccato" if nt.art == "m" else "ff" if (nt.step % 4 == 0 or nt.len >= 4) else "f"
            root = min((q for k, q in self.takes if k == kind), key=lambda q: (abs(q - m), q))
            pool = self.takes[(kind, root)]
            used = self.recent.setdefault((kind, root), [])
            i = self.rng.choice([k for k in range(len(pool)) if k not in used[-(len(pool) - 2) :]])
            used.append(i)
            dur = nt.len * step / SR
            n = int(dur * (0.8 if nt.art == "m" else 0.97) * SR)
            take, cents = pool[i]
            r = np.full(n, 2 ** ((m - root - cents / 100) / 12))
            t = np.arange(n) / SR
            if nt.art == "s":
                r = r * 2 ** (np.interp(t, [0, min(0.1, dur / 2)], [(prev if prev is not None else m - 5) - m, 0]) / 12)
            v = (1.0 if nt.step % 4 == 0 else 0.88) * (1 + self.rng.normal(0, 0.04))
            track.add(nt.step * step + abs(self.rng.normal(0, 1.6)) * SR / 1000, fade_out(playback(take, r, n), 14) * v)
            prev = m


def gate_curve(track, attack_ms=1.0, release_ms=9.0, floor_db=-70):
    """The player's hands: silence between notes no matter how much gain the amp has."""
    g = track.gate
    n = len(g)
    hop = 8
    d = np.concatenate([g[-SR // 2 :], g])
    d = d[: len(d) // hop * hop].reshape(-1, hop).max(1)
    ka, kr = np.exp(-hop / (attack_ms * SR / 1000)), np.exp(-hop / (release_ms * SR / 1000))
    out, e = np.empty(len(d)), 0.0
    for i, v in enumerate(d.tolist()):
        e = v + (ka if v > e else kr) * (e - v)
        out[i] = e
    y = np.interp(np.arange(len(d) * hop), np.arange(len(d)) * hop, out)[SR // 2 :]
    y = np.pad(y, (0, n - len(y)), mode="edge")
    return db(floor_db) + (1 - db(floor_db)) * y
