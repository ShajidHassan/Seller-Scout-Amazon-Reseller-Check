#!/usr/bin/env python3
"""
generate-promo-tile.py — Seller Scout
--------------------------------------------------------------------------
Produces the Chrome Web Store small promo tile at exactly 440x280 PNG:
    store-assets/promo-tile-440x280.png

Gradient background matching the icon palette (indigo -> violet), the product
name, a short tagline, and the master icon composited in. Uses robust
system-font fallback logic so it runs on any machine.

Usage:
    pip install pillow
    python3 scripts/generate-promo-tile.py   # run generate-icons.py first
"""

import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ICONS_DIR = os.path.join(ROOT, "icons")
OUT_DIR = os.path.join(ROOT, "store-assets")
OUT = os.path.join(OUT_DIR, "promo-tile-440x280.png")

W, H = 440, 280
GRAD_TOP = (79, 70, 229)
GRAD_BOT = (124, 58, 237)

NAME = "Seller Scout"
SUB = "Amazon Reseller Check"
TAGLINE = "Rank · Buy Box · FBA profit"
FOOT = "On-device. No login. No servers."

FONT_CANDIDATES_BOLD = [
    "/System/Library/Fonts/SFNSDisplay-Bold.otf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/Library/Fonts/Arial Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
]
FONT_CANDIDATES_REG = [
    "/System/Library/Fonts/SFNS.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/Library/Fonts/Arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "C:/Windows/Fonts/arial.ttf",
]


def load_font(candidates, size):
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def diagonal_gradient(w, h, c1, c2):
    base = Image.new("RGB", (w, h), c1)
    px = base.load()
    maxd = (w - 1) + (h - 1)
    for y in range(h):
        for x in range(w):
            px[x, y] = lerp(c1, c2, (x + y) / maxd)
    return base


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    img = diagonal_gradient(W, H, GRAD_TOP, GRAD_BOT).convert("RGBA")
    draw = ImageDraw.Draw(img)

    # Soft vignette glow lower-right for depth.
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([W - 220, H - 200, W + 120, H + 160], fill=(255, 255, 255, 22))
    img = Image.alpha_composite(img, glow)
    draw = ImageDraw.Draw(img)

    # Icon (left).
    icon_box = 120
    icon_x, icon_y = 34, (H - icon_box) // 2
    master_path = os.path.join(ICONS_DIR, "icon-master.png")
    if os.path.exists(master_path):
        icon = Image.open(master_path).convert("RGBA").resize(
            (icon_box, icon_box), Image.LANCZOS
        )
        # subtle drop shadow
        shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow)
        sd.rounded_rectangle(
            [icon_x + 4, icon_y + 8, icon_x + icon_box + 4, icon_y + icon_box + 8],
            radius=26,
            fill=(20, 16, 60, 90),
        )
        img = Image.alpha_composite(img, shadow)
        img.paste(icon, (icon_x, icon_y), icon)
        draw = ImageDraw.Draw(img)
    else:
        draw.rounded_rectangle(
            [icon_x, icon_y, icon_x + icon_box, icon_y + icon_box],
            radius=26,
            fill=(255, 255, 255, 40),
        )

    # Text (right of icon).
    tx = icon_x + icon_box + 26
    f_name = load_font(FONT_CANDIDATES_BOLD, 34)
    f_sub = load_font(FONT_CANDIDATES_BOLD, 18)
    f_tag = load_font(FONT_CANDIDATES_REG, 15)
    f_foot = load_font(FONT_CANDIDATES_REG, 13)

    draw.text((tx, 78), NAME, font=f_name, fill=(255, 255, 255, 255))
    draw.text((tx, 120), SUB, font=f_sub, fill=(224, 231, 255, 255))
    draw.text((tx, 156), TAGLINE, font=f_tag, fill=(214, 220, 255, 235))
    draw.text((tx, 188), FOOT, font=f_foot, fill=(199, 206, 250, 215))

    img.convert("RGB").save(OUT, "PNG")
    print("Seller Scout — promo tile written:")
    print("  %s  (%dx%d)" % (os.path.relpath(OUT, ROOT), W, H))


if __name__ == "__main__":
    main()
