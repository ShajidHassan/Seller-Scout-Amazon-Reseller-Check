#!/usr/bin/env python3
"""
generate-icons.py — Seller Scout
--------------------------------------------------------------------------
Renders a single high-res 1024x1024 master icon, then downscales with Lanczos
resampling to 16, 32, 48 and 128 px PNGs in /icons. Also saves the 1024px
master as icons/icon-master.png for the promo-tile script.

The mark: a rounded-square on a diagonal indigo -> violet gradient (a
"scout / scan / commerce" palette, deliberately NOT emerald green), with a
magnifier-over-bar-chart glyph suggesting scanning a listing's numbers.

Usage:
    pip install pillow
    python3 scripts/generate-icons.py
"""

import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ICONS_DIR = os.path.join(ROOT, "icons")

MASTER = 1024
SIZES = [16, 32, 48, 128]

# Palette (scout / scan / commerce): indigo -> violet
GRAD_TOP = (79, 70, 229)     # #4f46e5 indigo
GRAD_BOT = (124, 58, 237)    # #7c3aed violet
GLYPH = (255, 255, 255)
BAR_TINT = (224, 231, 255)   # soft indigo-white for chart bars


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def rounded_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def diagonal_gradient(size, c1, c2):
    """Diagonal (top-left -> bottom-right) gradient."""
    base = Image.new("RGB", (size, size), c1)
    px = base.load()
    maxd = (size - 1) * 2.0
    for y in range(size):
        for x in range(size):
            t = (x + y) / maxd
            px[x, y] = lerp(c1, c2, t)
    return base


def draw_glyph(img):
    """Magnifier scanning a small bar chart -> 'scan the listing's numbers'."""
    d = ImageDraw.Draw(img, "RGBA")
    s = img.size[0]

    # --- bar chart (lower-left), three ascending bars ---
    bar_w = int(s * 0.085)
    gap = int(s * 0.045)
    base_y = int(s * 0.70)
    left = int(s * 0.235)
    heights = [0.14, 0.22, 0.31]
    for i, h in enumerate(heights):
        x0 = left + i * (bar_w + gap)
        y0 = base_y - int(s * h)
        d.rounded_rectangle(
            [x0, y0, x0 + bar_w, base_y],
            radius=int(bar_w * 0.30),
            fill=BAR_TINT,
        )

    # --- magnifier lens (upper-right) ---
    cx, cy = int(s * 0.605), int(s * 0.40)
    r = int(s * 0.205)
    ring = int(s * 0.058)
    # outer ring
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=GLYPH, width=ring)
    # subtle inner glass
    inner = r - ring
    d.ellipse(
        [cx - inner, cy - inner, cx + inner, cy + inner],
        fill=(255, 255, 255, 38),
    )

    # --- handle ---
    import math
    ang = math.radians(45)
    hx0 = cx + int(math.cos(ang) * (r - ring * 0.2))
    hy0 = cy + int(math.sin(ang) * (r - ring * 0.2))
    hx1 = cx + int(math.cos(ang) * (r + s * 0.165))
    hy1 = cy + int(math.sin(ang) * (r + s * 0.165))
    d.line([hx0, hy0, hx1, hy1], fill=GLYPH, width=int(ring * 1.15))
    d.ellipse(
        [hx1 - ring // 2, hy1 - ring // 2, hx1 + ring // 2, hy1 + ring // 2],
        fill=GLYPH,
    )


def build_master():
    grad = diagonal_gradient(MASTER, GRAD_TOP, GRAD_BOT)
    icon = Image.new("RGBA", (MASTER, MASTER), (0, 0, 0, 0))
    radius = int(MASTER * 0.225)  # iOS-style squircle radius
    mask = rounded_mask(MASTER, radius)
    icon.paste(grad, (0, 0), mask)
    draw_glyph(icon)
    return icon


def main():
    os.makedirs(ICONS_DIR, exist_ok=True)
    master = build_master()

    master_path = os.path.join(ICONS_DIR, "icon-master.png")
    master.save(master_path, "PNG")
    written = [(master_path, MASTER)]

    for size in SIZES:
        resized = master.resize((size, size), Image.LANCZOS)
        out = os.path.join(ICONS_DIR, "icon-%d.png" % size)
        resized.save(out, "PNG")
        written.append((out, size))

    print("Seller Scout — icons generated:")
    for path, size in written:
        rel = os.path.relpath(path, ROOT)
        print("  %-26s %dx%d" % (rel, size, size))


if __name__ == "__main__":
    main()
