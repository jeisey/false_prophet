#!/usr/bin/env python3
"""
Generate the soundtrack of level 2 (DEAD NEON): "DEAD MAN'S HAND".

Spaghetti-western metal: tremolo twang, a galloping Phrygian riff, a train
beat, whistles and gang shouts. Everything below is an original score written
as note data, so ONE source produces both deliverables:

  * five sample-aligned WAV stems  -> public/audio/music/dmh_*_loop.wav
  * the same five parts as MIDI    -> audio-src/dead-mans-hand/*.mid
    (one multi-track file plus one file per part, for re-recording in a DAW)

Pure Python standard library, no downloads, fully reproducible (fixed seeds).

Specification (must match SONGS.deadMansHand in src/config/audioConfig.ts):
  * 144 BPM, 4/4, E Phrygian dominant, 24 bars -> exactly 40.000 seconds
  * 48,000 Hz, 16-bit PCM, stereo              -> exactly 1,920,000 samples
  * bar 1 beat 1 at sample 0; tails past the end wrap to the start

Usage:
  python3 scripts/generate-level2-audio.py              # WAV + MIDI
  python3 scripts/generate-level2-audio.py --midi-only
  python3 scripts/generate-level2-audio.py --verify     # only check the WAVs
"""

import math
import os
import random
import struct
import sys
import wave
from array import array

# --------------------------------------------------------------------------
# Timeline
# --------------------------------------------------------------------------
SR = 48_000
BPM = 144
BEATS_PER_BAR = 4
BARS = 24
BEAT = SR * 60 // BPM          # 20,000 samples (exact)
S16 = BEAT // 4                # 5,000 samples (exact)
BAR = BEAT * BEATS_PER_BAR     # 80,000
N = BAR * BARS                 # 1,920,000
assert BEAT * BPM == SR * 60 and S16 * 4 == BEAT and N == 1_920_000

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
WAV_DIR = os.path.join(ROOT, 'public', 'audio', 'music')
MIDI_DIR = os.path.join(ROOT, 'audio-src', 'dead-mans-hand')
PARTS = ('lead', 'rhythm', 'bass', 'drums', 'vocals')
FILES = {
    'lead': 'dmh_lead_guitar_loop.wav',
    'rhythm': 'dmh_rhythm_guitar_loop.wav',
    'bass': 'dmh_bass_loop.wav',
    'drums': 'dmh_drums_loop.wav',
    'vocals': 'dmh_vocals_loop.wav',
}
# playback gains used by the game (only for the full-band headroom report)
GAINS = {'lead': 0.55, 'rhythm': 0.6, 'bass': 0.5, 'drums': 0.78, 'vocals': 0.6}

TAU = 2.0 * math.pi

# --------------------------------------------------------------------------
# THE SCORE — (bar, start16, len16, midi, velocity 0..1, articulation)
#   bars  0-7   A  gallop verse          E E F E / E E G F
#   bars  8-15  B  Andalusian chorus     Am G F E / Am G F E
#   bars 16-23  C  half-time breakdown   E E F E / C D F B(dim)
# --------------------------------------------------------------------------
E, F, G, A, B, C, D = 40, 41, 43, 45, 47, 48, 50
ROOTS = [E, E, F, E, E, E, G, F, A, G, F, E, A, G, F, E, E, E, F, E, C, D, F, B]


def score_rhythm():
    s = []
    for bar, r in enumerate(ROOTS):
        if bar < 8:
            if bar % 2 == 0:
                # gallop, then two stabs a half step up (the "stranger" chord)
                for st in (0, 2, 3, 4, 6, 7, 8, 10, 11):
                    s.append((bar, st, 1, r, 0.95 if st % 4 == 0 else 0.8, 'mute'))
                s.append((bar, 12, 2, r + 1, 1.0, 'open'))
                s.append((bar, 14, 2, r, 0.95, 'open'))
            else:
                # 3+3+3+3+2+2: the limp of a horse with a bad leg
                for st, ln in ((0, 3), (3, 3), (6, 3), (9, 3), (12, 2), (14, 2)):
                    top = r + (1 if st == 9 else 0)
                    s.append((bar, st, 1, top, 1.0, 'mute'))
                    s.append((bar, st + 1, ln - 1, top, 0.55, 'mute'))
        elif bar < 16:
            s.append((bar, 0, 6, r, 1.0, 'open'))
            for st in (6, 7, 8, 10, 11):
                s.append((bar, st, 1, r, 0.8, 'mute'))
            nxt = ROOTS[bar + 1] if bar + 1 < BARS else E
            s.append((bar, 12, 2, r, 0.95, 'open'))
            s.append((bar, 14, 2, (r + nxt) // 2 if bar % 4 != 3 else r + 1, 0.95, 'open'))
        elif bar < 20:
            for st in (0, 3, 6, 7, 10):
                s.append((bar, st, 1, r, 1.0, 'mute'))
            s.append((bar, 11, 3, r + (1 if bar % 2 else 6), 0.95, 'open'))
            s.append((bar, 14, 1, r, 0.85, 'mute'))
            s.append((bar, 15, 1, r, 0.85, 'mute'))
        elif bar < 23:
            s.append((bar, 0, 8, r, 1.0, 'open'))
            for st in (8, 9, 10, 12, 13, 14):
                s.append((bar, st, 1, r, 0.85, 'mute'))
        else:
            for st in (0, 4, 8):
                s.append((bar, st, 2, r, 1.0, 'open'))
            for st in (12, 13, 14, 15):
                s.append((bar, st, 1, r, 0.95, 'mute'))
    return s


def score_bass():
    s = []
    for bar, r in enumerate(ROOTS):
        b = r - 12
        if bar < 8:
            # boom-chick: root / fifth, with a walk into the next bar
            nxt = ROOTS[bar + 1] - 12
            s += [(bar, 0, 3, b, 1.0, ''), (bar, 3, 1, b, 0.7, ''), (bar, 4, 3, b + 7, 0.9, ''), (bar, 7, 1, b, 0.7, '')]
            s += [(bar, 8, 3, b, 1.0, ''), (bar, 11, 1, b, 0.7, '')]
            step = (0, 1) if nxt == b else (nxt + 2, nxt + 1)
            if nxt == b:
                s += [(bar, 12, 2, b + 7, 0.9, ''), (bar, 14, 2, b + 1, 0.9, '')]
            else:
                s += [(bar, 12, 2, step[0], 0.9, ''), (bar, 14, 2, step[1], 0.9, '')]
        elif bar < 16:
            nxt = ROOTS[bar + 1] - 12
            for st in range(0, 12, 2):
                s.append((bar, st, 2, b + (12 if st == 6 else 0), 1.0 if st % 4 == 0 else 0.82, ''))
            s.append((bar, 12, 2, b + 3 if bar % 4 != 3 else b + 4, 0.9, ''))
            s.append((bar, 14, 2, nxt + (1 if nxt < b else -1), 0.95, ''))
        elif bar < 20:
            for st in (0, 3, 6, 7, 10):
                s.append((bar, st, 1 if st == 6 else 2, b, 1.0, ''))
            s.append((bar, 11, 3, b + (1 if bar % 2 else 6), 0.95, ''))
            s.append((bar, 14, 2, b, 0.9, ''))
        elif bar < 23:
            for st in range(0, 16, 2):
                s.append((bar, st, 2, b + (7 if st in (6, 14) else 0), 0.95, ''))
        else:
            for st, m in ((0, b), (4, b + 3), (8, b + 6)):
                s.append((bar, st, 3, m, 1.0, ''))
            for i, m in enumerate((b + 9, b + 6, b + 3, b)):
                s.append((bar, 12 + i, 1, m, 0.95, ''))
    return s


def _harm(m, raised):
    """Diatonic third above in A minor (natural, or harmonic over E)."""
    scale = [0, 2, 4, 5, 8 if raised else 7, 9, 11]  # C D E F G(#) A B
    pcs = sorted(scale)
    ladder = [o * 12 + p for o in range(0, 11) for p in pcs]
    i = min(range(len(ladder)), key=lambda k: abs(ladder[k] - m))
    return ladder[i + 2]


def score_lead():
    s = []

    def twang(bar, *notes):
        for st, ln, m in notes:
            s.append((bar, st, ln, m, 0.95, 'twang'))

    twang(0, (0, 6, 64), (6, 2, 65), (8, 4, 68), (12, 2, 65), (14, 2, 64))
    twang(1, (0, 10, 64), (12, 2, 59), (14, 2, 62))
    twang(2, (0, 6, 65), (6, 2, 69), (8, 6, 72), (14, 2, 69))
    twang(3, (0, 4, 71), (4, 4, 68), (8, 8, 64))
    twang(4, (0, 6, 64), (6, 2, 65), (8, 4, 68), (12, 4, 71))
    twang(5, (0, 8, 76), (8, 2, 74), (10, 2, 72), (12, 4, 71))
    twang(6, (0, 4, 74), (4, 4, 71), (8, 6, 67), (14, 2, 69))
    twang(7, (0, 4, 72), (4, 4, 69), (8, 4, 65), (12, 4, 64))
    chorus = {
        8: ((0, 6, 76), (6, 2, 77), (8, 4, 76), (12, 4, 72)),
        9: ((0, 6, 74), (6, 2, 76), (8, 4, 74), (12, 4, 71)),
        10: ((0, 6, 72), (6, 2, 74), (8, 4, 72), (12, 4, 69)),
        11: ((0, 4, 71), (4, 4, 68), (8, 2, 71), (10, 2, 74), (12, 4, 76)),
        12: ((0, 6, 81), (6, 2, 79), (8, 4, 76), (12, 4, 81)),
        13: ((0, 6, 79), (6, 2, 77), (8, 4, 74), (12, 4, 79)),
        14: ((0, 6, 77), (6, 2, 76), (8, 4, 72), (12, 4, 77)),
        15: ((0, 2, 76), (2, 2, 77), (4, 2, 76), (6, 2, 74), (8, 2, 72), (10, 2, 71), (12, 4, 68)),
    }
    for bar, notes in chorus.items():
        for st, ln, m in notes:
            s.append((bar, st, ln, m, 1.0, 'fuzz'))
            s.append((bar, st, ln, _harm(m, bar % 4 == 3), 0.62, 'fuzz'))
    twang(16, (8, 2, 64), (10, 2, 65), (12, 4, 68))
    twang(17, (8, 2, 71), (10, 2, 72), (12, 4, 71))
    twang(18, (0, 8, 65), (8, 2, 69), (10, 2, 72), (12, 4, 77))
    twang(19, (0, 12, 76))
    runs = {
        20: (84, 72, 83, 72, 81, 72, 79, 72, 81, 72, 83, 72, 84, 72, 88, 84),
        21: (86, 74, 84, 74, 83, 74, 81, 74, 83, 74, 84, 74, 86, 74, 89, 86),
        22: (89, 77, 88, 77, 86, 77, 84, 77, 86, 77, 88, 77, 89, 77, 93, 89),
        23: (83, 80, 77, 74, 83, 80, 77, 74, 86, 83, 80, 77, 89, 86, 83, 80),
    }
    for bar, seq in runs.items():
        for i, m in enumerate(seq):
            s.append((bar, i, 1, m, 0.95 if i % 4 == 0 else 0.8, 'fuzz'))
    return s


def score_vocals():
    s = []

    def put(bar, *notes):
        for st, ln, m, art in notes:
            s.append((bar, st, ln, m, 1.0, art))

    for bar in (0, 4):
        put(bar, (4, 2, 57, 'hey'), (12, 2, 57, 'hey'))
    for bar in (1, 5):
        put(bar, (0, 3, 40, 'growl_o'), (4, 3, 41, 'growl_a'), (8, 6, 40, 'growl_o'))
    put(2, (0, 6, 84, 'whistle'), (6, 2, 81, 'whistle'), (8, 4, 84, 'whistle'), (12, 4, 89, 'whistle'))
    put(3, (0, 14, 88, 'whistle'))
    put(6, (0, 4, 86, 'whistle'), (4, 4, 83, 'whistle'), (8, 6, 79, 'whistle'), (14, 2, 81, 'whistle'))
    put(7, (0, 8, 84, 'whistle'), (8, 8, 80, 'whistle'))
    put(8, (0, 8, 57, 'sing_o'), (8, 8, 60, 'sing_a'))
    put(9, (0, 12, 59, 'sing_a'), (12, 4, 55, 'sing_o'))
    put(10, (0, 8, 57, 'sing_a'), (8, 8, 60, 'sing_e'))
    put(11, (0, 11, 56, 'sing_o'), (12, 2, 57, 'hey'))
    put(12, (0, 8, 64, 'sing_a'), (8, 8, 60, 'sing_o'))
    put(13, (0, 12, 62, 'sing_a'), (12, 4, 59, 'sing_e'))
    put(14, (0, 8, 60, 'sing_o'), (8, 8, 65, 'sing_a'))
    put(15, (0, 15, 64, 'sing_a'))
    put(16, (0, 6, 40, 'growl_a'), (12, 2, 57, 'hey'))
    put(17, (0, 6, 40, 'growl_o'), (12, 2, 57, 'hey'))
    put(18, (0, 6, 41, 'growl_a'), (8, 5, 41, 'growl_o'))
    put(19, (0, 3, 40, 'growl_a'), (4, 2, 57, 'hey'), (12, 2, 57, 'hey'), (14, 2, 59, 'hey'))
    put(20, (0, 15, 60, 'sing_o'))
    put(21, (0, 15, 62, 'sing_a'))
    put(22, (0, 8, 65, 'sing_a'), (8, 8, 69, 'sing_a'))
    put(23, (0, 11, 68, 'sing_a'), (12, 2, 57, 'hey'), (14, 2, 57, 'hey'))
    return s


DRUM_NOTE = {'kick': 36, 'snare': 38, 'ghost': 38, 'hat': 42, 'open': 46, 'crash': 49, 'ride': 51,
             'tomh': 50, 'tomm': 47, 'toml': 45, 'anvil': 56, 'whip': 39}


def score_drums():
    s = []

    def hit(bar, st, name, vel):
        s.append((bar, st, 1, DRUM_NOTE[name], vel, name))

    for bar in range(BARS):
        if bar in (0, 8, 12, 16, 20):
            hit(bar, 0, 'crash', 1.0)
        fill = bar in (3, 7, 15, 23)
        if bar < 8:
            # train beat
            for st in ((0, 6, 8, 14) if bar % 2 == 0 else (0, 3, 6, 8, 9, 14)):
                hit(bar, st, 'kick', 0.95 if st in (0, 8) else 0.8)
            for st in range(16):
                if fill and st >= 8:
                    break
                if st in (4, 12):
                    hit(bar, st, 'snare', 0.95)
                elif st % 4 != 0:
                    hit(bar, st, 'ghost', 0.34 if st % 2 else 0.24)
            for st in range(0, 16, 2):
                hit(bar, st, 'hat', 0.5 if st % 4 == 2 else 0.3)
            if fill:
                for i, n in enumerate(('snare', 'snare', 'tomh', 'tomh', 'tomm', 'tomm', 'toml', 'toml')):
                    hit(bar, 8 + i, n, 0.75 + 0.03 * i)
        elif bar < 16:
            kicks = (0, 2, 6, 8, 10, 14) if bar < 12 else tuple(x for x in range(16) if x not in (4, 12))
            for st in kicks:
                hit(bar, st, 'kick', 0.95 if st % 4 == 0 else 0.76)
            hit(bar, 4, 'snare', 1.0)
            if not fill:
                hit(bar, 12, 'snare', 1.0)
            for st in range(0, 16, 2):
                hit(bar, st, 'ride', 0.6 if st % 4 == 0 else 0.34)
            if bar % 4 == 1:
                hit(bar, 14, 'open', 0.6)
            if fill:
                for i, n in enumerate(('snare', 'tomh', 'tomm', 'toml')):
                    hit(bar, 12 + i, n, 0.9)
        elif bar < 20:
            # half time: the anvil counts, the whip answers
            for st in (0, 3, 6, 7, 10):
                hit(bar, st, 'kick', 1.0)
            hit(bar, 8, 'snare', 1.0)
            hit(bar, 8, 'whip', 0.9)
            for st in (4, 12):
                hit(bar, st, 'anvil', 0.75)
            for st in (0, 4, 8, 12):
                hit(bar, st, 'open', 0.45)
        elif bar < 23:
            for st in range(0, 16, 2):
                hit(bar, st, 'kick', 0.9)
            step = 4 if bar == 20 else 2 if bar == 21 else 1
            for st in range(0, 16, step):
                hit(bar, st, 'snare', 0.55 + 0.4 * (bar - 20 + st / 16) / 3)
        else:
            for st in (0, 4, 8):
                hit(bar, st, 'crash', 0.8)
                hit(bar, st, 'kick', 1.0)
                hit(bar, st, 'snare', 1.0)
            for i, n in enumerate(('tomh', 'tomm', 'toml', 'toml')):
                hit(bar, 12 + i, n, 1.0)
    return s


SCORE = {'lead': score_lead, 'rhythm': score_rhythm, 'bass': score_bass, 'drums': score_drums, 'vocals': score_vocals}


# --------------------------------------------------------------------------
# DSP helpers
# --------------------------------------------------------------------------
def hz(m):
    return 440.0 * 2.0 ** ((m - 69) / 12.0)


def pan(p):
    a = (p + 1.0) * math.pi / 4.0
    return math.cos(a), math.sin(a)


def lowpass(x, cutoff):
    a = 1.0 - math.exp(-TAU * cutoff / SR)
    y = 0.0
    for i, v in enumerate(x):
        y += a * (v - y)
        x[i] = y
    return x


def highpass(x, cutoff):
    a = 1.0 - math.exp(-TAU * cutoff / SR)
    y = 0.0
    for i, v in enumerate(x):
        y += a * (v - y)
        x[i] = v - y
    return x


def fade(x, attack=0.001, release=0.01):
    n = len(x)
    a = min(n, max(1, int(attack * SR)))
    r = min(n, max(1, int(release * SR)))
    for i in range(a):
        x[i] *= i / a
    for i in range(r):
        x[n - 1 - i] *= i / r
    return x


class Stereo:
    """Circular stereo buffer: anything ringing past the end wraps to bar 1."""

    def __init__(self):
        self.l = array('d', bytes(8 * N))
        self.r = array('d', bytes(8 * N))

    def add(self, start, mono, gl, gr):
        l, r = self.l, self.r
        j = start % N
        for v in mono:
            l[j] += v * gl
            r[j] += v * gr
            j += 1
            if j == N:
                j = 0

    def normalize(self, target):
        peak = max(max(self.l), -min(self.l), max(self.r), -min(self.r))
        k = target / peak
        self.l = array('d', (v * k for v in self.l))
        self.r = array('d', (v * k for v in self.r))
        return self


def pluck(freq, length, t60, dull, seed, pick=0.14):
    """Karplus-Strong string with an allpass for exact tuning."""
    rnd = random.Random(seed)
    period = SR / freq
    n = int(period - dull - 0.1)
    frac = period - dull - n
    c = (1.0 - frac) / (1.0 + frac)
    noise = [rnd.uniform(-1.0, 1.0) for _ in range(n)]
    off = max(1, int(n * pick))
    string = [noise[i] - noise[i - off] for i in range(n)]
    g = 10.0 ** (-3.0 * period / (SR * t60))
    ga, gb = g * (1.0 - dull), g * dull
    prev = ax = ay = 0.0
    out = [0.0] * length
    k = 0
    for i in range(length):
        y = string[k]
        out[i] = y
        v = ga * y + gb * prev
        prev = y
        ay = c * v + ax - c * ay
        ax = v
        string[k] = ay
        k += 1
        if k == n:
            k = 0
    return out


def warp(src, length, vib_depth, vib_rate=5.6, delay=0.18, bend=0.0):
    """Resample with vibrato and an optional scoop up into the note."""
    out = [0.0] * length
    p = 0.0
    last = len(src) - 2
    sin, exp = math.sin, math.exp
    for i in range(length):
        k = int(p)
        if k >= last:
            break
        fr = p - k
        out[i] = src[k] + (src[k + 1] - src[k]) * fr
        t = i / SR
        d = vib_depth * min(1.0, max(0.0, t - delay) / 0.25)
        p += 1.0 + d * sin(TAU * vib_rate * t) - bend * exp(-t * 38.0)
    return out


def drive(x, amount):
    tanh = math.tanh
    return [tanh(v * amount) for v in x]


# --------------------------------------------------------------------------
# Instruments
# --------------------------------------------------------------------------
def render_rhythm(buf):
    cache = {}
    for side, cents, late, p in ((0, -5.0, 0, -0.8), (1, 5.0, 60, 0.8)):
        gl, gr = pan(p)
        det = 2.0 ** (cents / 1200.0)
        for bar, st, ln, m, vel, art in SCORE['rhythm']():
            mute = art == 'mute'
            length = int(S16 * (0.94 if mute else ln)) - 90
            if mute and ln > 1:
                length = S16 - 90
            key = (m, length, mute, side)
            if key not in cache:
                x = [0.0] * length
                for k, iv in enumerate((0, 7, 12)):
                    v = pluck(hz(m + iv) * det, length, 0.16 if mute else 2.6, 0.5 if mute else 0.24, m * 97 + k * 13 + side)
                    for i in range(length):
                        x[i] += v[i]
                x = drive(highpass(x, 95.0), 3.4 if mute else 3.0)
                x = lowpass(lowpass(x, 3300.0 if mute else 4000.0), 4600.0)
                if mute:
                    # palm thump under the string noise
                    f = hz(m)
                    for i in range(length):
                        t = i / SR
                        x[i] += 0.55 * math.sin(TAU * f * t) * math.exp(-t * 26.0)
                cache[key] = fade(x, 0.0006, 0.008)
            buf.add(bar * BAR + st * S16 + late, cache[key], vel * gl, vel * gr)
    return buf.normalize(0.42)


def render_bass(buf):
    cache = {}
    for bar, st, ln, m, vel, _ in SCORE['bass']():
        length = ln * S16 - 220
        key = (m, length)
        if key not in cache:
            f = hz(m)
            x = pluck(f, length, 1.5, 0.42, m * 53, pick=0.2)
            clean = lowpass(list(x), 380.0)
            dirt = lowpass(highpass(drive(x, 3.2), 160.0), 1900.0)
            y = [0.0] * length
            for i in range(length):
                t = i / SR
                y[i] = clean[i] * 1.1 + dirt[i] * 0.42 + 0.7 * math.sin(TAU * f * t) * math.exp(-t * 3.2)
            cache[key] = fade(y, 0.0015, 0.012)
        buf.add(bar * BAR + st * S16, cache[key], vel * 0.707, vel * 0.707)
    return buf.normalize(0.45)


def render_lead(buf):
    cache = {}
    for bar, st, ln, m, vel, art in SCORE['lead']():
        at = bar * BAR + st * S16
        if art == 'twang':
            # baritone + guitar in octaves through a trembling spring tank
            for shift, g, p in ((0, 1.0, -0.12), (-12, 0.62, 0.18)):
                length = ln * S16 + S16
                key = ('t', m + shift, length)
                if key not in cache:
                    raw = pluck(hz(m + shift), length + 800, 2.4, 0.3, (m + shift) * 71, pick=0.09)
                    x = warp(raw, length, 0.0042 if ln >= 6 else 0.0, 5.0, 0.2, 0.018)
                    x = lowpass(highpass(drive(x, 1.25), 140.0), 5200.0)
                    for i in range(length):
                        x[i] *= 0.74 + 0.26 * math.sin(TAU * (BPM / 60.0 * 3.0) * i / SR + 1.2)
                    cache[key] = fade(x, 0.0008, 0.06)
                gl, gr = pan(p)
                x = cache[key]
                buf.add(at, x, vel * g * gl, vel * g * gr)
                for tap, eg in ((3 * S16 + 137, 0.30), (6 * S16 + 411, 0.17), (9 * S16 + 733, 0.09)):
                    buf.add(at + tap, x, vel * g * eg * gr, vel * g * eg * gl)
        else:
            length = ln * S16 - (120 if ln == 1 else 260)
            key = ('f', m, length)
            if key not in cache:
                raw = pluck(hz(m), length + 1200, 5.5, 0.2, m * 31 + 7, pick=0.11)
                x = warp(raw, length, 0.0075 if ln >= 4 else 0.0, 5.9, 0.14, 0.03 if ln >= 4 else 0.0)
                x = lowpass(lowpass(highpass(drive(x, 5.5), 220.0), 3600.0), 4400.0)
                cache[key] = fade(x, 0.0012, 0.018)
            gl, gr = pan(-0.25 if vel >= 0.8 else 0.4)
            buf.add(at, cache[key], vel * 0.8 * gl, vel * 0.8 * gr)
            buf.add(at + 3 * S16, cache[key], vel * 0.15 * gr, vel * 0.15 * gl)
    return buf.normalize(0.42)


def noise_hit(length_s, seed, decay, hp, lp=None):
    rnd = random.Random(seed)
    n = int(length_s * SR)
    exp = math.exp
    x = [rnd.uniform(-1.0, 1.0) * exp(-i / SR * decay) for i in range(n)]
    highpass(x, hp)
    if lp:
        lowpass(x, lp)
    return x


def drum_kit():
    sin, exp = math.sin, math.exp
    kit = {}
    n = int(0.28 * SR)
    ph = 0.0
    x = [0.0] * n
    for i in range(n):
        t = i / SR
        ph += (50.0 + 150.0 * exp(-t * 42.0)) / SR
        x[i] = sin(TAU * ph) * exp(-t * 10.0) + 0.75 * exp(-t * 520.0) * sin(TAU * 3100.0 * t)
    kit['kick'] = fade(x, 0.0002, 0.02)
    x = noise_hit(0.3, 11, 15.0, 900.0, 9000.0)
    for i in range(len(x)):
        t = i / SR
        x[i] = x[i] * 1.0 + (sin(TAU * 212.0 * t) + 0.6 * sin(TAU * 334.0 * t)) * exp(-t * 30.0) * 0.55
    kit['snare'] = fade(x, 0.0003, 0.03)
    kit['ghost'] = fade(noise_hit(0.09, 12, 55.0, 1400.0, 7000.0), 0.0004, 0.01)
    kit['hat'] = fade(noise_hit(0.06, 13, 85.0, 6500.0), 0.0002, 0.01)
    kit['open'] = fade(noise_hit(0.4, 14, 9.0, 5200.0), 0.0004, 0.05)
    kit['crash'] = fade(noise_hit(1.7, 15, 2.6, 3200.0), 0.0004, 0.15)
    x = noise_hit(0.5, 16, 12.0, 6000.0)
    for i in range(len(x)):
        t = i / SR
        x[i] = x[i] * 0.45 + (sin(TAU * 3170.0 * t) + sin(TAU * 4460.0 * t) * 0.7) * exp(-t * 11.0) * 0.16
    kit['ride'] = fade(x, 0.0003, 0.05)
    for name, f in (('tomh', 190.0), ('tomm', 140.0), ('toml', 98.0)):
        n = int(0.32 * SR)
        ph = 0.0
        x = [0.0] * n
        for i in range(n):
            t = i / SR
            ph += f * (1.0 + 0.55 * exp(-t * 26.0)) / SR
            x[i] = sin(TAU * ph) * exp(-t * 9.5) + 0.3 * exp(-t * 300.0) * sin(TAU * 1800.0 * t)
        kit[name] = fade(x, 0.0004, 0.03)
    n = int(0.9 * SR)
    x = [0.0] * n
    for f, a, d in ((1318.0, 1.0, 5.0), (2093.0, 0.7, 6.5), (3520.0, 0.6, 9.0), (5274.0, 0.35, 14.0)):
        for i in range(n):
            t = i / SR
            x[i] += a * sin(TAU * f * 1.013 * t) * exp(-t * d) * 0.4
    kit['anvil'] = fade(x, 0.0002, 0.05)
    # whip: a rising whoosh that ends in a crack (starts early, cracks on the beat)
    rnd = random.Random(17)
    lead_in = S16 * 2
    n = lead_in + int(0.22 * SR)
    y = 0.0
    x = [0.0] * n
    for i in range(n):
        v = rnd.uniform(-1.0, 1.0)
        if i < lead_in:
            k = i / lead_in
            y += (0.05 + 0.4 * k * k) * (v - y)
            x[i] = y * k * k * 0.4
        else:
            t = (i - lead_in) / SR
            x[i] = v * exp(-t * 60.0) + 0.3 * v * exp(-t * 14.0)
    kit['whip'] = fade(highpass(x, 700.0), 0.001, 0.03)
    return kit


DRUM_MIX = {'kick': (0.95, 0.0), 'snare': (0.8, 0.03), 'ghost': (0.5, 0.05), 'hat': (0.42, 0.35), 'open': (0.36, 0.35),
            'crash': (0.55, -0.35), 'ride': (0.42, 0.45), 'tomh': (0.85, -0.3), 'tomm': (0.9, 0.0), 'toml': (0.95, 0.3),
            'anvil': (0.42, -0.45), 'whip': (0.6, 0.4)}


def render_drums(buf):
    kit = drum_kit()
    for bar, st, _ln, _m, vel, name in SCORE['drums']():
        g, p = DRUM_MIX[name]
        gl, gr = pan(p)
        at = bar * BAR + st * S16 - (2 * S16 if name == 'whip' else 0)
        buf.add(at, kit[name], vel * g * gl * 1.414, vel * g * gr * 1.414)
    return buf.normalize(0.52)


FORMANTS = {
    'a': ((730, 1.0, 90), (1090, 0.5, 110), (2440, 0.28, 160)),
    'o': ((500, 1.0, 80), (840, 0.45, 100), (2410, 0.15, 160)),
    'e': ((530, 1.0, 80), (1840, 0.42, 130), (2480, 0.28, 160)),
}


def formant(src, vowel, scale=1.0, wide=1.0):
    out = [0.0] * len(src)
    for fc, gain, bw in FORMANTS[vowel]:
        w = TAU * fc * scale / SR
        al = math.sin(w) / (2.0 * fc * scale / (bw * wide))
        b0, a1, a2 = al / (1 + al), -2.0 * math.cos(w) / (1 + al), (1 - al) / (1 + al)
        x1 = x2 = y1 = y2 = 0.0
        for i, x in enumerate(src):
            y = b0 * (x - x2) - a1 * y1 - a2 * y2
            x2, x1, y2, y1 = x1, x, y1, y
            out[i] += y * gain
    return out


def render_voice(m, length, art, seed):
    rnd = random.Random(seed)
    sin, exp, tanh = math.sin, math.exp, math.tanh
    f0 = hz(m)
    if art == 'whistle':
        out = [0.0] * length
        ph = 0.0
        air = 0.0
        for i in range(length):
            t = i / SR
            f = f0 * (1.0 - 0.055 * exp(-t * 26.0) + 0.011 * min(1.0, max(0.0, t - 0.14) / 0.2) * sin(TAU * 5.4 * t))
            ph += f / SR
            air += 0.32 * (rnd.uniform(-1.0, 1.0) - air)
            out[i] = (sin(TAU * ph) + 0.1 * sin(2 * TAU * ph) + 0.22 * air) * min(1.0, t / 0.03)
        return fade(out, 0.004, 0.05)
    if art == 'hey':
        # a small gang: five detuned throats
        out = [0.0] * length
        for k in range(5):
            f = f0 * 2.0 ** (rnd.uniform(-1.6, 1.6) / 12.0)
            late = int(rnd.uniform(0, 0.012) * SR)
            ph = rnd.random()
            src = [0.0] * length
            for i in range(late, length):
                t = (i - late) / SR
                ph += f * (1.0 + 0.16 * exp(-t * 16.0) - 0.1 * t) / SR
                src[i] = 2.0 * (ph - int(ph)) - 1.0 + rnd.uniform(-0.55, 0.55)
            v = formant(src, 'e' if k % 2 else 'a', 1.0 + 0.05 * (k - 2), 1.5)
            for i in range(length):
                t = i / SR
                out[i] += v[i] * min(1.0, t / 0.01) * exp(-t * 6.5)
        return fade([tanh(v * 1.5) for v in out], 0.003, 0.05)
    style, vowel = art.split('_')
    ph = rnd.random()
    ph2 = rnd.random()
    src = [0.0] * length
    if style == 'growl':
        for i in range(length):
            t = i / SR
            ph += f0 * 2 * (1.0 + 0.02 * sin(TAU * 4.0 * t)) / SR
            rattle = 0.5 + 0.5 * sin(TAU * 36.0 * t + 2.0 * sin(TAU * 9.0 * t))
            src[i] = ((2.0 * (ph - int(ph)) - 1.0) * 0.6 + rnd.uniform(-0.9, 0.9)) * rattle
        v = formant(src, vowel, 0.92, 2.2)
        for i in range(length):
            t = i / SR
            v[i] = tanh(v[i] * 6.0) * min(1.0, t / 0.01) * (0.35 + 0.65 * exp(-t * 3.2))
        return fade(v, 0.004, 0.05)
    for i in range(length):
        t = i / SR
        vib = 0.012 * min(1.0, max(0.0, t - 0.1) / 0.3) * sin(TAU * 5.3 * t)
        ph += f0 * (1.0 + vib - 0.03 * exp(-t * 18.0)) / SR
        ph2 += f0 * (1.006 + vib) / SR
        src[i] = (2.0 * (ph - int(ph)) - 1.0) * 0.6 + (2.0 * (ph2 - int(ph2)) - 1.0) * 0.4 + rnd.uniform(-0.09, 0.09)
    v = formant(src, vowel)
    for i in range(length):
        v[i] = tanh(v[i] * 3.0) * min(1.0, i / SR / 0.05)
    return fade(v, 0.006, 0.06)


VOICE_GAIN = {'whistle': 0.55, 'hey': 1.0, 'growl': 0.95, 'sing': 0.85}


def render_vocals(buf):
    cache = {}
    for bar, st, ln, m, vel, art in SCORE['vocals']():
        length = ln * S16 - 300
        key = (m, length, art)
        if key not in cache:
            cache[key] = render_voice(m, length, art, m * 101 + ln)
        g = VOICE_GAIN[art.split('_')[0]] * vel
        at = bar * BAR + st * S16
        x = cache[key]
        buf.add(at, x, g * 0.72, g * 0.72)
        buf.add(at + 420, x, g * 0.2, g * 0.32)
        # canyon slap: quarter-note echoes, wrapped
        for k, eg in ((1, 0.22), (2, 0.12), (3, 0.06)):
            gl, gr = pan(0.6 if k % 2 else -0.6)
            buf.add(at + k * BEAT, x, g * eg * gl, g * eg * gr)
    return buf.normalize(0.42)


RENDER = {'lead': render_lead, 'rhythm': render_rhythm, 'bass': render_bass, 'drums': render_drums, 'vocals': render_vocals}


# --------------------------------------------------------------------------
# MIDI (type 1, 480 ticks per quarter)
# --------------------------------------------------------------------------
TPQ = 480
TITLES = {'lead': 'VEX - Lead Guitar', 'rhythm': 'ASH - Rhythm Guitar', 'bass': 'GRAVE - Bass', 'drums': 'RIOT - Drums', 'vocals': 'NYX - Vocals'}
CHANNEL = {'lead': 0, 'rhythm': 1, 'bass': 2, 'drums': 9, 'vocals': 3}
PROGRAM = {'lead': 29, 'rhythm': 30, 'bass': 34, 'vocals': 53}


def vlq(n):
    out = [n & 0x7F]
    n >>= 7
    while n:
        out.append((n & 0x7F) | 0x80)
        n >>= 7
    return bytes(reversed(out))


def meta(kind, data):
    return bytes((0xFF, kind)) + vlq(len(data)) + data


def track(events):
    """events: (tick, order, bytes) -> a finished MTrk chunk."""
    data = b''
    last = 0
    for tick, _, msg in sorted(events, key=lambda e: (e[0], e[1])):
        data += vlq(tick - last) + msg
        last = tick
    end = BARS * BEATS_PER_BAR * TPQ
    data += vlq(max(0, end - last)) + meta(0x2F, b'')
    return b'MTrk' + struct.pack('>I', len(data)) + data


def conductor():
    ev = [(0, 0, meta(0x03, b"Dead Man's Hand")),
          (0, 1, meta(0x51, struct.pack('>I', round(60_000_000 / BPM))[1:])),
          (0, 2, meta(0x58, bytes((4, 2, 24, 8))))]
    for bar, name in ((0, b'A - gallop'), (8, b'B - chorus'), (16, b'C - breakdown')):
        ev.append((bar * BEATS_PER_BAR * TPQ, 3, meta(0x06, name)))
    return track(ev)


def part_track(part):
    ch = CHANNEL[part]
    ev = [(0, 0, meta(0x03, TITLES[part].encode('ascii')))]
    if part in PROGRAM:
        ev.append((0, 1, bytes((0xC0 | ch, PROGRAM[part]))))
    t16 = TPQ // 4
    taken = set()
    for bar, st, ln, m, vel, art in SCORE[part]():
        notes = (m, m + 7, m + 12) if part == 'rhythm' else (m,)
        on = (bar * 16 + st) * t16
        length = max(1, ln * t16 - (t16 // 2 if art == 'mute' else 8))
        for n in notes:
            if (on, n) in taken:
                continue  # one voice per pitch and tick
            taken.add((on, n))
            ev.append((on, 3, bytes((0x90 | ch, n, max(1, min(127, round(vel * 118)))))))
            ev.append((on + length, 2, bytes((0x80 | ch, n, 0))))
    return track(ev)


def write_midi():
    os.makedirs(MIDI_DIR, exist_ok=True)
    tempo = conductor()
    parts = {p: part_track(p) for p in PARTS}

    def save(name, chunks):
        path = os.path.join(MIDI_DIR, name)
        with open(path, 'wb') as fh:
            fh.write(b'MThd' + struct.pack('>IHHH', 6, 1, len(chunks), TPQ) + b''.join(chunks))
        print('wrote   %s' % os.path.relpath(path, ROOT))

    save('dead-mans-hand.mid', [tempo] + [parts[p] for p in PARTS])
    for p in PARTS:
        save('dead-mans-hand_%s.mid' % p, [tempo, parts[p]])


# --------------------------------------------------------------------------
# WAV I/O
# --------------------------------------------------------------------------
def write_wav(path, buf):
    frames = array('h', bytes(4 * N))
    frames[0::2] = array('h', (int(round(max(-1.0, min(1.0, v)) * 32767)) for v in buf.l))
    frames[1::2] = array('h', (int(round(max(-1.0, min(1.0, v)) * 32767)) for v in buf.r))
    if sys.byteorder == 'big':
        frames.byteswap()
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(frames.tobytes())


def verify():
    ok = True
    mix = array('d', bytes(16 * N))
    for part in PARTS:
        path = os.path.join(WAV_DIR, FILES[part])
        if not os.path.exists(path):
            print('MISSING %s' % path)
            ok = False
            continue
        with wave.open(path, 'rb') as w:
            got = (w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes(), w.getcomptype())
            data = array('h', w.readframes(w.getnframes()))
        good = got == (2, 2, SR, N, 'NONE')
        ok = ok and good
        rms = math.sqrt(sum(v * v for v in data) / len(data)) / 32768.0
        print('%s %-28s %s  rms %.4f' % ('OK ' if good else 'BAD', FILES[part], got, rms))
        if good:
            g = GAINS[part] / 32768.0
            for i, v in enumerate(data):
                mix[i] += v * g
    peak = max(max(mix), -min(mix))
    print('full band at game gains: peak %.2f dBFS' % (20.0 * math.log10(peak or 1e-9)))
    if not ok:
        sys.exit(1)
    print("Dead Man's Hand: 144 BPM, 4/4, 24 bars = 40.000 s, 48 kHz, 16-bit PCM stereo.")


def main():
    if '--verify' not in sys.argv:
        write_midi()
        if '--midi-only' in sys.argv:
            return
        os.makedirs(WAV_DIR, exist_ok=True)
        for part in PARTS:
            print('rendering %s' % part, flush=True)
            write_wav(os.path.join(WAV_DIR, FILES[part]), RENDER[part](Stereo()))
    verify()


if __name__ == '__main__':
    main()
