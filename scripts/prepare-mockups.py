#!/usr/bin/env python3
"""
Prepare photorealistic District19 garment mockups from /public/mockups/raw/.

For each {garment}-{view}.png (tee, hoodie, sweatshirt x front, back, side):
1. Removes the #EDEDED studio backdrop and floor contact shadow using rembg.
2. Applies edge color-decontamination against the studio background so no grey halo
   appears on dark backgrounds, and fills any accidental interior alpha pinholes.
3. Outputs 3 WebP files into /public/mockups/processed/:
   - {garment}-{view}-cutout.webp : Transparent RGBA cutout
   - {garment}-{view}-mask.webp   : Grayscale garment silhouette alpha mask
   - {garment}-{view}-shade.webp  : Luminance-normalized shade map preserving wrinkles, seams & folds
4. Computes exact normalized garmentBounds (0-1) and prints metrics for mockups.config.json.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "public" / "mockups" / "raw"
OUT_DIR = ROOT / "public" / "mockups" / "processed"

GARMENTS = ("tee", "hoodie", "sweatshirt")
VIEWS = ("front", "back", "side")


def estimate_background_color(rgb: np.ndarray) -> np.ndarray:
    """Median RGB sampled from a 24px border strip."""
    b = 24
    border = np.concatenate(
        [
            rgb[:b, :].reshape(-1, 3),
            rgb[-b:, :].reshape(-1, 3),
            rgb[:, :b].reshape(-1, 3),
            rgb[:, -b:].reshape(-1, 3),
        ],
        axis=0,
    )
    return np.median(border, axis=0).astype(np.float32)


def extract_garment_mask(im: Image.Image, session) -> np.ndarray:
    """Run rembg segmentation, keep largest component, fill interior holes, return alpha in [0, 1]."""
    cut = remove(im, session=session, only_mask=True)
    alpha = np.array(cut, dtype=np.float32) / 255.0

    # Keep only the single largest connected garment component
    binary = alpha > 0.35
    labeled, num = ndimage.label(binary)
    if num > 1:
        sizes = ndimage.sum(binary, labeled, range(1, num + 1))
        largest = 1 + int(np.argmax(sizes))
        binary = labeled == largest

    # Fill any interior holes (e.g. bright chest highlights)
    binary = ndimage.binary_fill_holes(binary)

    # Preserve soft rembg anti-aliased boundary only on the outer silhouette
    alpha = np.where(binary, np.maximum(alpha, 0.0), 0.0)
    # Lock solid interior so fabric folds/highlights stay 100% opaque
    eroded_core = ndimage.binary_erosion(binary, iterations=3)
    alpha[eroded_core] = 1.0
    alpha[alpha < 0.04] = 0.0
    return np.clip(alpha, 0.0, 1.0)


def decontaminate_edges(rgb: np.ndarray, alpha: np.ndarray, bg_rgb: np.ndarray) -> np.ndarray:
    """Remove #EDEDED background color bleed along semi-transparent edge pixels."""
    out = rgb.astype(np.float32).copy()
    edge = (alpha > 0.04) & (alpha < 0.98)
    if np.any(edge):
        a = alpha[edge][:, None]
        unmixed = (out[edge] - (1.0 - a) * bg_rgb[None, :]) / np.maximum(a, 0.2)
        out[edge] = np.clip(unmixed, 0.0, 255.0)
    out[alpha <= 0.0] = 255.0
    return np.clip(out, 0, 255).astype(np.uint8)


def build_shade_map(rgb_cutout: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    """
    Create a normalized grayscale shade map (0-255) preserving fabric weave, wrinkles,
    seams, and folds. Lit white cotton peaks map to ~252 so multiply tinting keeps
    colours accurate while shadows retain rich tonal depth.
    """
    luma = (
        0.299 * rgb_cutout[:, :, 0].astype(np.float32)
        + 0.587 * rgb_cutout[:, :, 1].astype(np.float32)
        + 0.114 * rgb_cutout[:, :, 2].astype(np.float32)
    )

    inside = alpha > 0.85
    vals = luma[inside]
    p_low = float(np.percentile(vals, 1.5))
    p_high = float(np.percentile(vals, 98.5))

    span = max(20.0, p_high - p_low)
    norm = (luma - p_high) / span
    shade = 252.0 + norm * 96.0
    shade = np.clip(shade, 95.0, 255.0)

    shade = shade * alpha + 255.0 * (1.0 - alpha)
    return np.clip(shade, 0, 255).astype(np.uint8)


def process_one(garment: str, view: str, session) -> dict:
    raw_path = RAW_DIR / f"{garment}-{view}.png"
    if not raw_path.exists():
        raise FileNotFoundError(f"Missing raw mockup: {raw_path}")

    im = Image.open(raw_path).convert("RGB")
    rgb = np.array(im)
    h, w = rgb.shape[:2]
    bg_rgb = estimate_background_color(rgb)

    alpha = extract_garment_mask(im, session)
    rgb_clean = decontaminate_edges(rgb, alpha, bg_rgb)
    shade = build_shade_map(rgb_clean, alpha)

    ys, xs = np.where(alpha > 0.5)
    bounds = {
        "x": round(float(xs.min()) / w, 4),
        "y": round(float(ys.min()) / h, 4),
        "w": round(float(xs.max() - xs.min() + 1) / w, 4),
        "h": round(float(ys.max() - ys.min() + 1) / h, 4),
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    cutout_name = f"{garment}-{view}-cutout.webp"
    mask_name = f"{garment}-{view}-mask.webp"
    shade_name = f"{garment}-{view}-shade.webp"

    rgba = np.dstack([rgb_clean, np.clip(alpha * 255.0, 0, 255).astype(np.uint8)])
    Image.fromarray(rgba).save(OUT_DIR / cutout_name, format="WEBP", quality=92, method=6)
    Image.fromarray(np.clip(alpha * 255.0, 0, 255).astype(np.uint8)).save(
        OUT_DIR / mask_name, format="WEBP", lossless=True, method=6
    )
    Image.fromarray(shade).save(OUT_DIR / shade_name, format="WEBP", quality=92, method=6)

    return {
        "garment": garment,
        "view": view,
        "width": w,
        "height": h,
        "garmentBounds": bounds,
        "cutout": f"/mockups/processed/{cutout_name}",
        "mask": f"/mockups/processed/{mask_name}",
        "shade": f"/mockups/processed/{shade_name}",
    }


def main() -> int:
    missing = [RAW_DIR / f"{g}-{v}.png" for g in GARMENTS for v in VIEWS if not (RAW_DIR / f"{g}-{v}.png").exists()]
    if missing:
        print("ERROR: Missing raw mockup files:", file=sys.stderr)
        for p in missing:
            print(f"  - {p}", file=sys.stderr)
        return 1

    session = new_session("isnet-general-use")
    results = []
    for g in GARMENTS:
        for v in VIEWS:
            info = process_one(g, v, session)
            results.append(info)
            print(f"Processed {g}-{v}: bounds={info['garmentBounds']}")

    print("\nSummary JSON:")
    print(json.dumps(results, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
