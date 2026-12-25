"""
Generate crisp multi-size favicons, App Router icons, Apple touch icon, and PWA manifest icons
strictly from the 1024x1024 District19 brand emblem (public/images/logo-transparent.png).
- Never redraws or typesets "19", never inverts colours, and uses opaque #0A0A0A dark background for every output.
- Small sizes (16/32/48px in app/favicon.ico): real outer cream ring + tightly cropped real "19" artwork
  (with bottom tagline masked out), ~8% padding, Lanczos downscale + light unsharp mask.
- Large sizes (180/192/512px + maskable 512px): full detailed emblem (ring + "19" + DISTRICT banner + tagline)
  on opaque #0A0A0A dark background.
"""
import math
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC_LOGO = ROOT / "public" / "images" / "logo-transparent.png"
DARK_BG = (10, 10, 10)  # #0A0A0A


def crop_square_emblem(logo: Image.Image) -> Image.Image:
    """Trim outer transparent padding and center on a square RGBA canvas without upscaling."""
    bbox = logo.getbbox()
    if not bbox:
        return logo
    cropped = logo.crop(bbox)
    side = max(cropped.width, cropped.height)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(cropped, ((side - cropped.width) // 2, (side - cropped.height) // 2), cropped)
    return square


def build_tight_favicon_master(logo_square: Image.Image) -> Image.Image:
    """
    Build a high-resolution master using ONLY the real logo pixels:
    - Preserves the real outer cream circular ring (with light alpha preservation so it remains
      visible at 16-48px without drawing new geometry).
    - Masks out the bottom tagline/hanger and inner hairline arcs, keeping the real "19" artwork
      cropped tightly and scaled cleanly inside the real ring.
    """
    side = logo_square.width
    cx, cy = side / 2.0, side / 2.0
    sq_px = logo_square.load()

    ring_only = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    ring_px = ring_only.load()
    inner_clean = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    inner_px = inner_clean.load()

    for y in range(side):
        for x in range(side):
            p = sq_px[x, y]
            if p[3] == 0:
                continue
            r = math.hypot(x - cx, y - cy)
            if r >= 0.445 * side:
                ring_px[x, y] = p
            elif y <= 0.775 * side and r <= 0.415 * side:
                inner_px[x, y] = p

    ib = inner_clean.getbbox()
    inner_cropped = inner_clean.crop(ib) if ib else inner_clean

    # Preserve thin ring coverage at 16-48px using morphological alpha max filter on the real ring pixels
    r_rgb = ring_only.convert("RGB")
    r_a = ring_only.getchannel("A").filter(ImageFilter.MaxFilter(5))
    ring_preserved = Image.merge("RGBA", (*r_rgb.split(), r_a))

    master = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    master.paste(ring_preserved, (0, 0), ring_preserved)

    target_max = int(round(side * 0.74))
    scale_factor = min(target_max / inner_cropped.width, target_max / inner_cropped.height)
    nw = max(1, int(round(inner_cropped.width * scale_factor)))
    nh = max(1, int(round(inner_cropped.height * scale_factor)))
    ic_scaled = inner_cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    master.paste(ic_scaled, ((side - nw) // 2, (side - nh) // 2), ic_scaled)
    return master


def render_on_opaque_dark(
    artwork: Image.Image,
    size: int,
    padding_ratio: float,
    sharpen: bool = False,
) -> Image.Image:
    """Place real artwork onto an opaque #0A0A0A canvas without upscaling."""
    canvas = Image.new("RGBA", (size, size), (*DARK_BG, 255))
    inner = max(1, int(round(size * (1.0 - padding_ratio * 2.0))))
    if inner > artwork.width:
        raise ValueError(f"Refusing to upscale source emblem ({artwork.width}px) to {inner}px")
    resized = artwork.resize((inner, inner), Image.Resampling.LANCZOS)
    offset = (size - inner) // 2
    canvas.paste(resized, (offset, offset), resized)
    rgb = canvas.convert("RGB")
    if sharpen:
        rgb = rgb.filter(ImageFilter.UnsharpMask(radius=0.8, percent=100, threshold=2))
    return rgb


def main() -> None:
    if not SRC_LOGO.exists():
        raise FileNotFoundError(f"Source logo missing: {SRC_LOGO}")

    logo = Image.open(SRC_LOGO).convert("RGBA")
    logo_square = crop_square_emblem(logo)
    tight_master = build_tight_favicon_master(logo_square)

    outputs = [
        ROOT / "app" / "favicon.ico",
        ROOT / "app" / "icon.png",
        ROOT / "app" / "apple-icon.png",
        ROOT / "public" / "icon-192.png",
        ROOT / "public" / "icon-512.png",
        ROOT / "public" / "icon-512-maskable.png",
    ]
    for old_path in outputs:
        if old_path.exists():
            old_path.unlink()

    # 1. app/favicon.ico (multi-size 16, 32, 48 from cropped real logo on opaque #0A0A0A)
    ico_48 = render_on_opaque_dark(tight_master, 48, padding_ratio=0.08, sharpen=True).convert("RGBA")
    ico_32 = render_on_opaque_dark(tight_master, 32, padding_ratio=0.08, sharpen=True).convert("RGBA")
    ico_16 = render_on_opaque_dark(tight_master, 16, padding_ratio=0.06, sharpen=True).convert("RGBA")
    ico_48.save(
        ROOT / "app" / "favicon.ico",
        format="ICO",
        append_images=[ico_32, ico_16],
        sizes=[(48, 48), (32, 32), (16, 16)],
    )

    # 2. app/icon.png (512x512 opaque #0A0A0A with full detailed emblem)
    icon_512 = render_on_opaque_dark(logo_square, 512, padding_ratio=0.07, sharpen=False)
    icon_512.save(ROOT / "app" / "icon.png", format="PNG", optimize=True)

    # 3. app/apple-icon.png (180x180 opaque #0A0A0A with full detailed emblem)
    apple_icon = render_on_opaque_dark(logo_square, 180, padding_ratio=0.09, sharpen=False)
    apple_icon.save(ROOT / "app" / "apple-icon.png", format="PNG", optimize=True)

    # 4. public PWA icons + maskable variant (artwork inside central 80% safe zone, full-bleed #0A0A0A)
    render_on_opaque_dark(logo_square, 192, padding_ratio=0.07, sharpen=False).save(
        ROOT / "public" / "icon-192.png", format="PNG", optimize=True
    )
    icon_512.save(ROOT / "public" / "icon-512.png", format="PNG", optimize=True)
    maskable = render_on_opaque_dark(logo_square, 512, padding_ratio=0.14, sharpen=False)
    maskable.save(ROOT / "public" / "icon-512-maskable.png", format="PNG", optimize=True)

    for p in outputs:
        im = Image.open(p)
        extra = f" sizes={sorted(im.info.get('sizes', []))}" if p.suffix == ".ico" else ""
        print(f"Generated {p.relative_to(ROOT)} {im.format} {im.size} {im.mode} ({p.stat().st_size} bytes){extra}")


if __name__ == "__main__":
    main()
