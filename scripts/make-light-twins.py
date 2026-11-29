#!/usr/bin/env python3
"""Dev-time only: makes the light twin of a dark blueprint illustration in site/media. Never part of the build or CI.

    python3 scripts/make-light-twins.py condo/entrance courtyard/patio ...

Reads site/media/<home>/<name>-1600.webp and writes <name>-light-1600.webp, -960.webp, -480.webp and -960.jpg
beside it, at the same quality as scripts/import-media.mjs. The twin inverts lightness in Lab (the dark ground
becomes the pale ground, pale linework becomes navy ink), gives the ground the exact cast of the hand-made light
drawings, and turns the coral dimension marks into their firm red. Needs Pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

def srgb_to_lab(rgb):
    c = rgb / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
    xyz = lin @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def lab_to_srgb(lab):
    fy = (lab[..., 0] + 16) / 116
    fx = fy + lab[..., 1] / 500
    fz = fy - lab[..., 2] / 200
    inv = lambda f: np.where(f ** 3 > 0.008856, f ** 3, (f - 16 / 116) / 7.787)
    xyz = np.stack([inv(fx), inv(fy), inv(fz)], -1) * np.array([0.95047, 1.0, 1.08883])
    Mi = np.linalg.inv(np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]]))
    lin = np.clip(xyz @ Mi.T, 0, 1)
    c = np.where(lin <= 0.0031308, 12.92 * lin, 1.055 * lin ** (1 / 2.4) - 0.055)
    return np.clip(c * 255 + 0.5, 0, 255).astype(np.uint8)

def lighten(img):
    lab = srgb_to_lab(np.asarray(img.convert("RGB"), dtype=np.float64))
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    # Dimension and level marks are coral on the dark ground; they become the firm red of the light drawings.
    # A soft mask keeps the anti-aliased edge of a thin red line red too.
    w = (np.clip((a - 1.5) / 8, 0, 1) * np.clip((L - 15) / 10, 0, 1)) ** 0.6
    # Tone curve: the dark ground (L ~ 14) becomes the pale ground (~ 92); white linework (~ 97) becomes ink (~ 28).
    Lp = np.interp(L, [0, 12, 18, 24, 35, 55, 75, 100], [96, 95.5, 90, 76, 58, 40, 30, 24])
    # Ink takes the blueprint navy (a ~ -4, b ~ -17 at the darkest) and fades to a barely tinted ground.
    t = np.clip((95 - Lp) / 71, 0, 1) ** 0.8
    # The ground takes the exact cast of the hand-made light drawings (a -0.9, b -2.5), never the source's tint.
    base = np.stack([Lp, (-4 * t) + (-0.9) * (1 - t), (-17 * t) + (-2.5) * (1 - t)], -1)
    red = np.stack([np.full_like(L, 50.0), np.full_like(L, 58.0), np.full_like(L, 46.0)], -1)
    out = base * (1 - w[..., None]) + red * w[..., None]
    return Image.fromarray(lab_to_srgb(out))



MEDIA = Path(__file__).resolve().parent.parent / "site" / "media"

for ref in sys.argv[1:]:
    home, name = ref.split("/", 1)
    light = lighten(Image.open(MEDIA / home / f"{name}-1600.webp").convert("RGB"))
    for width in (1600, 960, 480):
        size = (width, round(light.height * width / light.width))
        image = light if width == light.width else light.resize(size, Image.LANCZOS)
        image.save(MEDIA / home / f"{name}-light-{width}.webp", "WEBP", quality=60, method=6)
        if width == 960:
            image.save(MEDIA / home / f"{name}-light-960.jpg", "JPEG", quality=45, optimize=True)
    print(f"{home}/{name}: light twin written")
