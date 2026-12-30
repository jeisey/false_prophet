"""Feed-forward inference for Neural Amp Modeler WaveNet captures (.nam files).

The weight order follows neural-amp-modeler's own export: for each layer array the input
1x1, then per layer the dilated conv (weight, bias), the conditioning 1x1 and the residual
1x1 (weight, bias), then the head 1x1; one final scalar is the head scale.
"""
import json

import numpy as np
import torch
import torch.nn.functional as F


class NAM:
    def __init__(self, path, device=None):
        self.dev = device or ("cuda" if torch.cuda.is_available() else "cpu")
        with open(path) as fh:
            d = json.load(fh)
        assert d["architecture"] == "WaveNet", d["architecture"]
        w = torch.tensor(d["weights"], dtype=torch.float32)
        at = 0

        def take(*shape):
            nonlocal at
            n = int(np.prod(shape))
            t = w[at : at + n].reshape(*shape).to(self.dev)
            at += n
            return t

        self.arrays = []
        for c in d["config"]["layers"]:
            ch, k = c["channels"], c["kernel_size"]
            z = 2 * ch if c["gated"] else ch
            a = {"c": c, "in": take(ch, c["input_size"], 1), "layers": []}
            for dil in c["dilations"]:
                a["layers"].append((dil, take(z, ch, k), take(z), take(z, c["condition_size"], 1), take(ch, ch, 1), take(ch)))
            a["head"] = take(c["head_size"], ch, 1)
            a["head_bias"] = take(c["head_size"]) if c["head_bias"] else None
            self.arrays.append(a)
        self.scale = float(w[at])
        assert at + 1 == len(w), "unexpected weight count"
        self.field = 1 + sum((a["c"]["kernel_size"] - 1) * sum(a["c"]["dilations"]) for a in self.arrays)

    @torch.no_grad()
    def _block(self, x):
        y, head = x, None
        for a in self.arrays:
            c = a["c"]
            act = torch.tanh if c["activation"] == "Tanh" else F.relu
            y = F.conv1d(y, a["in"])
            acc = torch.zeros_like(y) if head is None else head
            for dil, w, b, mix, res, res_b in a["layers"]:
                z = F.conv1d(F.pad(y, ((c["kernel_size"] - 1) * dil, 0)), w, b, dilation=dil) + F.conv1d(x, mix)
                n = c["channels"]
                z = act(z[:, :n]) * torch.sigmoid(z[:, n:]) if c["gated"] else act(z)
                acc = acc + z
                y = y + F.conv1d(z, res, res_b)
            head = F.conv1d(acc, a["head"], a["head_bias"])
        return self.scale * head

    def __call__(self, x, block=240_000):
        x = torch.as_tensor(np.asarray(x, np.float32))
        n, out = len(x), np.empty(len(x), np.float32)
        xp = F.pad(x, (self.field, 0))
        for i in range(0, n, block):
            j = min(n, i + block)
            out[i:j] = self._block(xp[None, None, i : j + self.field].to(self.dev))[0, 0, self.field :].cpu().numpy()
        return out.astype(np.float64)
