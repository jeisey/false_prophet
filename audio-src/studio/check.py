#!/usr/bin/env python3
"""Measure the finished stems. Nothing here replaces listening; it catches what ears miss.

    python audio-src/studio/check.py [folder]

Per stem: loudness and peak at the game's gain, the join from the last sample to the first,
timing against the score, tuning against the score, and the longest silence (any stem can be
the only one playing). Then the full band at game gains.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import numpy as np  # noqa: E402
import pyloudnorm  # noqa: E402
import scipy.signal as ss  # noqa: E402
import soundfile as sf  # noqa: E402

import score  # noqa: E402
from dsp import SR, hz  # noqa: E402
from render import FILE, GAIN, REPO, SLUG, SONGS, STEMS  # noqa: E402


def dbfs(v):
    return 20 * np.log10(max(1e-9, float(v)))


def seam(x):
    """A broken join clicks, and a click reaches above 15 kHz. Level of that band within 1 ms of
    the loop point, in dB over the loudest 0.1% of the file. A pick or stick on beat one reads
    about 0; a broken join reads +20 or more."""
    y = np.roll(x, SR, axis=0)  # the join is now at 1 s, away from the filter's own start
    hi = np.abs(ss.sosfilt(ss.butter(8, 15000, "hp", fs=SR, output="sos"), y, axis=0)).max(1)[4800:]
    at = SR - 4800
    return dbfs(hi[at - 48 : at + 48].max()) - dbfs(np.percentile(hi, 99.9))


def lag_ms(x, steps, step):
    """Median offset (ms) of attacks from the written note starts, and how far the middle half
    spreads. Low notes swell after the pick, so only listen above 1.5 kHz."""
    h = np.abs(ss.sosfiltfilt(ss.butter(4, 1500, "hp", fs=SR, output="sos"), x.mean(1)))
    e = np.log(np.convolve(h, np.ones(96) / 96, "same") + 1e-5)
    out = []
    for a in sorted({int(s * step) for s in steps}):
        if a >= 1440 and a + 1920 < len(e):
            w = e[a - 1440 : a + 1920]
            out.append((np.argmax(w[192:] - w[:-192]) + 96 - 1440) * 1000 / SR)
    lo, mid, hi = np.percentile(out, [25, 50, 75])
    return mid, hi - lo


def in_tune(x, notes, step):
    """Share of notes whose written pitch class beats both neighbours a semitone away, and
    the median error in cents, from the harmonics that are really in the sound."""
    m, wins, cents = x.mean(1), [], []
    for q in notes:
        if q.len < 2 or q.art in "hxbds":
            continue
        a, b = int((q.step + 0.25) * step), int((q.step + q.len * 0.9) * step)
        g = m[a:b] * np.hanning(b - a)
        X = np.abs(np.fft.rfft(g, 1 << 18))
        k = (1 << 18) / SR
        grid = np.arange(-150, 151, 5)
        fit = np.array([sum(np.log(1e-6 + X[int(round(h * hz(q.midi + c / 100) * k))]) for h in (1, 2, 3, 4)) for c in grid])
        inside = np.abs(grid) <= 60
        wins.append(grid[np.argmax(fit)] in grid[inside])
        cents.append(grid[inside][np.argmax(fit[inside])])
    return np.mean(wins), np.median(cents)


def silences(x):
    h = SR // 50
    e = np.sqrt((x[: len(x) // h * h].reshape(-1, h, 2) ** 2).mean((1, 2)))
    q = np.concatenate([e, e]) < 10 ** (-45 / 20)
    run = best = 0
    for v in q:
        run = run + 1 if v else 0
        best = max(best, run)
    return best / 50, float((e >= 10 ** (-45 / 20)).mean())


if __name__ == "__main__":
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / "public/audio/music"
    meter = pyloudnorm.Meter(SR)
    for sid, song in SONGS.items():
        step, mix = SR * 15 / song.BPM, 0
        print(song.TITLE)
        for stem in STEMS:
            p = folder / f"{SLUG[sid]}_{FILE[stem]}_loop.flac"
            if not p.exists():
                print(f"  {stem}: missing")
                continue
            x, rate = sf.read(str(p), always_2d=True)
            assert rate == SR and x.shape == (round(song.BARS * 16 * step), 2), (rate, x.shape)
            g = x * GAIN[stem]
            mix = mix + g
            gap, active = silences(x)
            line = f"  {stem:7} {meter.integrated_loudness(g):6.1f} LUFS  peak {dbfs(np.abs(g).max()):6.1f}  seam {seam(x):+.0f} dB  longest gap {gap:.2f}s  active {active:.0%}"
            if stem != "vocals":
                part = score.drums(song.DRUMS, song.BARS) if stem == "drums" else score.part(getattr(song, stem.upper()), song.BARS)
                steps = [h.step for h in part if stem != "drums" or h.inst in "KS"]
                line += "  timing %+.0f ms (spread %.0f)" % lag_ms(x, steps, step)
                if stem != "drums":
                    line += "  in tune %.0f%%, %+d cents" % (100 * in_tune(x, part, step)[0], in_tune(x, part, step)[1])
            print(line)
        if np.ndim(mix):
            print(f"  FULL BAND {meter.integrated_loudness(mix):.1f} LUFS, peak {dbfs(np.abs(mix).max()):.1f} dBFS, mono {meter.integrated_loudness(np.repeat(mix.mean(1)[:, None], 2, 1)):.1f} LUFS")
