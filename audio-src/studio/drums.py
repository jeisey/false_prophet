"""CrocellKit through a metal mix.

Every hit is a real 15-microphone recording. Close microphones only receive their own drum
(the isolation a gate tries for, without the chatter); overheads and room receive all of it.
Double kick alternates the kit's separate left- and right-foot recordings, and no take is
used twice in a row, so fast runs stay human.
"""
import xml.etree.ElementTree as ET

import numpy as np
import scipy.signal as ss
import soundfile as sf

from amps import around, pan, room
from dsp import SR, compress, eq, match_eq, saturate, third_octaves

KIT = {
    "S": "Snare", "rs": "SnareRimShot", "hc": "HihatClosed", "hs": "HihatSemiOpen", "ho": "HihatOpen", "hp": "HihatPedal",
    "cl": "CrashL", "cr": "CrashR", "nl": "ChinaL", "nr": "ChinaR", "rd": "RideR", "rb": "RideRBell",
    "t1": "Tom1", "t2": "Tom2", "f1": "FTom1", "f2": "FTom2", "sp": "SplashL",
}
# where a metal drum bus usually sits, as 1/3-octave levels
BUS_CURVE = {40: -14, 50: -8, 63: -5, 80: -6, 100: -9, 125: -11, 160: -11.5, 200: -11, 250: -13, 400: -16, 630: -17, 1000: -17, 1600: -16.5, 2500: -15,
             4000: -14, 6300: -14.5, 8000: -15, 10000: -16, 12500: -18}
GM = {"K": 36, "S": 38, "rs": 37, "hc": 42, "hs": 46, "ho": 46, "hp": 44, "cl": 49, "cr": 57, "nl": 52, "nr": 52, "rd": 51, "rb": 53,
      "t1": 50, "t2": 48, "f1": 45, "f2": 41, "sp": 55}
CLOSE = {"KDrumL": ("KDrumInside", "KDrumOutside"), "KDrumR": ("KDrumInside", "KDrumOutside"), "Snare": ("SnareTop", "SnareBottom"),
         "SnareRimShot": ("SnareTop", "SnareBottom"), "Tom1": ("Tom1",), "Tom2": ("Tom2",), "FTom1": ("FTom1",), "FTom2": ("FTom2",),
         "HihatClosed": ("Hihat",), "HihatSemiOpen": ("Hihat",), "HihatOpen": ("Hihat",), "HihatPedal": ("Hihat",), "RideR": ("Ride",), "RideRBell": ("Ride",)}
SHARED = ("AmbLeft", "AmbRight", "OHLeft", "OHRight", "OHCenter")
# hold and 60 dB decay (seconds) for close mikes that would otherwise boom through fast parts
DECAY = {"KDrumL": (0.045, 0.20), "KDrumR": (0.045, 0.20), "Snare": (0.12, 0.55), "Tom1": (0.14, 0.6), "Tom2": (0.14, 0.65), "FTom1": (0.16, 0.75), "FTom2": (0.16, 0.8)}
# cymbals are recorded far hotter than they should sit under guitars
TRIM = {"cl": 0.62, "cr": 0.62, "nl": 0.55, "nr": 0.50, "hs": 0.55, "hc": 0.8, "ho": 0.6, "rd": 0.75, "rb": 0.6, "sp": 0.7, "hp": 0.7, "rs": 1.1}


class Drum:
    def __init__(self, kit, name):
        root = ET.parse(kit / name / f"{name}.xml").getroot()
        rows = []
        for s in root.iter("sample"):
            files = s.findall("audiofile")
            path = kit / name / files[0].get("file")
            if path.exists():  # only part of the kit is downloaded
                rows.append((float(s.get("power", 0)), path, {a.get("channel"): int(a.get("filechannel", 1)) - 1 for a in files}))
        rows.sort(key=lambda r: r[0])
        assert rows, name
        self.rows, self.last = rows, []

    def choose(self, vel, rng):
        """The take nearest the wanted strength, skipping the most recent ones."""
        k = len(self.rows)
        want = np.clip((vel - 0.25) / 0.75, 0, 1) * (k - 1)
        order = sorted(range(k), key=lambda i: abs(i - want) + rng.uniform(0, 1.2))
        keep = max(0, min(3, k - 1))
        for i in order:
            if i not in self.last[-keep:]:
                break
        self.last.append(i)
        return i


def render(song, hits, src, n, step):
    rng = np.random.default_rng(97)
    kicks = sorted(h.step for h in hits if h.inst == "K")
    foot, prev, feet = 0, -99, {}
    for s in kicks:  # right foot leads; the left only joins when notes are close together
        foot = 1 - foot if s - prev <= 2 else 0
        feet[s], prev = ("KDrumR", "KDrumL")[foot], s
    hats = sorted(h.step for h in hits if h.inst in ("hc", "hs", "ho", "hp"))
    drums, jobs = {}, {}
    for h in hits:
        name = feet[h.step] if h.inst == "K" else KIT[h.inst]
        d = drums.setdefault(name, Drum(src.kit, name))
        run = h.inst == "K" and (h.step - 1 in feet or h.step + 1 in feet)
        vel = h.vel * (0.93 if run and h.step % 4 else 1.0) * (1 + rng.normal(0, 0.035))
        ms = rng.normal(0, 1.4 if h.inst in "KS" else 2.4) + (1.5 if h.vel < 0.5 else 0)
        ring = None
        if h.inst in ("hs", "ho"):
            after = [q for q in hats if q > h.step]
            ring = ((after[0] if after else hats[0] + song.BARS * 16) - h.step) * step
        gain = (0.45 + 0.55 * vel) * TRIM.get(h.inst, 1.0)
        i = d.choose(vel, rng)
        jobs.setdefault((name, i), []).append((int(round(h.step * step + ms * SR / 1000)), gain, ring))

    ch = {}
    for (name, i), events in sorted(jobs.items()):
        _, path, cmap = drums[name].rows[i]
        x, rate = sf.read(str(path), always_2d=True, dtype="float32")
        if rate != SR:
            g = np.gcd(rate, SR)
            x = ss.resample_poly(x, SR // g, rate // g, axis=0).astype(np.float32)
        ref = x[:, cmap[CLOSE.get(name, ("OHCenter",))[0]]]
        pk = np.abs(ref).max()
        x = x[max(0, int(np.argmax(np.abs(ref) > pk * 0.1)) - 48) :]
        for c in SHARED + CLOSE.get(name, ()):
            key = c if c in SHARED else ("Kick" + c[5:] if c.startswith("KDrum") else c)
            buf = ch.setdefault(key, np.zeros(n, np.float32))
            y0 = x[:, cmap[c]]
            if c not in SHARED and name in DECAY:
                hold, t60 = DECAY[name]
                t = np.arange(len(y0)) / SR
                y0 = (y0 * 10 ** (-3 * np.maximum(0, t - hold) / t60)).astype(np.float32)
            for at, gain, ring in events:
                y = y0
                if ring is not None and ring < len(y0):
                    y = y0[: int(ring)].copy()
                    f = min(len(y), int(0.02 * SR))
                    y[-f:] *= np.linspace(1, 0, f, dtype=np.float32)
                y = y[: n - 1]
                a = at % n
                k = min(len(y), n - a)
                buf[a : a + k] += y[:k] * gain
                if k < len(y):
                    buf[: len(y) - k] += y[k:] * gain
    return mix(ch, n)


def mix(ch, n):
    ch = {k: v.astype(np.float64) for k, v in ch.items()}
    mono = {}

    def bus(x, *bands):
        return around(lambda v: eq(v, *bands), x)

    def squash(x, over, ratio, a, r):
        on = np.abs(x) > np.abs(x).max() * 0.02
        t = 20 * np.log10(x[on].std() + 1e-9) + over
        return around(lambda v: compress(v, t, ratio, a, r), x)

    def norm(x):  # level by typical hit height, not by how often it is played
        m = np.abs(x)
        return x / np.percentile(m[m > m.max() * 0.25], 80)

    k = norm(ch["KickInside"]) + 0.5 * norm(ch["KickOutside"])
    k = bus(k, ("hp", 42, 0, 0.9), ("hp", 38), ("pk", 66, 3, 1.2), ("pk", 330, -9, 0.7), ("pk", 1300, -2, 1.0))
    # the beater is a layer of its own: only the first few milliseconds above 2 kHz
    click = bus(k, ("hp", 1800), ("pk", 4300, 6, 0.8), ("lp", 11000))
    k = squash(bus(k, ("lp", 1800)), 2, 4, 0.005, 0.06)
    mono["kick"] = around(lambda v: saturate(v, 3), 0.75 * norm(k) + 0.95 * norm(click))

    s = norm(ch["SnareTop"]) + 0.45 * norm(ch["SnareBottom"])
    s = bus(s, ("hp", 105), ("pk", 205, 3.5, 1.0), ("pk", 480, -4, 1.0), ("pk", 1900, 2, 0.9), ("pk", 5000, 5, 0.7), ("hs", 9000, 3))
    s = squash(s, 4, 4, 0.008, 0.10)
    mono["snare"] = around(lambda v: saturate(v, 4), norm(s))

    out = pan(mono["kick"], 0) * 0.74 + pan(mono["snare"], 0.03) * 1.0
    for c, p, f in (("Tom1", -0.45, 135), ("Tom2", -0.12, 112), ("FTom1", 0.3, 84), ("FTom2", 0.55, 68)):
        if c in ch and ch[c].any():
            t = bus(norm(ch[c]), ("hp", f * 0.7), ("pk", f, 3, 1.2), ("pk", 420, -8, 0.8), ("pk", 4200, 7, 0.8))
            out += pan(squash(t, 3, 3, 0.01, 0.15), p) * 0.8
    oh = np.stack([ch["OHLeft"] + 0.5 * ch["OHCenter"], ch["OHRight"] + 0.5 * ch["OHCenter"]], 1)
    oh = around(lambda v: eq(v, ("hp", 480), ("hp", 400), ("pk", 1100, -3, 0.8), ("pk", 3400, -3, 1.0), ("hs", 9000, 3.0)), oh)
    oh = around(lambda v: compress(v, 20 * np.log10(oh.std()) + 5, 3, 0.003, 0.2), oh)
    out += oh / np.percentile(np.abs(oh), 99.5) * 0.36
    for c, p, g in (("Hihat", 0.35, 0.07), ("Ride", -0.4, 0.10)):
        if c in ch and ch[c].any():
            out += pan(bus(norm(ch[c]), ("hp", 900), ("hs", 9000, 2)), p) * g
    amb = np.stack([ch["AmbLeft"], ch["AmbRight"]], 1)
    amb = around(lambda v: eq(v, ("hp", 170), ("hp", 150), ("pk", 420, -3, 0.8), ("lp", 9000)), amb)
    amb = around(lambda v: compress(v, 20 * np.log10(amb.std()) - 2, 5, 0.003, 0.14), amb)
    out += amb / np.percentile(np.abs(amb), 99.5) * 0.30
    out += room(mono["snare"], 1.0, 41, -13, 400, 7000, 0.018)
    # glue, then a smashed copy underneath for density without losing the attack
    out = around(lambda v: compress(v, 20 * np.log10(v.std()) + 6, 2.2, 0.02, 0.12), out)
    crushed = around(lambda v: compress(eq(v, ("hp", 90)), 20 * np.log10(v.std()) - 6, 8, 0.002, 0.09), out)
    out = out + 0.3 * crushed / crushed.std() * out.std()
    out = around(lambda v: saturate(v, 2.0), out / np.percentile(np.abs(out), 99.9))
    out, d = match_eq(out, BUS_CURVE, lo=45, hi=12000, amount=0.6, limit_db=5)
    print("  drums: correction", np.round(d[3:28:3], 1))
    print("  drums balance", {int(f): int(v) for f, v in zip((31, 63, 125, 250, 500, 1000, 2000, 4000, 8000), third_octaves(out)[1::3])})
    return out
