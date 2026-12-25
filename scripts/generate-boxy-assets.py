#!/usr/bin/env python3
"""
Generate blank oversized boxy tee studio renders from /public/mockups/processed/.
No artwork is baked into the garment images; artwork & District19 logos are
rendered cleanly as separate transparent PNG/SVG layers in React.
"""

from __future__ import annotations

from pathlib import Path
import base64
import io
import json
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PROC_DIR = ROOT / "public" / "mockups" / "processed"
BOXY_360_DIR = ROOT / "public" / "images" / "tee-boxy"
LOOKBOOK_DIR = ROOT / "public" / "images" / "lookbook"
ASSETS_360_DIR = ROOT / "public" / "assets" / "360"


def tint_boxy_tee(view: str, hex_color: str, target_size: int = 1200, fill_height_frac: float = 0.84) -> Image.Image:
    cutout_im = Image.open(PROC_DIR / f"tee-{view}-cutout.webp").convert("RGBA")
    shade_im = Image.open(PROC_DIR / f"tee-{view}-shade.webp").convert("L")

    cut_np = np.array(cutout_im, dtype=np.float32)
    alpha = cut_np[..., 3] / 255.0
    shade = np.array(shade_im, dtype=np.float32) / 255.0

    r_hex = int(hex_color[1:3], 16) / 255.0
    g_hex = int(hex_color[3:5], 16) / 255.0
    b_hex = int(hex_color[5:7], 16) / 255.0
    base = np.zeros((cut_np.shape[0], cut_np.shape[1], 3), dtype=np.float32)
    base[..., 0] = r_hex
    base[..., 1] = g_hex
    base[..., 2] = b_hex

    luma = 0.299 * r_hex + 0.587 * g_hex + 0.114 * b_hex
    is_very_dark = luma < 0.18
    is_very_light = luma > 0.80

    shade3 = shade[..., None]

    # Multiply with luminance-normalized fabric shade map
    out = base * shade3
    if is_very_light:
        # Subtle extra fold depth on Bone / light cotton
        out = out * (1.0 - 0.18 + 0.18 * shade3)

    if not is_very_light:
        # Screen highlight pass so folds/collar ribbing read clearly on dark cotton
        screen_alpha = 0.11 if is_very_dark else (0.09 if luma < 0.45 else 0.05)
        screened = 1.0 - (1.0 - out) * (1.0 - shade3)
        out = out * (1.0 - screen_alpha) + screened * screen_alpha

    if is_very_dark:
        # Soft-light contrast lift for thick collar and seam definition
        sl_alpha = 0.34
        soft = np.where(
            shade3 <= 0.5,
            out - (1.0 - 2.0 * shade3) * out * (1.0 - out),
            out + (2.0 * shade3 - 1.0) * (np.sqrt(np.clip(out, 0.0, 1.0)) - out),
        )
        out = out * (1.0 - sl_alpha) + soft * sl_alpha

    rgba = np.zeros((cut_np.shape[0], cut_np.shape[1], 4), dtype=np.uint8)
    rgba[..., :3] = np.clip(out * 255.0, 0, 255).astype(np.uint8)
    rgba[..., 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

    tinted = Image.fromarray(rgba, mode="RGBA")

    # Trim tightly around opaque tee pixels and re-center at exact fill_height_frac of square canvas
    ys, xs = np.where(rgba[..., 3] > 10)
    cropped = tinted.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))

    cw, ch = cropped.size
    max_h = int(round(target_size * fill_height_frac))
    max_w = int(round(target_size * 0.90))
    scale = min(max_h / ch, max_w / cw)
    new_w = max(1, int(round(cw * scale)))
    new_h = max(1, int(round(ch * scale)))

    resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    ox = (target_size - new_w) // 2
    oy = (target_size - new_h) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def build_lineup_composite(out_w: int = 1600, out_h: int = 760) -> Image.Image:
    """Three identical-size blank boxy front tees (Olive, Black, Rust) evenly spaced, zero overlap."""
    colors = ["#4D5D43", "#1A1B1F", "#9E3B2B"]
    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))

    # Each slot gets 1/3 width with horizontal breathing room so wide sleeves never touch
    slot_w = out_w / len(colors)
    target_h = int(round(out_h * 0.84))
    max_slot_tee_w = int(round(slot_w * 0.88))

    cut_base = tint_boxy_tee("front", "#FFFFFF", target_size=1200, fill_height_frac=0.98)
    alpha = np.array(cut_base)[..., 3]
    ys, xs = np.where(alpha > 10)
    bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)

    for idx, hex_c in enumerate(colors):
        tee_sq = tint_boxy_tee("front", hex_c, target_size=1200, fill_height_frac=0.98).crop(bbox)
        cw, ch = tee_sq.size
        scale = min(target_h / ch, max_slot_tee_w / cw)
        nw = max(1, int(round(cw * scale)))
        nh = max(1, int(round(ch * scale)))
        resized = tee_sq.resize((nw, nh), Image.Resampling.LANCZOS)

        cx = int(round((idx + 0.5) * slot_w))
        ox = cx - nw // 2
        oy = (out_h - nh) // 2
        canvas.paste(resized, (ox, oy), resized)

    return canvas


def main() -> None:
    BOXY_360_DIR.mkdir(parents=True, exist_ok=True)
    LOOKBOOK_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Know Your Print blank boxy Obsidian Black views (~83% height inside 1080x1080 transparent)
    for view in ("front", "side", "back"):
        im = tint_boxy_tee(view, "#1C1D22", target_size=1080, fill_height_frac=0.83)
        im.save(BOXY_360_DIR / f"{view}.webp", "WEBP", quality=90, method=6)
        print(f"Wrote public/images/tee-boxy/{view}.webp")

    # 2. Lookbook blank boxy tee renders (zero baked text/prints)
    specs = [
        ("back-crest.webp", "back", "#1A1B1F"),
        ("type-bone.webp", "front", "#E7E2D8"),
        ("identity-charcoal.webp", "front", "#2E3036"),
    ]
    for filename, view, hex_c in specs:
        im = tint_boxy_tee(view, hex_c, target_size=1200, fill_height_frac=0.84)
        im.save(LOOKBOOK_DIR / filename, "WEBP", quality=90, method=6)
        print(f"Wrote public/images/lookbook/{filename}")

    lineup = build_lineup_composite(1600, 760)
    lineup.save(LOOKBOOK_DIR / "lineup.webp", "WEBP", quality=90, method=6)
    print("Wrote public/images/lookbook/lineup.webp")

    # 3. /public/assets/360/{colour}/ blank oversized boxy views (black + off-white) + manifest.json
    ASSETS_360_DIR.mkdir(parents=True, exist_ok=True)
    color_specs = [
        {"id": "black", "label": "Obsidian Black", "swatchHex": "#141519", "tintHex": "#1C1D22"},
        {"id": "off-white", "label": "Raw Off-White", "swatchHex": "#EAE6DC", "tintHex": "#ECE8DF"},
    ]

    manifest_colors = []
    for cspec in color_specs:
        cid = cspec["id"]
        desktop_dir = ASSETS_360_DIR / cid / "1080"
        mobile_dir = ASSETS_360_DIR / cid / "800"
        desktop_dir.mkdir(parents=True, exist_ok=True)
        mobile_dir.mkdir(parents=True, exist_ok=True)

        views_desktop = {}
        views_mobile = {}
        placeholder_url = ""

        for view in ("front", "side", "back"):
            im1080 = tint_boxy_tee(view, cspec["tintHex"], target_size=1080, fill_height_frac=0.83)
            out1080 = desktop_dir / f"{view}.webp"
            im1080.save(out1080, "WEBP", quality=88, method=6)
            views_desktop[view] = f"/assets/360/{cid}/1080/{view}.webp"

            im800 = im1080.resize((800, 800), Image.Resampling.LANCZOS)
            out800 = mobile_dir / f"{view}.webp"
            im800.save(out800, "WEBP", quality=85, method=6)
            views_mobile[view] = f"/assets/360/{cid}/800/{view}.webp"

            if view == "front":
                tiny = im1080.resize((24, 24), Image.Resampling.LANCZOS).filter(
                    ImageFilter.GaussianBlur(radius=1.2)
                )
                buf = io.BytesIO()
                tiny.save(buf, "WEBP", quality=50)
                placeholder_url = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

        manifest_colors.append(
            {
                "id": cid,
                "label": cspec["label"],
                "swatchHex": cspec["swatchHex"],
                "mode": "views",
                "sizes": {"desktop": 1080, "mobile": 800},
                "frameCount": 4,
                "views": {"desktop": views_desktop, "mobile": views_mobile},
                "placeholderDataUrl": placeholder_url,
            }
        )
        print(f"Wrote /public/assets/360/{cid} desktop & mobile boxy views")

    manifest_path = ASSETS_360_DIR / "manifest.json"
    manifest_payload = {
        "version": "boxy-v1",
        "garment": "oversized-tee",
        "defaultColor": "black",
        "colors": manifest_colors,
    }
    manifest_path.write_text(json.dumps(manifest_payload, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {manifest_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
