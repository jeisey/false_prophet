#!/usr/bin/env python3
"""Render NULL HYMN and BURY ME IN NEON: five sample-aligned stems each, plus MIDI.

    python audio-src/studio/render.py                       # both songs, all stems
    python audio-src/studio/render.py nullHymn rhythm bass  # some stems of one song
    python audio-src/studio/render.py --midi-only

The recordings, amp captures and voice model it plays are downloads, not part of this repo.
See README.md in this folder for what they are, their licences and where they go
(FP_STUDIO_SOURCES, default audio-src/studio/.sources).
"""
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402

import score  # noqa: E402
from dsp import SR, db, limit  # noqa: E402
from songs import bury_me_in_neon, null_hymn  # noqa: E402

REPO = HERE.parent.parent
SONGS = {s.ID: s for s in (null_hymn, bury_me_in_neon)}
STEMS = ("lead", "rhythm", "bass", "drums", "vocals")
SLUG = {"nullHymn": "nh", "buryMeInNeon": "bmn"}
FILE = {"lead": "lead_guitar", "rhythm": "rhythm_guitar", "bass": "bass", "drums": "drums", "vocals": "vocals"}
# Must match the gains in src/config/audioConfig.ts. Loudness targets are at those gains, so
# the balance is set here and the fader values stay in the range the game already uses.
GAIN = {"lead": 0.5, "rhythm": 0.6, "bass": 0.5, "drums": 0.8, "vocals": 0.6}
LOUDNESS = {"lead": -22.3, "rhythm": -21.3, "bass": -23.3, "drums": -21.3, "vocals": -20.8}
# Peak limit in the file (dBFS), low enough that all five together stay around -3 dBFS.
CEILING = {"lead": -9.0, "rhythm": -9.5, "bass": -10.5, "drums": -8.5, "vocals": -9.0}


class Sources:
    def __init__(self):
        self.root = Path(os.environ.get("FP_STUDIO_SOURCES", HERE / ".sources"))
        self.work = Path(os.environ.get("FP_STUDIO_WORK", self.root / "work"))
        self.bank = self.work / "gtr_bank.pkl"
        self.bass = self.root / "growly"
        self.kit = self.root / "crocell" / "CrocellKit"

    def _one(self, folder, prefix):
        hits = sorted(p for p in (self.root / folder).iterdir() if p.name.startswith(prefix))
        assert hits, f"no {prefix!r} in {self.root / folder}"
        return hits[0]

    def amp(self, prefix):
        return self._one("nam", prefix)

    def ir(self, prefix):
        return self._one("ir2", prefix)


def finish(x, stem):
    """Loudness to target, true-peak-ish ceiling, no DC."""
    import pyloudnorm

    x = x - x.mean(0)
    meter = pyloudnorm.Meter(SR)
    want = LOUDNESS[stem] - 20 * np.log10(GAIN[stem])
    for _ in range(4):  # limiting costs a little loudness, so settle in
        x = x * db(want - meter.integrated_loudness(x))
        p = int(2 * SR)
        x = limit(np.concatenate([x[-p:], x, x[:p]]), CEILING[stem])[p:-p]
    return x


def write(path, x):
    r = np.random.default_rng(1)
    dither = (r.random(x.shape) - r.random(x.shape)) / 32768
    pcm = np.clip(np.round((x + dither) * 32767), -32768, 32767).astype(np.int16)
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), pcm, SR, subtype="PCM_16")


def midi(song):
    from drums import GM

    out = REPO / "audio-src" / song.TITLE.lower().replace(" ", "-")
    out.mkdir(parents=True, exist_ok=True)
    tr = {}
    for name, bars, ch, prog in (("lead", song.LEAD, 0, 30), ("rhythm", song.RHYTHM, 1, 29), ("bass", song.BASS, 2, 34)):
        notes = []
        for q in score.part(bars, song.BARS):
            v = 105 if q.step % 4 == 0 else 92
            chord = {"p": (0, 7, 12), "M": (0, 7), "x": (0, 1)}.get(q.art, (0,))
            notes += [(q.step, q.len * (0.6 if q.art in "mM" else 1), q.midi + i, v) for i in chord]
        tr[name] = (ch, prog, notes)
    tr["drums"] = (9, 0, [(h.step, 0.5, GM[h.inst], 125 * h.vel) for h in score.drums(song.DRUMS, song.BARS)])
    vox = []
    for _, s, text in song.VOCALS:
        for w in text.split():
            f = w.split(":")
            if f[0] != "r":
                vox.append((s, int(f[2]), score.pitch(f[1]), 100))
            s += int(f[-1])
    tr["vocals"] = (3, 52, vox)
    slug = song.TITLE.lower().replace(" ", "-")
    score.write_midi(out / f"{slug}.mid", tr, song.BPM, song.BARS, song.TITLE)
    for k, v in tr.items():
        score.write_midi(out / f"{slug}_{k}.mid", {k: v}, song.BPM, song.BARS, f"{song.TITLE} {k}")
    print("  midi ->", out.relative_to(REPO))


def render(song, stem, src):
    step = SR * 60 / song.BPM / 4
    n = round(song.BARS * 16 * step)
    assert abs(song.BARS * 16 * step - n) < 1e-6
    if stem in ("lead", "rhythm", "bass"):
        import amps

        notes = score.part(getattr(song, stem.upper()), song.BARS)
        x = getattr(amps, stem)(song, notes, src, n, step)
    elif stem == "drums":
        import drums

        x = drums.render(song, score.drums(song.DRUMS, song.BARS), src, n, step)
    else:
        import voice

        x = voice.render(song, src, n, step)
    assert x.shape == (n, 2) and np.isfinite(x).all(), (x.shape, n)
    x = finish(x, stem)
    out = Path(os.environ.get("FP_STUDIO_OUT", REPO / "public" / "audio" / "music"))
    p = out / f"{SLUG[song.ID]}_{FILE[stem]}_loop.flac"
    write(p, x)
    print(f"  {p.name}: {n} frames, peak {20 * np.log10(np.abs(x).max()):.1f} dBFS, {p.stat().st_size / 1e6:.1f} MB", flush=True)


if __name__ == "__main__":
    args = sys.argv[1:]
    songs = [SONGS[a] for a in args if a in SONGS] or list(SONGS.values())
    stems = [a for a in args if a in STEMS] or STEMS
    source = Sources()
    for sng in songs:
        print(sng.TITLE)
        if "--no-midi" not in args:
            midi(sng)
        if "--midi-only" not in args:
            for st in stems:
                render(sng, st, source)
