"""From DI tracks to finished guitar and bass stems."""
import numpy as np
import scipy.signal as ss

from dsp import SR, compress, convolve, db, eq, load, match_eq, reverb_ir, saturate
from guitar import Bassist, Guitarist, Track, gate_curve
from nam import NAM

# Long-term 1/3-octave balance a produced metal guitar bus sits at (dB, relative).
RHYTHM_CURVE = {50: -30, 63: -20, 80: -9, 100: -4, 125: -1.5, 160: -1, 200: -1.5, 250: -2.5, 315: -3.5, 400: -4.5, 500: -5, 630: -5, 800: -5,
                1000: -5, 1250: -5, 1600: -5, 2000: -4.5, 2500: -4.5, 3150: -5.5, 4000: -8, 5000: -11, 6300: -16, 8000: -22, 10000: -32, 12500: -44}
LEAD_CURVE = {80: -40, 125: -24, 200: -12, 315: -6, 400: -3.5, 500: -2, 630: -1, 800: -1, 1000: -1.5, 1250: -2, 1600: -3, 2000: -3.5, 2500: -4.5, 3150: -6,
              4000: -9, 5000: -13, 6300: -18, 8000: -24, 10000: -34, 12500: -46}
BASS_CURVE = {31: -12, 40: -4, 50: -1.5, 63: 0, 80: 0, 100: -1, 125: -3, 160: -6, 200: -8, 250: -10, 315: -12, 400: -13, 500: -14, 630: -14, 800: -13,
              1000: -13, 1250: -14, 1600: -15, 2000: -16, 2500: -18, 3150: -21, 4000: -25, 5000: -30, 6300: -36, 8000: -44}


def around(fn, x, pre=4.0):
    """Run a stateful effect on a loop: warm it up with the end of the loop so the last
    sample flows into the first exactly as it would on the second time round."""
    p = int(pre * SR)
    return fn(np.concatenate([x[-p:], x]))[p:]


def eq_loop(x, *bands):
    return around(lambda v: eq(v, *bands), x, 0.5)


def capture_ir(path, n=8192):
    x = load(path).mean(1)
    k = max(0, int(np.argmax(np.abs(x))) - 16)
    x = np.pad(x[k : k + n], (0, max(0, n - len(x[k : k + n]))))
    f = 1024
    x[-f:] *= np.linspace(1, 0, f) ** 2
    return x / np.sqrt((x**2).sum())


def tighten(x, low_cut=115, mid=5.0, drive=1.0):
    """What a Tube Screamer does in front of a high-gain amp: cut lows, push mids."""
    return eq(x, ("hp", low_cut, 0, 0.6), ("pk", 780, mid, 0.55), ("lp", 7500)) * drive


def through(track, amp, ir, pre, gate=True):
    def chain(x):
        return amp(pre(x))

    y = around(chain, track.x)
    if gate:
        y = y * gate_curve(track)
    return around(lambda v: convolve(v, ir), y, 0.5)


def delay(x, seconds, feedback, tone=3500, pingpong=True, taps=7):
    """Tempo delay on a loop, so repeats of the last note wrap onto bar one."""
    out = np.zeros((len(x), 2))
    y = x if x.ndim == 1 else x.mean(1)
    for k in range(1, taps + 1):
        y = eq_loop(y, ("lp", tone), ("hp", 250))
        r = np.roll(y, int(round(k * seconds * SR))) * feedback ** (k - 1)
        side = k % 2 if pingpong else 0.5
        out += r[:, None] * np.array([side, 1 - side])
    return out


def room(x, seconds, seed, wet_db, lo=250, hi=6000, predelay=0.012):
    ir = reverb_ir(seconds, seed, lo, hi, predelay)
    s = x if x.ndim == 2 else np.stack([x, x], 1)
    return around(lambda v: convolve(v, ir), s, min(6, seconds * 1.5 + 0.5)) * db(wet_db)


def pan(x, p):
    a = (p + 1) * np.pi / 4
    return x[:, None] * np.array([np.cos(a), np.sin(a)]) * np.sqrt(2)


def rhythm(song, notes, src, n, step):
    ir_a, ir_b = capture_ir(src.ir("Res Dauntless X")), capture_ir(src.ir("5 Engl Fireball SM48"))
    left, right = NAM(src.amp("Helga B 5150 BlockLetter - Boosted")), NAM(src.amp("Tim R JCM2000 L2 G8 805'd"))
    out = np.zeros((n, 2))
    for who, seed, amp, ir, pos, gain in (("P1", 11, left, ir_a, -0.92, 1.5), ("P2", 23, right, ir_b, 0.92, 1.7)):
        t = Track(n)
        Guitarist(src.bank, who, seed).play(t, notes, step, low=True)
        y = through(t, amp, ir, lambda x, g=gain: tighten(x, drive=g))
        y = eq_loop(y, ("hp", 72), ("lp", 10500))
        y, d = match_eq(y, RHYTHM_CURVE, lo=70, hi=9000, amount=0.85)
        print(f"  rhythm {who}: correction {np.round(d[5:26:2], 1)}")
        # palm mutes bloom at 100-220 Hz; hold that band down only when it jumps out
        lowband = around(lambda v: ss.sosfilt(ss.butter(2, [85, 230], "bandpass", fs=SR, output="sos"), v), y)
        y = y - lowband + around(lambda v: compress(v, 20 * np.log10(lowband.std()) - 1, 3.0, 0.004, 0.09), lowband)
        out += pan(y / y.std(), pos)
    out = around(lambda v: compress(v, 20 * np.log10(v.std()) + 2, 2.0, 0.015, 0.12), out)
    return out + room(out, 0.35, 5, -21, 300, 5000, 0.006)


def lead(song, notes, src, n, step):
    from score import Note

    clean_bars = set(getattr(song, "CLEAN_BARS", []))
    harmony = set(song.HARMONY_BARS)

    def third_below(m):
        deg = (m - song.ROOT) % 12
        o = m - deg
        i = min(range(7), key=lambda k: abs(song.SCALE[k] - deg))
        j = i - 2
        return o + song.SCALE[j % 7] + 12 * (j // 7) + (deg - song.SCALE[i])

    hot = [q for q in notes if q.step // 16 not in clean_bars]
    clean = [q for q in notes if q.step // 16 in clean_bars]
    harm = [q._replace(midi=third_below(q.midi)) for q in hot if q.step // 16 in harmony and q.art not in "hx"]
    amp_a, amp_b = NAM(src.amp("Tim R 5152 Lead + TS9")), NAM(src.amp("Helga B 5150 BlockLetter - NoBoost"))
    ir_a, ir_b = capture_ir(src.ir("5 Engl Fireball SM48")), capture_ir(src.ir("2 Engl Fireball B906"))

    def voice(who, seed, part, amp, ir, drive):
        t = Track(n)
        Guitarist(src.bank, who, seed, 1.6).play(t, part, step, low=False)
        y = through(t, amp, ir, lambda x: tighten(x, 160, 4.0, drive))
        return eq_loop(y, ("hp", 170), ("lp", 9500))

    a = voice("P1", 31, hot, amp_a, ir_a, 1.6)
    a, d = match_eq(a, LEAD_CURVE, lo=250, hi=9000, amount=0.7)
    print("  lead: correction", np.round(d[8:26:2], 1))
    level = a[np.abs(a) > 1e-4].std()
    a /= level
    dry = pan(a, 0.0) if not harm else pan(a, -0.22)
    if harm:
        b = voice("P2", 47, harm, amp_b, ir_b, 1.8)
        b, _ = match_eq(b, LEAD_CURVE, lo=250, hi=9000, amount=0.7)
        dry = dry + pan(b / b[np.abs(b) > 1e-4].std() * 0.72, 0.34)
    if clean:
        t = Track(n)
        Guitarist(src.bank, "P2", 59, 1.6).play(t, clean, step, low=False)
        amp = NAM(src.amp("Tim R JCM2000 Clean"))
        c = around(lambda v: convolve(amp(eq(v, ("hp", 140), ("pk", 2600, 5, 0.8)) * 3.0), ir_b), t.x)
        c = around(lambda v: compress(v, 20 * np.log10(c.std()) - 4, 4.0, 0.006, 0.18), c)
        c = around(lambda v: saturate(v, 0.0), c / c[np.abs(c) > 1e-5].std() * 0.35) / 0.35
        c = eq_loop(c, ("hp", 180), ("pk", 420, -2, 0.8), ("pk", 2800, 4, 0.7), ("lp", 9000))
        beat = 60 / song.BPM
        cycles = round(n / SR * 6.4)  # whole number of tremolo cycles per loop
        trem = 1 - 0.42 * (0.5 + 0.5 * np.sin(2 * np.pi * cycles * np.arange(n) / n))
        c = pan(c * trem, 0.0) * 0.95
        spring = room(c, 2.2, 77, -11, 500, 4500, 0.028)
        dry = dry + c + spring + 0.28 * delay(c, beat * 0.75, 0.35)
    beat = 60 / song.BPM
    wet = 0.30 * delay(dry, beat * 0.75, 0.42) + room(dry, 1.6, 9, -15, 350, 6500, 0.03)
    # sit the echoes under the playing
    key = np.abs(dry).max(1)
    wet = around(lambda v: compress(v[:, :2], -8, 2.5, 0.01, 0.25, key=v[:, 2]), np.column_stack([wet, key]))
    out = dry + wet
    return around(lambda v: compress(v, 20 * np.log10(v.std()) + 1, 2.2, 0.012, 0.16), out)


def bass(song, notes, src, n, step):
    t = Track(n)
    Bassist(src.bass, 71).play(t, notes, step)
    di = t.x
    lows = around(lambda v: ss.sosfilt(ss.butter(4, 180, "lp", fs=SR, output="sos"), eq(v, ("hp", 30))), di)
    lows = around(lambda v: compress(v, 20 * np.log10(lows.std()) - 6, 6.0, 0.012, 0.10), lows)
    amp = NAM(src.amp("Jason Z Tech21 dUg DP3X"))
    dirt_amp = NAM(src.amp("Helga B 5150 BlockLetter - NoBoost"))
    ir = capture_ir(src.ir("3 Engl Fireball B906"))
    mid = around(lambda v: amp(eq(v, ("hp", 90)) * 2.2), di)
    dirt = around(lambda v: convolve(dirt_amp(eq(v, ("hp", 260), ("pk", 900, 4, 0.7)) * 1.2), ir), di) * gate_curve(t)
    hp = ss.butter(4, 180, "hp", fs=SR, output="sos")
    mid = around(lambda v: ss.sosfilt(hp, v), mid)
    dirt = around(lambda v: ss.sosfilt(ss.butter(2, [320, 5200], "bandpass", fs=SR, output="sos"), v), dirt)
    y = lows / lows.std() + 0.42 * mid / mid.std() + 0.30 * dirt / dirt.std()
    y, d = match_eq(y, BASS_CURVE, lo=38, hi=5000, amount=0.7, limit_db=6)
    print("  bass: correction", np.round(d[2:24:2], 1))
    y = around(lambda v: compress(v, 20 * np.log10(v.std()) - 2, 4.0, 0.003, 0.12), y)
    y = around(lambda v: saturate(v, 3.0), y / np.percentile(np.abs(y), 99))  # round off the pick spikes
    # mono lows, a little width on the grind
    side = around(lambda v: ss.sosfilt(ss.butter(2, 700, "hp", fs=SR, output="sos"), v), y)
    side = np.roll(side, int(0.011 * SR)) * 0.18
    return np.stack([y + side, y - side], 1)
