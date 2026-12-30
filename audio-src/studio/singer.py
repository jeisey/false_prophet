"""Lyrics and notes -> a sung take, with SoulX-Singer (Apache-2.0).

The model clones the timbre of a short prompt. The prompts are VocalSet singers on "Row, Row,
Row Your Boat" (public domain), with formants and pitch moved first: the band's voice should
not be recognisable as any of the people who recorded the dataset.

Pitch is drawn by hand at 50 frames a second (scoops into phrases, glides, delayed vibrato),
because that is where a flat score turns into a performance. Several takes are sung for each
line; the one a speech recogniser reads best, and that sings closest to the written notes, wins.

Screams use the same model with real screams as the prompt (EMVD, sustained vowels only) and
the pitch input silenced, which leaves it nothing to voice: it answers with distortion.
"""
import csv
import hashlib
import json
import os
import sys
import time

import numpy as np
import scipy.signal as ss
import soundfile as sf

from dsp import SR, hz
from score import pitch

FPS = 50
UNVOICED = {"S", "SH", "F", "TH", "HH", "K", "P", "T", "CH"}
VOWEL = set("AEIOU")
ROW = "ROW ROW ROW YOUR BOAT GENTLY DOWN THE STREAM MERRILY MERRILY MERRILY MERRILY LIFE IS BUT A DREAM".split()
ROW_PH = dict(ROW="R-OW1", YOUR="Y-AO1-R", BOAT="B-OW1-T", GENTLY="JH-EH1-N-T-L-IY0", DOWN="D-AW1-N", THE="DH-AH0", STREAM="S-T-R-IY1-M",
              MERRILY="M-EH1-R-AH0-L-IY0", LIFE="L-AY1-F", IS="IH1-Z", BUT="B-AH1-T", A="AH0", DREAM="D-R-IY1-M")


def is_vowel(p):
    return p[0] in VOWEL


def lead_in(word):
    """Seconds of consonant before the vowel: singers put the vowel on the beat."""
    t = 0.0
    for p in word.split("-"):
        if is_vowel(p):
            break
        t += 0.085 if p in ("S", "SH", "F", "HH", "TH") else 0.05
    return min(t, 0.16)


def parse(text, start, step):
    """-> [word, midi, t0, t1, kind] with kind 1 rest, 2 new word, 3 the same word held."""
    out, t = [], start
    for tok in text.split():
        f = tok.split(":")
        d = int(f[-1]) * step / SR
        if f[0] == "r":
            out.append(["r", 0, t, t + d, 1])
        elif f[0] == "~":
            out.append([out[-1][0], pitch(f[1]), t, t + d, 3])
        else:
            out.append([f[0], pitch(f[1]), t, t + d, 2])
        t += d
    return out


def performance(notes, rng, pad=0.5, vib=0.38):
    """Shift words so vowels hit the beat and draw the pitch. Returns SoulX metadata and the
    offset (seconds) of the take relative to the first note."""
    ev = [list(n) for n in notes]
    for i, n in enumerate(ev):
        if n[4] == 2:
            lead = lead_in(n[0])
            if i and ev[i - 1][4] != 1:
                lead = min(lead, 0.4 * (ev[i - 1][3] - ev[i - 1][2]))
                ev[i - 1][3] -= lead
            n[2] -= lead
    t0 = ev[0][2] - pad
    t1 = ev[-1][3] + pad
    n = int(round((t1 - t0) * FPS))
    f0 = np.zeros(n)
    tt = t0 + np.arange(n) / FPS
    drift = np.interp(tt, np.linspace(t0, t1, 12), rng.normal(0, 0.07, 12))
    prev = None
    for i, (w, m, a, b, kind) in enumerate(ev):
        if kind == 1:
            prev = None
            continue
        on = (tt >= a) & (tt < b)
        x = tt[on] - a
        y = np.full(len(x), float(m))
        beat = a + (lead_in(w) if kind == 2 else 0) - a
        if prev is None:  # scoop up into the phrase
            y -= 1.6 * np.exp(-np.maximum(0, x - beat * 0.6) / 0.045)
        else:
            y += (prev - m) * 0.5 * (1 - np.tanh((x - beat * 0.7) / 0.028))
            if m > prev:
                y += 0.25 * np.exp(-(((x - beat - 0.09) / 0.05) ** 2))
        long = b - a
        if long > 0.5:
            s = max(0.28, long * 0.3)
            y += vib * np.clip((x - s) / 0.4, 0, 1) * np.sin(2 * np.pi * rng.uniform(5.4, 5.9) * (x - s))
        if i == len(ev) - 1:
            y -= 1.3 * np.clip((x - (long - 0.14)) / 0.14, 0, 1) ** 2
        f0[on] = hz(y + drift[on])
        ph = w.split("-")
        if kind == 2 and ph[0] in UNVOICED:
            k = sum(1 for p in ph[: next(j for j, p in enumerate(ph) if is_vowel(p))] if p in UNVOICED)
            f0[(tt >= a) & (tt < a + 0.055 * k)] = 0
        last = i == len(ev) - 1 or ev[i + 1][4] != 3
        if last and ph[-1] in UNVOICED:
            f0[(tt >= b - 0.07) & (tt < b)] = 0
        prev = m
    seq = [("<SP>", 0, pad, 1)] + [("<SP>" if w == "r" else "en_" + w, m, b - a, k) for w, m, a, b, k in ev] + [("<SP>", 0, pad, 1)]
    meta = {
        "phoneme": " ".join(s[0] for s in seq),
        "note_pitch": " ".join(str(s[1]) for s in seq),
        "duration": " ".join(f"{s[2]:.4f}" for s in seq),
        "note_type": " ".join(str(s[3]) for s in seq),
        "f0": " ".join(f"{v:.1f}" for v in f0),
    }
    return meta, t0, f0


class Singer:
    def __init__(self, src, prompts):
        """prompts: [(vocalset take, formant ratio, pitch ratio)]"""
        import torch

        self.torch, self.src = torch, src
        repo = src.root / "SoulX-Singer"
        sys.path.insert(0, str(repo))
        from soulxsinger.models.soulxsinger import SoulXSinger
        from soulxsinger.utils.data_processor import DataProcessor
        from soulxsinger.utils.file_utils import load_config

        cfg = load_config(str(repo / "soulxsinger/config/soulxsinger.yaml"))
        ck = torch.load(str(src.root / "soulx/model.pt"), map_location="cpu", weights_only=True, mmap=True)
        self.model = SoulXSinger(cfg)
        self.model.load_state_dict(ck["state_dict"], strict=True)
        del ck
        self.model.half()
        self.model.mel.float()
        self.model.eval().cuda()
        self.dp = DataProcessor(hop_size=480, sample_rate=24000, phoneset_path=str(repo / "soulxsinger/utils/phoneme/phone_set.json"), device="cuda")
        from transformers import WhisperForConditionalGeneration, WhisperProcessor

        name = "openai/whisper-small.en"
        self.ear = WhisperProcessor.from_pretrained(name)
        self.asr = WhisperForConditionalGeneration.from_pretrained(name, torch_dtype=torch.float16).cuda().eval()
        self.cache = src.work / "takes"
        self.cache.mkdir(parents=True, exist_ok=True)
        self.prompts = {p: self.prompt(*p) if len(p) == 3 else self.harsh_prompt(*p) for p in prompts}

    def harsh_prompt(self, singer, technique, register, speed):
        """Three sustained vowels from one EMVD singer, varispeeded so it is not quite them."""
        with open(self.src.root / "emvd_metadata_files.csv", encoding="utf8") as fh:
            rows = list(csv.DictReader(fh))
        seq, xs = [], []
        for v, ph in (("a", "AA1"), ("i", "IY1"), ("u", "UW1")):
            hit = [r for r in rows if (r["singer_id"], r["name"], r["range"], r["vowel"]) == (singer, technique, register, v)]
            if not hit:
                continue
            x, rate = sf.read(str(self.src.root / "emvd" / hit[0]["file_name"]), always_2d=True)
            x = x.mean(1)
            e = np.convolve(np.abs(x), np.ones(rate // 20) / (rate // 20), "same")
            on = np.where(e > e.max() * 0.25)[0]
            x = x[on[0] : on[0] + int(1.6 * rate)]
            x = ss.resample_poly(x, int(24000 / speed / 100), rate // 100)
            xs += [x / np.abs(x).max() * 0.7, np.zeros(2400)]
            seq += [("en_" + ph, len(x) / 24000, 60, 2), ("<SP>", 0.1, 0, 1)]
        y = np.concatenate(xs)
        out = self.src.work / f"prompt_{singer}_{technique}_{register}.wav"
        sf.write(str(out), y, 24000)
        meta = {k: " ".join(f"{q[i]:.4f}" if k == "duration" else str(q[i]) for q in seq)
                for i, k in enumerate(("phoneme", "duration", "note_pitch", "note_type"))}
        meta["f0"] = " ".join(["0.0"] * (len(y) // 480 + 4))
        return meta, str(out)

    def prompt(self, take, formant, shift, words=9):
        import parselmouth
        from parselmouth.praat import call

        align = json.loads((self.src.work / "row_align.json").read_text())[take]
        n = take.split("_")
        path = self.src.root / "vocalset/FULL" / f"female{n[0][1:]}" / "excerpts" / n[2] / f"{take}.wav"
        x, rate = sf.read(str(path), always_2d=True)
        x = x.mean(1)
        a = max(0, align[0][1] - 0.35)
        b = min(len(x) / rate, align[words][1] - 0.05)
        x = x[int(a * rate) : int(b * rate)]
        snd = parselmouth.Sound(x, rate)
        med = call(snd.to_pitch_ac(pitch_floor=120, pitch_ceiling=900), "Get quantile", 0, 0, 0.5, "Hertz")
        snd = call(snd, "Change gender", 120, 900, formant, med * shift, 1.0, 1.0)
        y = snd.values[0]
        y = ss.resample_poly(y, 24000, int(snd.sampling_frequency)) if int(snd.sampling_frequency) != 24000 else y
        y = y / np.abs(y).max() * 0.7
        out = self.src.work / f"prompt_{take}.wav"
        sf.write(str(out), y, 24000)
        f0 = parselmouth.Sound(y, 24000.0).to_pitch_ac(time_step=0.02, pitch_floor=120, pitch_ceiling=1000).selected_array["frequency"]
        f0 = np.pad(f0, (1, 4))
        seq, t = [], 0.0
        for i in range(words):
            w, s, e, _ = align[i]
            s, nxt = s - a, align[i + 1][1] - a
            if s - t > 0.02:
                seq.append(["<SP>", s - t, 0, 1])
            voiced = f0[int((e - a) * FPS) : int(nxt * FPS)]
            end = nxt if (voiced > 0).mean() > 0.6 or nxt - (e - a) < 0.12 else e - a + 0.02
            if i == words - 1:
                end = min(len(y) / 24000, nxt - 0.05)
            v = f0[int(s * FPS) : int(end * FPS)]
            m = int(round(69 + 12 * np.log2(np.median(v[v > 0]) / 440))) if (v > 0).any() else 62
            seq.append(["en_" + ROW_PH[w], end - s, m, 2])
            t = end
        meta = {"phoneme": " ".join(q[0] for q in seq), "duration": " ".join(f"{q[1]:.4f}" for q in seq),
                "note_pitch": " ".join(str(q[2]) for q in seq), "note_type": " ".join(str(q[3]) for q in seq), "f0": " ".join(f"{v:.1f}" for v in f0)}
        return meta, str(out)

    def take(self, prompt, meta, seed, steps=32, cfg=3.0):
        torch = self.torch
        key = hashlib.sha1(json.dumps([prompt, meta, seed, steps, cfg]).encode()).hexdigest()[:20]
        saved = self.cache / f"{key}.npy"
        if saved.exists():
            return np.load(saved).astype(np.float64)
        torch.manual_seed(seed)
        pm, wav = self.prompts[prompt]
        with torch.no_grad():
            data = {"prompt": self.dp.process(dict(pm), wav), "target": self.dp.process(dict(meta), None)}
            y = self.model.infer(data, n_steps=steps, cfg=cfg, control="melody", use_fp16=True)
        y = y.squeeze().float().cpu().numpy()
        np.save(saved, y)
        time.sleep(float(os.environ.get("FP_STUDIO_REST", 0)))  # let a small GPU cool down between takes
        return y.astype(np.float64)

    def heard(self, y, rate=24000):
        torch = self.torch
        z = ss.resample_poly(y, 16000, rate).astype(np.float32)
        z = np.pad(z / (np.abs(z).max() + 1e-9) * 0.8, 4000)
        f = self.ear(z, sampling_rate=16000, return_tensors="pt").input_features.cuda().half()
        with torch.no_grad():
            text = self.ear.batch_decode(self.asr.generate(f, max_new_tokens=40), skip_special_tokens=True)[0]
        return " ".join("".join(c for c in text.lower() if c.isalpha() or c in " '").split())

    @staticmethod
    def misheard(a, b):
        d = np.arange(len(b) + 1)
        for i, p in enumerate(a, 1):
            prev, d[0] = d[0], i
            for j, q in enumerate(b, 1):
                prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (p != q))
        return d[-1] / max(1, len(a))

    @staticmethod
    def off_pitch(y, f0):
        import parselmouth

        g = parselmouth.Sound(y, 24000.0).to_pitch_ac(time_step=0.02, pitch_floor=130, pitch_ceiling=1300).selected_array["frequency"]
        k = min(len(g), len(f0) - 1)
        a, b = g[:k], f0[1 : k + 1]
        v = (a > 0) & (b > 0)
        return float(np.median(np.abs(12 * np.log2(a[v] / b[v])))) if v.sum() > 10 else 9.0, float(v.sum() / max(1, (b > 0).sum()))
