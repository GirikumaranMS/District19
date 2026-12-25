"""
Print artwork for the lookbook renders (white on transparent, 2048 px square).

    python tools/lookbook/make_art.py

Writes tools/lookbook/art/*.png. The renderer prints the light areas in a single ink
colour ("mono" mode), so the artwork only needs to be white. Fonts: Segoe UI Black /
Semibold from C:/Windows/Fonts (the site's own heading face on Windows).
"""

import os
import random

from PIL import Image, ImageDraw, ImageFont

SIZE = 2048
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "art")
FONT_DIR = os.environ.get("FONT_DIR", "C:/Windows/Fonts")
BLACK = os.path.join(FONT_DIR, "seguibl.ttf")
SEMIBOLD = os.path.join(FONT_DIR, "seguisb.ttf")
TAGLINE = "YOUR FIT. YOUR STORY. YOUR DISTRICT."


def font_for_width(path, text, width, tracking=0.0):
    """Largest font size whose rendered text (with letter-spacing) fits `width`."""
    lo, hi = 8, 2000
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if text_width(ImageFont.truetype(path, mid), text, tracking) <= width:
            lo = mid
        else:
            hi = mid - 1
    return ImageFont.truetype(path, lo)


def text_width(font, text, tracking=0.0):
    if not tracking:
        return font.getlength(text)
    return sum(font.getlength(c) for c in text) + tracking * font.size * (len(text) - 1)


def draw_text(draw, xy, text, font, tracking=0.0):
    """Draw text with its ink box's top-left at xy; returns the ink height."""
    x, y = xy
    top = font.getbbox(text)[1]
    bottom = font.getbbox(text)[3]
    for c in text if tracking else [text]:
        draw.text((x, y - top), c, font=font, fill=255)
        x += font.getlength(c) + (tracking * font.size if tracking else 0)
    return bottom - top


def grain(mask, seed):
    """Screen-print texture: slight speckle and tiny ink voids in the coverage mask."""
    rnd = random.Random(seed)
    noise = Image.effect_noise((SIZE // 4, SIZE // 4), 64).resize((SIZE, SIZE), Image.BILINEAR)
    px = noise.load()
    m = mask.load()
    for _ in range(2600):
        x, y = rnd.randrange(SIZE), rnd.randrange(SIZE)
        if m[x, y]:
            r = rnd.choice((1, 1, 1, 2))
            for dx in range(-r, r + 1):
                for dy in range(-r, r + 1):
                    if 0 <= x + dx < SIZE and 0 <= y + dy < SIZE:
                        px[x + dx, y + dy] = 0
    tex = noise.point(lambda v: 222 + v * 33 // 255 if v else 0)
    return Image.composite(tex, Image.new("L", mask.size, 0), mask)


def save(mask, name, seed):
    out = Image.new("RGBA", (SIZE, SIZE), (255, 255, 255, 0))
    out.putalpha(grain(mask, seed))
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    out.save(path, optimize=True)
    print("wrote", path)


def type_stack():
    """DISTRICT / giant 19 / tagline, centred."""
    mask = Image.new("L", (SIZE, SIZE), 0)
    d = ImageDraw.Draw(mask)
    margin = 180
    width = SIZE - 2 * margin
    y = 260
    f = font_for_width(BLACK, "DISTRICT", width, tracking=0.06)
    y += draw_text(d, (margin, y), "DISTRICT", f, tracking=0.06) + 60
    d.rectangle((margin, y, SIZE - margin, y + 14), fill=255)
    y += 14 + 50
    f = font_for_width(BLACK, "19", width * 0.86)
    w = text_width(f, "19")
    h = draw_text(d, ((SIZE - w) / 2, y), "19", f)
    y += h + 60
    d.rectangle((margin, y, SIZE - margin, y + 14), fill=255)
    y += 14 + 50
    f = font_for_width(SEMIBOLD, TAGLINE, width, tracking=0.12)
    draw_text(d, (margin, y), TAGLINE, f, tracking=0.12)
    save(mask, "type-stack.png", 19)


def identity_stack():
    """WEAR / YOUR / IDENTITY, each line full width, with a footer rule."""
    mask = Image.new("L", (SIZE, SIZE), 0)
    d = ImageDraw.Draw(mask)
    margin = 170
    width = SIZE - 2 * margin
    y = 200
    for word in ("WEAR", "YOUR", "IDENTITY"):
        f = font_for_width(BLACK, word, width, tracking=0.02)
        y += draw_text(d, (margin, y), word, f, tracking=0.02) + 48
    y += 20
    d.rectangle((margin, y, SIZE - margin, y + 12), fill=255)
    y += 12 + 44
    f = font_for_width(SEMIBOLD, "DISTRICT19 / CUSTOM STUDIO", width, tracking=0.16)
    draw_text(d, (margin, y), "DISTRICT19 / CUSTOM STUDIO", f, tracking=0.16)
    save(mask, "identity-stack.png", 7)


if __name__ == "__main__":
    type_stack()
    identity_stack()
