#!/usr/bin/env python3
"""Turn the downloaded recordings into what render.py plays from. See README.md for the downloads.

    python audio-src/studio/prepare.py drums     fetch the needed CrocellKit hits (2 GB of a larger zip)
    python audio-src/studio/prepare.py screams   unpack the needed EMVD singers from emvd.tar.xz
    python audio-src/studio/prepare.py guitars   cut Guitar-TECHS into a pitch-checked note bank
    python audio-src/studio/prepare.py singers   time-align the VocalSet song takes to their words
"""
import csv
import io
import json
import os
import pickle
import sys
import tarfile
import time
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import numpy as np  # noqa: E402
import scipy.signal as ss  # noqa: E402
import soundfile as sf  # noqa: E402

from dsp import SR  # noqa: E402
from render import Sources  # noqa: E402

CROCELL = "https://drumgizmo.org/kits/CrocellKit/CrocellKit1_1.zip"
# instrument: (hits to keep, softest one as a share of the recorded range)
CROCELL_HITS = {
    "KDrumL": (9, 0.55), "KDrumR": (9, 0.55), "Snare": (20, 0.12), "SnareRimShot": (8, 0.2),
    "Tom1": (7, 0.4), "Tom2": (7, 0.4), "FTom1": (7, 0.4), "FTom2": (7, 0.4),
    "HihatClosed": (12, 0.25), "HihatSemiOpen": (8, 0.4), "HihatOpen": (8, 0.4), "HihatPedal": (3, 0.3),
    "CrashL": (5, 0.55), "CrashR": (5, 0.55), "CrashRXtra": (2, 0.6), "ChinaL": (4, 0.5), "ChinaR": (4, 0.5),
    "RideR": (10, 0.3), "RideRBell": (5, 0.4), "SplashL": (2, 0.6), "CrashLStopped": (2, 0.6), "CrashRStopped": (2, 0.6),
}  # fmt: skip
EMVD_SINGERS = {"4", "6", "8", "12", "18", "20", "25"}
OPEN_STRINGS = [40, 45, 50, 55, 59, 64]
ROW = "ROW ROW ROW YOUR BOAT GENTLY DOWN THE STREAM MERRILY MERRILY MERRILY MERRILY LIFE IS BUT A DREAM".split()


class RemoteFile(io.RawIOBase):
    """A file on a web server, read through range requests, so a few hits need not cost the whole zip."""

    BLOCK = 1 << 20

    def __init__(self, url):
        self.at, self.cache = 0, {}
        with self._get(url, 0, 0) as r:
            self.url, self.size = r.geturl(), int(r.headers["Content-Range"].split("/")[1])

    @staticmethod
    def _get(url, a, b):
        return urllib.request.urlopen(urllib.request.Request(url, headers={"Range": f"bytes={a}-{b}"}), timeout=90)

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.at

    def seek(self, offset, whence=0):
        self.at = offset + (0, self.at, self.size)[whence]
        return self.at

    def _block(self, i):
        if i not in self.cache:
            a = i * self.BLOCK
            for attempt in range(6):
                try:
                    with self._get(self.url, a, min(self.size, a + self.BLOCK) - 1) as r:
                        self.cache[i] = r.read()
                    break
                except OSError:
                    if attempt == 5:
                        raise
                    time.sleep(2 + 3 * attempt)
            if len(self.cache) > 64:
                self.cache.pop(next(iter(self.cache)))
        return self.cache[i]

    def readinto(self, b):
        if self.at >= self.size:
            return 0
        i, o = divmod(self.at, self.BLOCK)
        d = self._block(i)[o : o + len(b)]
        b[: len(d)] = d
        self.at += len(d)
        return len(d)


def inside(folder, name):
    p = (folder / name).resolve()
    if not p.is_relative_to(folder.resolve()):
        raise ValueError(f"archive entry outside its folder: {name}")
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def drums(src):
    z = zipfile.ZipFile(io.BufferedReader(RemoteFile(CROCELL), 1 << 16))
    folder = src.root / "crocell"

    def fetch(name):
        p = inside(folder, name)
        if not (p.exists() and p.stat().st_size == z.getinfo(name).file_size):
            with z.open(name) as a, open(p, "wb") as b:
                while d := a.read(1 << 20):
                    b.write(d)
        return p

    fetch("CrocellKit/README.md")
    for inst, (count, softest) in CROCELL_HITS.items():
        doc = ET.parse(fetch(f"CrocellKit/{inst}/{inst}.xml")).getroot()
        hits = sorted((float(s.get("power", 0)), s.find("audiofile").get("file")) for s in doc.iter("sample"))
        first = int(softest * (len(hits) - 1))
        keep = np.linspace(first, len(hits) - 1, min(count, len(hits) - first)).round().astype(int)
        for i in sorted(set(keep)):
            fetch(f"CrocellKit/{inst}/{hits[i][1]}")
        print(f"{inst}: {len(set(keep))} of {len(hits)} hits", flush=True)


def screams(src):
    with open(src.root / "emvd_metadata_files.csv", encoding="utf8") as fh:
        singer = {r["file_name"]: r["singer_id"] for r in csv.DictReader(fh)}
    out, n = src.root / "emvd", 0
    out.mkdir(exist_ok=True)
    with tarfile.open(src.root / "emvd.tar.xz", "r|xz") as t:
        for m in t:
            name = os.path.basename(m.name)
            if m.isfile() and singer.get(name) in EMVD_SINGERS:
                (out / name).write_bytes(t.extractfile(m).read())
                n += 1
    print(f"{n} recordings from {len(EMVD_SINGERS)} singers")


# ---------------------------------------------------------------- guitars


def read_mono(path, low_cut):
    x, rate = sf.read(str(path), always_2d=True)
    x = x.mean(1)
    if rate != SR:
        x = ss.resample_poly(x, SR // 300, rate // 300)
    return ss.sosfiltfilt(ss.butter(2, low_cut, "hp", fs=SR, output="sos"), x)


def levels(x, hop=240):
    return 20 * np.log10(np.array([np.sqrt(np.mean(x[i : i + hop] ** 2)) for i in range(0, len(x) - hop, hop)]) + 1e-9)


def f0(x, lo, hi):
    """Autocorrelation pitch and how periodic the sound is (0..1)."""
    x = x - x.mean()
    n = len(x)
    r = np.fft.irfft(np.abs(np.fft.rfft(x * np.hanning(n), 2 * n)) ** 2)
    a, b = int(SR / hi), min(int(SR / lo), n - 2)
    k = a + np.argmax(r[a:b])
    curve = r[k - 1] - 2 * r[k] + r[k + 1]
    return SR / (k + (0.5 * (r[k - 1] - r[k + 1]) / curve if curve else 0)), r[k] / r[0]


def midi_of(f):
    return 69 + 12 * np.log2(f / 440)


def onset(x, frame, hop=240):
    """The pick's first sample near an analysis frame, less a millisecond."""
    s = max(0, frame * hop - int(0.012 * SR))
    near = np.abs(x[s : s + 2400])
    return max(0, s + int(np.argmax(near > near.max() * 0.08)) - 48)


def slots(x, art):
    """One note per 4 s of recording: (measured pitch, audio)."""
    hop, db = 240, levels(x)
    for i in range(int(round(len(x) / SR / 4))):
        a, b = max(0, int((4 * i - 0.25) * SR / hop)), min(len(db) - 3, int((4 * i + 2.6) * SR / hop))
        seg = db[a:b]
        if len(seg) < 20 or seg.max() < -62:
            continue
        rise = (j for j in range(3, len(seg) - 1) if seg[j] > seg.max() - 12 and seg[j] - seg[j - 3] > 7)
        on = onset(x, a + next(rise, int(seg.argmax())))
        note = x[on : min(len(x), int((4 * (i + 1) - 0.22) * SR))].copy()
        if len(note) >= 9600:
            yield midi_of(f0(note[960:8160] if art == "mute" else note[2400:14400], 70, 1400)[0]), note


def align(measured, expected):
    """Match the recorded order to the fretboard order; either side may skip. Yields index pairs."""

    def cost(m, q):  # the pitch tracker may be an octave or a twelfth off
        return min(abs(m - q), abs(m - q - 12) + 0.6, abs(m - q + 12) + 0.6, abs(m - q - 19) + 1, 4)

    n, k = len(measured), len(expected)
    D, T = np.zeros((n + 1, k + 1)), np.zeros((n + 1, k + 1), int)
    D[0], D[:, 0] = np.arange(k + 1), np.arange(n + 1)
    for a in range(1, n + 1):
        for b in range(1, k + 1):
            ways = (D[a - 1, b - 1] + cost(measured[a - 1], expected[b - 1]), D[a - 1, b] + 1, D[a, b - 1] + 1)
            T[a, b] = int(np.argmin(ways))
            D[a, b] = min(ways)
    pairs, a, b = [], n, k
    while a > 0 and b > 0:
        if T[a, b] == 0:
            pairs.append((a - 1, b - 1))
        a, b = a - (T[a, b] != 2), b - (T[a, b] != 1)
    return pairs[::-1]


def level_match(note):
    return note * (0.09 / np.sqrt(np.mean(note[:5760] ** 2)))


def fretted(path, art):
    rows = list(slots(read_mono(path, 35), art))
    first = 1 if art == "vib" else 0
    layout = [(s, q) for s, o in enumerate(OPEN_STRINGS) for q in range(o + first, o + 23)]
    bank = []
    for i, k in align([m for m, _ in rows], [q for _, q in layout]):
        (string, q), note = layout[k], rows[i][1]
        part = note[720:8000] if art == "mute" else note[2400:16800]
        f, conf = f0(part, 440 * 2 ** ((q - 69 - 0.8) / 12), 440 * 2 ** ((q - 69 + 0.8) / 12))
        cents = 100 * (midi_of(f) - q)
        if abs(cents) < 65 and conf > 0.35:
            note = level_match(note.astype(np.float32))
            bank.append(dict(string=string, midi=q, cents=float(cents), conf=float(conf), x=note, pk=float(np.abs(note).max())))
    return bank, len(rows)


def squeals(path):
    x = read_mono(path, 60)
    e, n = levels(x), 1 << 14
    starts = []
    for j in range(4, len(e) - 20):
        if e[j] > -45 and e[j] - e[j - 4] > 12 and (not starts or j - starts[-1] > 200):
            starts.append(j)
    bank, freq = [], np.arange((1 << 15) + 1) * SR / (1 << 16)
    for j, after in zip(starts, starts[1:] + [None]):
        on = onset(x, j)
        note = x[on : min(len(x), after * 240 - 960 if after else len(x), on + int(3.6 * SR))]
        if len(note) < SR * 0.6:
            continue
        part = note[4800 : 4800 + n]
        X = np.abs(np.fft.rfft(np.pad(part, (0, n - len(part))) * np.hanning(n), 1 << 16))
        k = int(np.argmax(np.where(freq < 300, 0, X)))
        clear = 20 * np.log10(X[k] / X[(freq > 70) & (freq < 300)].max())
        if clear > 3:
            m = midi_of(freq[k])
            bank.append(dict(string=0, midi=round(m), cents=float(100 * (m - round(m))), conf=float(clear), x=level_match(note).astype(np.float32)))
    return bank, len(starts)


def guitars(src):
    bank = {}
    for player in ("P1", "P2"):
        di = "audio/directinput/directinput_"
        for art, path in (
            ("norm", f"{player}_singlenotes/{di}allsinglenotes.wav"),
            ("mute", f"{player}_techniques/{di}PalmMute.wav"),
            ("vib", f"{player}_techniques/{di}Vibrato.wav"),
            ("pinch", f"{player}_techniques/{di}PinchHarmonics.wav"),
        ):
            p = src.root / "gtechs" / path
            bank[player, art], heard = squeals(p) if art == "pinch" else fretted(p, art)
            print(f"{player} {art}: kept {len(bank[player, art])} of {heard} notes, median {np.median([z['cents'] for z in bank[player, art]]):+.0f} cents", flush=True)
    src.work.mkdir(parents=True, exist_ok=True)
    with open(src.bank, "wb") as fh:
        pickle.dump(bank, fh)


# ---------------------------------------------------------------- singers


def singers(src):
    import torch
    import torchaudio

    bundle = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H
    model, ids = bundle.get_model().eval(), {c: i for i, c in enumerate(bundle.get_labels())}
    target = torch.tensor([[ids[c] for c in "|".join(ROW)]])
    out = {}
    for f in sorted((src.root / "vocalset").glob("FULL/*/excerpts/*/*.wav")):
        x, rate = sf.read(str(f), always_2d=True)
        y = ss.resample_poly(x.mean(1), 16000 // 100, rate // 100).astype(np.float32)
        with torch.no_grad():
            e = torch.log_softmax(model(torch.tensor(y / np.abs(y).max())[None])[0], -1)
        path, score = torchaudio.functional.forced_align(e, target, blank=0)
        spans = torchaudio.functional.merge_tokens(path[0], score[0].exp())
        sec, words, i = len(y) / 16000 / e.shape[1], [], 0
        for w in ROW:
            g = spans[i : i + len(w)]
            words.append((w, round(g[0].start * sec, 2), round(g[-1].end * sec, 2), round(float(np.mean([q.score for q in g])), 2)))
            i += len(w) + 1
        out[f.stem] = words
        print(f"{f.stem}: confidence {np.mean([w[3] for w in words]):.2f}", flush=True)
    src.work.mkdir(parents=True, exist_ok=True)
    (src.work / "row_align.json").write_text(json.dumps(out))


if __name__ == "__main__":
    steps = {"drums": drums, "screams": screams, "guitars": guitars, "singers": singers}
    if len(sys.argv) < 2 or any(a not in steps for a in sys.argv[1:]):
        sys.exit(__doc__)
    for a in sys.argv[1:]:
        steps[a](Sources())
