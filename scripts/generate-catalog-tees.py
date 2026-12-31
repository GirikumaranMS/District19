"""
Generates 108 unique streetwear tee product photos in public/images/catalog/
by tinting District19's repo-owned oversized tee mask/shading layers and
compositing 12 distinct open-source procedural streetwear graphic designs across
9 garment fabric colorways.
"""
import math
import os
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "images" / "catalog"
OUT_DIR.mkdir(parents=True, exist_ok=True)

GARMENT_COLORS = [
    ("Obsidian Black", (24, 24, 27), (245, 241, 232), (251, 191, 36)),
    ("Chalk White", (234, 230, 222), (20, 20, 22), (180, 118, 12)),
    ("Washed Olive", (64, 74, 58), (242, 238, 228), (251, 191, 36)),
    ("Concrete Grey", (98, 102, 108), (248, 246, 240), (251, 191, 36)),
    ("Charcoal Slate", (40, 43, 49), (242, 242, 245), (251, 191, 36)),
    ("Bone Sand", (218, 209, 191), (24, 22, 20), (166, 102, 8)),
    ("Rust Clay", (120, 56, 42), (248, 242, 232), (251, 191, 36)),
    ("Midnight Navy", (25, 34, 54), (242, 244, 248), (251, 191, 36)),
    ("Deep Espresso", (50, 38, 34), (245, 239, 228), (251, 191, 36)),
]


def load_fonts():
    candidates = [
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/seguisb.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    font_path = next((p for p in candidates if os.path.exists(p)), None)
    if font_path:
        return (
            ImageFont.truetype(font_path, 38),
            ImageFont.truetype(font_path, 22),
            ImageFont.truetype(font_path, 14),
            ImageFont.truetype(font_path, 66),
        )
    default = ImageFont.load_default()
    return (default, default, default, default)


def build_studio_bg(w: int, h: int) -> Image.Image:
    bg = Image.new("RGB", (w, h), (12, 12, 13))
    glow = Image.new("RGB", (w, h), (0, 0, 0))
    draw = ImageDraw.Draw(glow)
    cx, cy = w // 2, int(h * 0.44)
    for r in range(280, 10, -8):
        v = int(28 * (1 - r / 280) ** 1.8)
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(v + 4, v + 3, v))
    glow = glow.filter(ImageFilter.GaussianBlur(18))
    return ImageChops.add(bg, glow)


def draw_motif(
    motif_idx: int,
    size: int,
    ink_rgb: tuple[int, int, int],
    accent_rgb: tuple[int, int, int],
    fonts,
) -> Image.Image:
    f_lg, f_md, f_sm, f_xl = fonts
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    ink = (*ink_rgb, 232)
    ink_soft = (*ink_rgb, 140)
    acc = (*accent_rgb, 240)

    # Chest print bounding box on 540x540 resized tee cutout
    cx, cy = int(size * 0.50), int(size * 0.43)
    bw = int(size * 0.25)

    if motif_idx == 0:
        # Minimal Left-Chest Amber Crest + Coordinates
        lx, ly = int(size * 0.575), int(size * 0.345)
        d.ellipse([lx - 20, ly - 20, lx + 20, ly + 20], outline=acc, width=3)
        d.text((lx - 13, ly - 12), "19", fill=ink, font=f_md)
        d.text((lx - 24, ly + 25), "D19 LAB", fill=ink_soft, font=f_sm)
    elif motif_idx == 1:
        # Brutalist Monolith Grid
        d.rectangle([cx - 64, cy - 52, cx + 64, cy + 52], outline=ink, width=3)
        d.rectangle([cx - 64, cy - 52, cx + 64, cy - 20], fill=acc)
        d.text((cx - 52, cy - 45), "DISTRICT 19", fill=(15, 15, 15, 255), font=f_sm)
        d.text((cx - 52, cy - 8), "ARCHIVE", fill=ink, font=f_md)
        d.line([cx - 52, cy + 24, cx + 52, cy + 24], fill=ink_soft, width=2)
        d.text((cx - 52, cy + 30), "260 GSM LAB", fill=ink_soft, font=f_sm)
    elif motif_idx == 2:
        # Concentric Acoustic Wave Ring
        for r in (56, 44, 32, 20):
            d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=acc if r == 44 else ink, width=3)
        d.text((cx - 18, cy - 12), "19", fill=ink, font=f_md)
    elif motif_idx == 3:
        # Archival Heavyweight Numeral 19
        d.text((cx - 42, cy - 46), "19", fill=ink, font=f_xl)
        d.rectangle([cx - 44, cy + 24, cx + 44, cy + 28], fill=acc)
        d.text((cx - 44, cy + 34), "RAW COTTON", fill=ink_soft, font=f_sm)
    elif motif_idx == 4:
        # Isometric Geometric Cube Stack
        pts = [(cx, cy - 54), (cx + 48, cy - 26), (cx + 48, cy + 28), (cx, cy + 56), (cx - 48, cy + 28), (cx - 48, cy - 26)]
        d.polygon(pts, outline=ink, width=3)
        d.line([cx, cy - 54, cx, cy], fill=acc, width=3)
        d.line([cx, cy, cx + 48, cy - 26], fill=acc, width=3)
        d.line([cx, cy, cx - 48, cy - 26], fill=acc, width=3)
        d.line([cx, cy, cx, cy + 56], fill=ink, width=3)
    elif motif_idx == 5:
        # Diagonal Industrial Spec Stripe
        for k in range(-2, 3):
            x0 = cx + k * 24
            d.polygon([(x0 - 20, cy + 40), (x0, cy + 40), (x0 + 26, cy - 40), (x0 + 6, cy - 40)], fill=acc if k == 0 else ink_soft)
        d.rectangle([cx - 64, cy - 14, cx + 64, cy + 14], fill=(16, 16, 18, 225), outline=ink, width=2)
        d.text((cx - 50, cy - 8), "D19 // DROP", fill=ink, font=f_sm)
    elif motif_idx == 6:
        # Topographic Contour Matrix
        for i in range(5):
            r_x = 18 + i * 11
            r_y = 14 + i * 9
            d.ellipse([cx - r_x, cy - r_y, cx + r_x, cy + r_y], outline=acc if i == 2 else ink_soft, width=2)
        d.text((cx - 46, cy + 54), "STREET UTILITY", fill=ink, font=f_sm)
    elif motif_idx == 7:
        # Dual-Tone Radial Sunburst Horizon
        d.pieslice([cx - 54, cy - 44, cx + 54, cy + 64], start=180, end=360, fill=acc)
        for y in range(cy + 16, cy + 52, 9):
            d.line([cx - 58, y, cx + 58, y], fill=ink, width=3)
        d.text((cx - 52, cy - 64), "MADRAS // 19", fill=ink, font=f_sm)
    elif motif_idx == 8:
        # Minimalist Left-Chest Box Stamp
        lx, ly = int(size * 0.575), int(size * 0.355)
        d.rectangle([lx - 26, ly - 16, lx + 26, ly + 16], fill=acc)
        d.text((lx - 18, ly - 10), "D19", fill=(15, 15, 15, 255), font=f_md)
    elif motif_idx == 9:
        # Bold Framed Geometric Emblem VOL. 04
        d.rounded_rectangle([cx - 58, cy - 52, cx + 58, cy + 52], radius=12, outline=acc, width=4)
        d.line([cx - 58, cy, cx + 58, cy], fill=ink_soft, width=2)
        d.text((cx - 34, cy - 42), "D19", fill=ink, font=f_lg)
        d.text((cx - 36, cy + 12), "VOL. 04", fill=acc, font=f_md)
    elif motif_idx == 10:
        # Radar Target Crosshair
        d.ellipse([cx - 50, cy - 50, cx + 50, cy + 50], outline=ink, width=3)
        d.line([cx - 64, cy, cx + 64, cy], fill=acc, width=2)
        d.line([cx, cy - 64, cx, cy + 64], fill=acc, width=2)
        d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], fill=acc)
    else:
        # Vertical Editorial Column
        d.rectangle([cx - 22, cy - 64, cx + 22, cy + 64], outline=ink, width=2)
        for idx_ch, ch in enumerate("D19"):
            d.text((cx - 12, cy - 54 + idx_ch * 38), ch, fill=acc if idx_ch == 0 else ink, font=f_lg)

    return layer


def main():
    fonts = load_fonts()
    canvas_w, canvas_h = 560, 700
    tee_size = 540

    mask_rgb = Image.open(ROOT / "public" / "mockups" / "processed" / "tee-front-mask.webp").convert("L").resize((tee_size, tee_size), Image.Resampling.LANCZOS)
    shade = Image.open(ROOT / "public" / "mockups" / "processed" / "tee-front-shade.webp").convert("RGB").resize((tee_size, tee_size), Image.Resampling.LANCZOS)
    base_bg = build_studio_bg(canvas_w, canvas_h)

    # Slight normalization of shade brightness so dark/light tees look crisp
    shade_arr = shade.convert("L")

    count = 0
    for motif_idx in range(12):
        for color_idx, (color_name, fabric_rgb, ink_rgb, accent_rgb) in enumerate(GARMENT_COLORS):
            count += 1
            slug_num = f"{count:03d}"

            # Build dyed cotton tee from fabric_rgb + real garment fold shading
            fabric_layer = Image.new("RGB", (tee_size, tee_size), fabric_rgb)
            shaded_rgb = ImageChops.multiply(fabric_layer, Image.merge("RGB", (shade_arr, shade_arr, shade_arr)))
            # Boost brightness slightly for dark fabrics so shadows stay crisp on dark stage
            if sum(fabric_rgb) < 160:
                shaded_rgb = Image.blend(fabric_layer, shaded_rgb, 0.72)

            garment_rgba = shaded_rgb.convert("RGBA")
            garment_rgba.putalpha(mask_rgb)

            # Composite artwork strictly clipped inside the garment mask
            motif_rgba = draw_motif(motif_idx, tee_size, ink_rgb, accent_rgb, fonts)
            garment_with_print = Image.alpha_composite(garment_rgba, motif_rgba)
            garment_with_print.putalpha(mask_rgb)

            frame = base_bg.copy().convert("RGBA")
            offset_x = (canvas_w - tee_size) // 2
            offset_y = int((canvas_h - tee_size) * 0.45)
            frame.alpha_composite(garment_with_print, (offset_x, offset_y))

            out_path = OUT_DIR / f"d19-cat-{slug_num}.webp"
            frame.convert("RGB").save(out_path, "WEBP", quality=80, method=4)

    print(f"Generated {count} unique streetwear tee images in {OUT_DIR}")


if __name__ == "__main__":
    main()
