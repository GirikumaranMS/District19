# DISTRICT19 — 360° Tee Turntable Renderer

This directory holds the headless Blender pipeline that renders the frames for the homepage
"Why District19" 360° scroll section (`components/home/WhyDistrict19Teaser.tsx`).

---

## 1. Overview

- **Engine**: headless Blender 4.2 (`tools/render360.py`), EEVEE Next by default, Cycles with `--engine cycles`.
- **Model**: a real draped t-shirt mesh, `tools/models/tee/tee.glb` by default (see
  [`models/README.md`](models/README.md) for sources and licenses). The script normalizes any
  glTF/GLB tee: bakes transforms, centres it, scales it to a fixed height, front facing the camera.
- **Fabric**: the model's own jersey normal map and baked ambient occlusion, recoloured to washed
  black cotton (rough, with a light cotton sheen).
- **Prints**: `public/images/logo-transparent.png` projected onto the outer surface of the front
  (left chest) and back panels, so the ink follows the folds. Slightly off-white and less rough
  than the cotton, like a plastisol print.
- **Lighting**: large soft key, fill, two strip rim lights and a top light, plus Blender's bundled
  CC0 `studio.exr` for reflections. Transparent background; AgX colour with exposure −1.6 so black
  stays black.
- **Framing**: the tee spans 18%–84% of the square frame height; the CSS floor shadow in the
  component sits at 87.5%.

## 2. Output

| Set | Folder | Frames | Size | Used when |
| --- | --- | --- | --- | --- |
| desktop | `public/images/tee-360/1080/` | 144 (2.5° apart) | 1080 × 1080 WebP | viewport ≥ 768 px |
| mobile | `public/images/tee-360/640/` | 72 (every 2nd angle) | 640 × 640 WebP | viewport < 768 px or Save-Data |

Frame `N` of a set shows `(N − 1) × 360 / count` degrees. The run also writes
`manifest.json` (`version` hash for `?v=` cache-busting, set sizes and counts), which the homepage
section imports — no code change is needed after re-rendering.

Payload budget: desktop set < 3.5 MB, mobile set < 1 MB.

## 3. Commands (run from the repo root)

Check renders first — five PNGs (0°, 45°, 90°, 180°, 270°) into any folder:
```powershell
tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/render360.py -- --samples-only --output-dir <some-temp-folder>
```

Full turntable (both WebP sets + manifest). On a 2-core laptop this takes about an hour with EEVEE.
Render into a temporary folder and copy `1080/`, `640/` and `manifest.json` into
`public/images/tee-360/` when it finishes, so the site never serves a half-rendered set:
```powershell
tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/render360.py -- --full-turntable --output-dir <some-temp-folder>
```

Options:

| Flag | Default | Meaning |
| --- | --- | --- |
| `--model` | `tools/models/tee/tee.glb` | Tee model (any glTF/GLB) |
| `--logo-path` | `public/images/logo-transparent.png` | Print artwork (PNG with alpha) |
| `--frames` | 144 | Desktop frames per turn; must be divisible by `--mobile-step` |
| `--sizes` | `1080,640` | Desktop,mobile square size in px |
| `--mobile-step` | 2 | Mobile set uses every Nth desktop angle |
| `--quality` | 82 | WebP quality |
| `--engine` | `eevee` | `eevee` or `cycles` (slower, path-traced) |
| `--samples` | 64 | Render samples |
| `--sample-size` | desktop size | Size of the `--samples-only` PNGs |
| `--output-dir` | `public/images/tee-360` | Where sets/manifest (or check PNGs) are written |

Print placement, colours, lights and exposure are constants near the top of each section in
`render360.py` (`setup_prints`, `dress_material`, `setup_studio`).

## 4. Lookbook renders (homepage "Made in the District")

`tools/lookbook/render_lookbook.py` reuses the same model, fabric and print shading to render
six studio shots on a cyclorama backdrop into `public/images/lookbook/` (listed in
`config/lookbook.ts`, shown by `components/home/Lookbook.tsx`).

```powershell
python tools/lookbook/make_art.py      # print artwork -> tools/lookbook/art/*.png (white on transparent)
tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/lookbook/render_lookbook.py
tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/lookbook/render_lookbook.py -- --preview --out <temp-folder>
tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/lookbook/render_lookbook.py -- --only lineup,macro-crest
```

Shots, colours, inks and lights are defined in `SHOTS` and the `shot_*` functions. A print is
either the artwork in its own colours (`mode: "color"`, the crest) or its light areas in one ink
(`mode: "mono"`, the type designs). About 10 minutes for all six at full size on a 2-core laptop.

## 5. Asset provenance & licensing
- Tee meshes: see [`models/README.md`](models/README.md) (MIT-licensed open-source models).
- Print: DISTRICT19 brand mark (`public/images/logo-transparent.png`).
- Lighting HDRI: Blender's bundled `studio.exr`, CC0 (HDRI Haven).
- All media assets are documented in `docs/ASSET-LICENSES.md`.
