"""Shared signal helpers. Everything here is float, 48 kHz, (n,) mono or (n, 2) stereo."""
import numpy as np
import scipy.signal as ss
import soundfile as sf

SR = 48_000


def db(x):
    return 10 ** (x / 20)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def load(path, sr=SR):
    x, rate = sf.read(str(path), always_2d=True)
    if rate != sr:
        g = np.gcd(rate, sr)
        x = ss.resample_poly(x, sr // g, rate // g, axis=0)
    return x


def biquad(kind, f, gain=0.0, q=0.707, sr=SR):
    """RBJ cookbook biquad as one second-order section."""
    A = 10 ** (gain / 40)
    w = 2 * np.pi * min(f, sr * 0.49) / sr
    a, c = np.sin(w) / 2 / q, np.cos(w)
    r = 2 * np.sqrt(A) * a
    if kind == "pk":
        b, d = [1 + a * A, -2 * c, 1 - a * A], [1 + a / A, -2 * c, 1 - a / A]
    elif kind == "ls":
        b = [A * ((A + 1) - (A - 1) * c + r), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - r)]
        d = [(A + 1) + (A - 1) * c + r, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - r]
    elif kind == "hs":
        b = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)]
        d = [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]
    elif kind == "hp":
        b, d = [(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + a, -2 * c, 1 - a]
    elif kind == "lp":
        b, d = [(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + a, -2 * c, 1 - a]
    else:
        raise ValueError(kind)
    return np.array([[*(np.array(b) / d[0]), 1.0, d[1] / d[0], d[2] / d[0]]])


def eq(x, *bands):
    return ss.sosfilt(np.vstack([biquad(*b) for b in bands]), x, axis=0)


def convolve(x, ir):
    if x.ndim == 2:
        cols = [ir[:, i] if ir.ndim == 2 else ir for i in range(2)]
        return np.stack([ss.oaconvolve(x[:, i], cols[i])[: len(x)] for i in range(2)], 1)
    return ss.oaconvolve(x, ir)[: len(x)]


def envelope(x, attack, release, sr=SR, hop=16):
    """Peak follower at sr/hop, linearly interpolated back up."""
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x)
    n = len(m) // hop
    p = m[: n * hop].reshape(n, hop).max(1)
    ka, kr = np.exp(-hop / (attack * sr)), np.exp(-hop / (release * sr))
    out = np.empty(n)
    e = 0.0
    for i, v in enumerate(p.tolist()):
        k = ka if v > e else kr
        e = v + k * (e - v)
        out[i] = e
    return np.interp(np.arange(len(m)), np.arange(n) * hop + hop / 2, out)


def compress(x, threshold, ratio, attack=0.01, release=0.12, knee=6.0, makeup=0.0, key=None, mix=1.0):
    e = 20 * np.log10(envelope(x if key is None else key, attack, release) + 1e-9)
    over = e - threshold
    red = np.where(over <= -knee / 2, 0, np.where(over >= knee / 2, over, (over + knee / 2) ** 2 / (2 * knee)))
    g = db(red * (1 / ratio - 1) + makeup)
    if x.ndim == 2:
        g = g[:, None]
    return x * g * mix + x * (1 - mix)


def limit(x, ceiling_db, lookahead=0.0015, release=0.06):
    """Look-ahead peak limiter on the 4x oversampled peak, stereo linked."""
    c = db(ceiling_db)
    up = ss.resample_poly(x, 4, 1, axis=0)
    m = np.abs(up).max(1) if x.ndim == 2 else np.abs(up)
    m = m[: len(x) * 4].reshape(len(x), 4).max(1)
    need = np.minimum(1.0, c / np.maximum(m, 1e-9))
    w = int(lookahead * SR)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d

    g = minimum_filter1d(need, 2 * w + 1)
    k = np.exp(-1 / (release * SR))
    # release smoothing: gain may only rise slowly
    hop = 8
    gd = g[: len(g) // hop * hop].reshape(-1, hop).min(1)
    out, e, kk = np.empty(len(gd)), 1.0, k**hop
    for i, v in enumerate(gd.tolist()):
        e = v if v < e else v + kk * (e - v)
        out[i] = e
    g = np.minimum(g, np.interp(np.arange(len(x)), np.arange(len(gd)) * hop + hop / 2, out))
    g = uniform_filter1d(g, w)
    return x * (g[:, None] if x.ndim == 2 else g)


def saturate(x, drive_db, mix=1.0, bias=0.0):
    d = db(drive_db)
    up = ss.resample_poly(x, 4, 1, axis=0) * d
    y = ss.resample_poly((np.tanh(up + bias) - np.tanh(bias)) / d, 1, 4, axis=0)[: len(x)]
    return x * (1 - mix) + y * mix


THIRDS = np.array([25 * 2 ** (i / 3) for i in range(29)])  # 25 Hz .. 16 kHz


def third_octaves(x, active_only=True):
    """Long-term 1/3-octave levels (dB, relative to total), ignoring silence."""
    m = x.mean(1) if x.ndim == 2 else x
    f, _, z = ss.stft(m, SR, nperseg=4096, noverlap=2048)
    p = np.abs(z) ** 2
    if active_only:
        t = p.sum(0)
        p = p[:, t > t.max() * 1e-4]
    p = p.mean(1)
    tot = p.sum() + 1e-20
    out = []
    for c in THIRDS:
        lo, hi = c / 2 ** (1 / 6), c * 2 ** (1 / 6)
        i = (f >= lo) & (f < hi)
        v = p[i].sum() if i.any() else np.interp(c, f, p) * (hi - lo) / (f[1] - f[0])
        out.append(10 * np.log10(v / tot + 1e-12))
    return np.array(out)


def match_eq(x, target, lo=60, hi=12000, amount=0.8, limit_db=7.0, n=4095, reference=None):
    """Gentle minimum-phase correction toward a {Hz: dB} curve. Broad strokes only: it is
    smoothed over about an octave so it shapes the balance without carving resonances."""
    fr = np.array(sorted(target))
    want = np.interp(np.log(THIRDS), np.log(fr), [target[f] for f in fr])
    have = third_octaves(x if reference is None else reference)
    use = (THIRDS >= lo) & (THIRDS <= hi)
    d = want - have
    d -= np.average(d[use], weights=10 ** (want[use] / 20))
    d = np.convolve(np.pad(d, 1, mode="edge"), [0.25, 0.5, 0.25], "valid")
    d = np.clip(d * amount, -limit_db, limit_db)
    d[THIRDS < lo] = d[use][0]
    d[THIRDS > hi] = d[use][-1]
    grid = np.linspace(0, SR / 2, 4097)
    mag = db(np.interp(np.log(np.maximum(grid, 10)), np.log(THIRDS), d))
    # minimum phase by cepstrum
    full = np.concatenate([mag, mag[-2:0:-1]])
    cep = np.fft.ifft(np.log(full)).real
    cep[1 : len(cep) // 2] *= 2
    cep[len(cep) // 2 + 1 :] = 0
    ir = np.fft.ifft(np.exp(np.fft.fft(cep))).real[:n]
    ir[-512:] *= np.linspace(1, 0, 512)
    p = min(n, len(x))  # x is a loop: the filter has already heard its end when it starts
    return convolve(np.concatenate([x[-p:], x]), ir)[p:], d


def reverb_ir(seconds, seed, lo=200, hi=7000, predelay=0.0, early=()):
    """Decorrelated stereo decaying-noise room/plate."""
    r = np.random.default_rng(seed)
    n = int(seconds * 1.4 * SR)
    t = np.arange(n) / SR
    y = np.zeros((n, 2))
    for f0, scale in ((lo, 1.15), (900, 1.0), (3000, 0.72), (hi, 0.42)):
        band = ss.butter(1, [max(40, f0 / 2) / (SR / 2), min(f0 * 2, SR * 0.45) / (SR / 2)], "bandpass", output="sos")
        y += ss.sosfilt(band, r.standard_normal((n, 2)), axis=0) * 10 ** (-3 * t / (seconds * scale))[:, None]
    fade = int(0.004 * SR)
    y[:fade] *= np.linspace(0, 1, fade)[:, None]
    y /= np.sqrt((y**2).sum(0))
    y = np.pad(y, ((int(predelay * SR), 0), (0, 0)))
    for at, g, pan in early:
        y[int(at * SR)] += np.array([g * (1 - pan), g * (1 + pan)]) * 0.5
    return y


def wrap(x, n):
    """Fold everything past the loop end back onto the start, so tails cross the seam."""
    out = x[:n].copy()
    for k in range(n, len(x), n):
        seg = x[k : k + n]
        out[: len(seg)] += seg
    return out
