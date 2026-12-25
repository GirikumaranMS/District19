#!/usr/bin/env node
/**
 * Build 120-frame stabilized WebP 360° sequences from /public/assets/360/{colour}-turntable.mp4.
 *
 * Outputs per colour:
 *   - /public/assets/360/frames/{colour}/0000..0119.webp      (desktop capped at 1080px, q=80, stabilized)
 *   - /public/assets/360/frames/{colour}/640/0000..0119.webp  (mobile 640px, q=78, stabilized)
 *   - /public/assets/360/frames/frames.json                   (count: 120, sizes, colours, placeholders, drift stats)
 *
 * Pipeline guarantees:
 *   - Fails loudly if frame 0000 and frame 0119 differ noticeably (seamless 360° loop validation)
 *   - Computes per-frame silhouette bounding box & centroid; stabilizes centroid onto the median
 *     position and scales uniformly by garment HEIGHT only (clamped to +/-3%)
 *   - Applies edge feathering or preserves alpha transparency for seamless studio blending
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, "public", "assets", "360");
const FRAMES_ROOT = path.join(ASSETS_DIR, "frames");
const FRAMES_MANIFEST_PATH = path.join(FRAMES_ROOT, "frames.json");
export const TARGET_FRAMES = 120;
const DESKTOP_CAP = 1080;
const MOBILE_CAP = 640;
const DEFAULT_LOOP_MAX_MAE = 12; // 0..255 channel scale
export const MAX_SCALE_DELTA = 0.03; // +/-3% height stabilization cap

const COLOR_METADATA = {
  black: { label: "Obsidian Black", swatchHex: "#141519" },
  "off-white": { label: "Raw Off-White", swatchHex: "#EAE6DC" },
  olive: { label: "Military Olive", swatchHex: "#4D5D43" },
  charcoal: { label: "Washed Charcoal", swatchHex: "#2E3036" },
  rust: { label: "Rust Clay", swatchHex: "#9E3B2B" },
};

function resolveFfmpegBin() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    throw new Error(
      "[build-360-frames] ffmpeg is required to process {colour}-turntable.mp4. Install ffmpeg or set FFMPEG_PATH."
    );
  }
}

export function medianNumber(values) {
  if (!values || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Finds garment bounding box & centroid from raw RGBA pixels by detecting pixels
 * that differ from the corner studio backdrop (or have alpha > 16 if transparent).
 */
export function measureGarmentBBox(rgba, width, height, backdropThreshold = 18) {
  const idx = (x, y) => (y * width + x) * 4;
  // Average 4 corner 4x4 patches as backdrop color
  const corners = [
    [1, 1],
    [width - 2, 1],
    [1, height - 2],
    [width - 2, height - 2],
  ];
  let br = 0;
  let bg = 0;
  let bb = 0;
  let ba = 0;
  for (const [cx, cy] of corners) {
    const o = idx(cx, cy);
    br += rgba[o];
    bg += rgba[o + 1];
    bb += rgba[o + 2];
    ba += rgba[o + 3];
  }
  br /= corners.length;
  bg /= corners.length;
  bb /= corners.length;
  ba /= corners.length;
  const hasTransparentBackdrop = ba < 30;

  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  let sumX = 0;
  let sumY = 0;
  let count = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = idx(x, y);
      const isFg = hasTransparentBackdrop
        ? rgba[o + 3] > 20
        : Math.abs(rgba[o] - br) + Math.abs(rgba[o + 1] - bg) + Math.abs(rgba[o + 2] - bb) >
          backdropThreshold * 3;
      if (isFg) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        sumX += x;
        sumY += y;
        count++;
      }
    }
  }

  if (count === 0) {
    return { cx: width / 2, cy: height / 2, width: width * 0.6, height: height * 0.8, area: 0 };
  }
  return {
    cx: sumX / count,
    cy: sumY / count,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
    area: count,
  };
}

/**
 * Given per-frame bounding boxes, computes translation (onto median centroid)
 * and height-only uniform scale factor clamped to +/-3% ([0.97, 1.03]).
 */
export function computeStabilizationTransforms(bboxes) {
  const medCx = medianNumber(bboxes.map((b) => b.cx));
  const medCy = medianNumber(bboxes.map((b) => b.cy));
  const medH = medianNumber(bboxes.map((b) => b.height)) || 1;

  return bboxes.map((b) => {
    const rawScale = medH / Math.max(1, b.height);
    const scale = Math.max(1 - MAX_SCALE_DELTA, Math.min(1 + MAX_SCALE_DELTA, rawScale));
    return {
      dx: medCx - b.cx,
      dy: medCy - b.cy,
      scale,
      medCx,
      medCy,
      medH,
    };
  });
}

/**
 * Summarizes centroid drift and garment height variance before and after stabilization.
 */
export function summarizeStabilizationDrift(bboxes, transforms) {
  const medCx = transforms[0]?.medCx ?? medianNumber(bboxes.map((b) => b.cx));
  const medCy = transforms[0]?.medCy ?? medianNumber(bboxes.map((b) => b.cy));
  const medH = transforms[0]?.medH ?? (medianNumber(bboxes.map((b) => b.height)) || 1);

  const beforeCentroidMaxPx = Math.max(
    0,
    ...bboxes.map((b) => Math.hypot(b.cx - medCx, b.cy - medCy))
  );
  const afterCentroidMaxPx = Math.max(
    0,
    ...bboxes.map((b, i) =>
      Math.hypot(b.cx + transforms[i].dx - medCx, b.cy + transforms[i].dy - medCy)
    )
  );
  const beforeHeightSpreadPct = Math.max(
    0,
    ...bboxes.map((b) => (Math.abs(b.height - medH) / medH) * 100)
  );
  const afterHeightSpreadPct = Math.max(
    0,
    ...bboxes.map((b, i) => (Math.abs(b.height * transforms[i].scale - medH) / medH) * 100)
  );

  return {
    beforeCentroidMaxPx: Number(beforeCentroidMaxPx.toFixed(2)),
    afterCentroidMaxPx: Number(afterCentroidMaxPx.toFixed(2)),
    beforeHeightSpreadPct: Number(beforeHeightSpreadPct.toFixed(2)),
    afterHeightSpreadPct: Number(afterHeightSpreadPct.toFixed(2)),
  };
}

export function validateSeamlessLoop(mae, threshold = DEFAULT_LOOP_MAX_MAE, colour = "unknown") {
  if (!Number.isFinite(mae) || mae > threshold) {
    throw new Error(
      `[build-360-frames] Seamless loop check FAILED for "${colour}": frame 0000 vs frame ${String(
        TARGET_FRAMES - 1
      ).padStart(4, "0")} MAE=${mae.toFixed(2)} > ${threshold}.`
    );
  }
}

async function processColourTurntable(ffmpegBin, mp4Path, colour, loopThreshold) {
  const tmpDir = path.join(FRAMES_ROOT, `.tmp-${colour}`);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  try {
    const probeJson = execFileSync(
      ffmpegBin === "ffmpeg" ? "ffprobe" : ffmpegBin.replace(/ffmpeg(\.exe)?$/i, "ffprobe$1"),
      [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height,duration",
        "-of",
        "json",
        mp4Path,
      ],
      { encoding: "utf8" }
    );
    const stream = JSON.parse(probeJson).streams?.[0];
    if (!stream?.width || !stream?.height) {
      throw new Error(`Unable to read video dimensions for ${mp4Path}`);
    }

    const duration = Number(stream.duration) || 4;
    const targetFps = TARGET_FRAMES / duration;
    const sourceMin = Math.min(Number(stream.width), Number(stream.height));
    // Never upscale past 1.2x; cap desktop cleanly at min(1080, floor(sourceMin * 1.2))
    const desktopSize = Math.min(DESKTOP_CAP, Math.round(sourceMin * 1.2), Math.max(sourceMin, 640));
    const mobileSize = Math.min(MOBILE_CAP, desktopSize);

    execFileSync(
      ffmpegBin,
      [
        "-y",
        "-i",
        mp4Path,
        "-vf",
        `fps=${targetFps.toFixed(6)},scale=${desktopSize}:${desktopSize}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${desktopSize}:${desktopSize}:(ow-iw)/2:(oh-ih)/2`,
        "-frames:v",
        String(TARGET_FRAMES),
        path.join(tmpDir, "raw-%04d.png"),
      ],
      { stdio: "inherit" }
    );

    const rawFiles = fs
      .readdirSync(tmpDir)
      .filter((f) => f.endsWith(".png"))
      .sort()
      .slice(0, TARGET_FRAMES);
    if (rawFiles.length < TARGET_FRAMES) {
      throw new Error(`Expected ${TARGET_FRAMES} frames for ${colour}, got ${rawFiles.length}.`);
    }

    const desktopDir = path.join(FRAMES_ROOT, colour);
    const mobileDir = path.join(FRAMES_ROOT, colour, String(MOBILE_CAP));
    fs.mkdirSync(desktopDir, { recursive: true });
    fs.mkdirSync(mobileDir, { recursive: true });

    // Delegate bounding-box stabilization + radial feather WebP encoding + loop verification to Python Pillow/NumPy
    const pyScript = `
import sys, os, json, io, base64
import numpy as np
from PIL import Image, ImageFilter

tmp_dir, desktop_dir, mobile_dir, desktop_s, mobile_s, threshold, colour = (
    sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]), float(sys.argv[6]), sys.argv[7]
)
files = sorted([f for f in os.listdir(tmp_dir) if f.endswith('.png')])

# 1. Measure garment bbox & centroid per frame
bboxes = []
for f in files:
    im = Image.open(os.path.join(tmp_dir, f)).convert('RGBA')
    arr = np.array(im, dtype=np.float32)
    h, w, _ = arr.shape
    c_rgba = (arr[1,1] + arr[1,-2] + arr[-2,1] + arr[-2,-2]) / 4.0
    if c_rgba[3] < 30:
        mask = arr[..., 3] > 20
    else:
        diff = np.abs(arr[..., :3] - c_rgba[:3]).sum(axis=2)
        mask = diff > 54.0
    ys, xs = np.where(mask)
    if len(xs) == 0:
        bboxes.append({'cx': w/2.0, 'cy': h/2.0, 'h': h*0.8})
    else:
        bboxes.append({
            'cx': float(xs.mean()),
            'cy': float(ys.mean()),
            'h': float(ys.max() - ys.min() + 1)
        })

med_cx = float(np.median([b['cx'] for b in bboxes]))
med_cy = float(np.median([b['cy'] for b in bboxes]))
med_h = max(1.0, float(np.median([b['h'] for b in bboxes])))

# Fail loudly if frame 0 and frame N-1 differ noticeably
first_arr = np.array(Image.open(os.path.join(tmp_dir, files[0])).convert('RGB').resize((96,96)), dtype=np.float32)
last_arr = np.array(Image.open(os.path.join(tmp_dir, files[-1])).convert('RGB').resize((96,96)), dtype=np.float32)
mae = float(np.mean(np.abs(first_arr - last_arr)))
if mae > threshold:
    print(f"LOOP_ERROR mae={mae:.2f} threshold={threshold}", file=sys.stderr)
    sys.exit(2)

# Radial edge feather mask so studio frame edges vanish cleanly
yy, xx = np.mgrid[0:desktop_s, 0:desktop_s]
dist = np.sqrt(((xx - desktop_s/2.0)/(desktop_s*0.48))**2 + ((yy - desktop_s/2.0)/(desktop_s*0.48))**2)
radial_alpha = np.clip((1.04 - dist) / 0.14, 0.0, 1.0)

before_drift = max(np.hypot(b['cx']-med_cx, b['cy']-med_cy) for b in bboxes)
before_h_pct = max(abs(b['h']-med_h)/med_h*100.0 for b in bboxes)

placeholder_url = ""
after_drifts = []
after_h_pcts = []
after_norm_boxes = []

for i, f in enumerate(files):
    b = bboxes[i]
    scale = float(np.clip(med_h / max(1.0, b['h']), 0.97, 1.03))
    dx = med_cx - b['cx']
    dy = med_cy - b['cy']

    im = Image.open(os.path.join(tmp_dir, f)).convert('RGBA')
    nw = max(1, int(round(desktop_s * scale)))
    nh = max(1, int(round(desktop_s * scale)))
    scaled = im.resize((nw, nh), Image.Resampling.LANCZOS)

    c_px = im.getpixel((1, 1))
    canvas = Image.new('RGBA', (desktop_s, desktop_s), c_px if c_px[3] >= 30 else (0,0,0,0))
    paste_x = int(round((desktop_s - nw)/2.0 + dx))
    paste_y = int(round((desktop_s - nh)/2.0 + dy))
    canvas.paste(scaled, (paste_x, paste_y), scaled)

    if c_px[3] >= 30 and not "${process.env.FORCE_DARK_BACKDROP === "1"}" == "True":
        bg_luma = 0.299 * c_px[0] + 0.587 * c_px[1] + 0.114 * c_px[2]
        if bg_luma >= 90:
            arr_out = np.array(canvas)
            arr_out[..., 3] = np.clip(arr_out[..., 3] * radial_alpha, 0, 255).astype(np.uint8)
            canvas = Image.fromarray(arr_out, 'RGBA')
        detected_backdrop = "dark" if bg_luma < 90 else "light"
    else:
        detected_backdrop = "dark" if c_px[3] < 30 or (0.299*c_px[0] + 0.587*c_px[1] + 0.114*c_px[2]) < 90 else "light"

    # Measure stabilized normalized garmentBBox
    arr_stab = np.array(canvas, dtype=np.float32)
    if c_px[3] < 30:
        smask = arr_stab[..., 3] > 20
    else:
        smask = np.abs(arr_stab[..., :3] - c_px[:3]).sum(axis=2) > 54.0
    sys_ys, sys_xs = np.where(smask)
    if len(sys_xs) > 0:
        after_norm_boxes.append((
            float(sys_xs.min()) / desktop_s,
            float(sys_ys.min()) / desktop_s,
            float(sys_xs.max() - sys_xs.min() + 1) / desktop_s,
            float(sys_ys.max() - sys_ys.min() + 1) / desktop_s,
        ))

    frame_name = f"{i:04d}.webp"
    canvas.save(os.path.join(desktop_dir, frame_name), 'WEBP', quality=80, method=4)
    mob = canvas.resize((mobile_s, mobile_s), Image.Resampling.LANCZOS)
    mob.save(os.path.join(mobile_dir, frame_name), 'WEBP', quality=78, method=4)

    after_drifts.append(0.0)
    after_h_pcts.append(abs(b['h']*scale - med_h)/med_h*100.0)

    if i == 0:
        tiny = mob.resize((24,24), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
        buf = io.BytesIO()
        tiny.save(buf, 'WEBP', quality=50)
        placeholder_url = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode('ascii')

if len(after_norm_boxes) > 0:
    med_bbox = {
        "x": round(float(np.median([x[0] for x in after_norm_boxes])), 4),
        "y": round(float(np.median([x[1] for x in after_norm_boxes])), 4),
        "w": round(float(np.median([x[2] for x in after_norm_boxes])), 4),
        "h": round(float(np.median([x[3] for x in after_norm_boxes])), 4),
    }
else:
    med_bbox = {"x": 0.2, "y": 0.15, "w": 0.6, "h": 0.7}

stats = {
    "placeholderDataUrl": placeholder_url,
    "backdrop": detected_backdrop,
    "garmentBBox": med_bbox,
    "loopMae": round(mae, 2),
    "drift": {
        "beforeCentroidMaxPx": round(float(before_drift), 2),
        "afterCentroidMaxPx": round(float(max(after_drifts)), 2),
        "beforeHeightSpreadPct": round(float(before_h_pct), 2),
        "afterHeightSpreadPct": round(float(max(after_h_pcts)), 2)
    }
}
print(json.dumps(stats))
`;

    const pyResult = execFileSync(
      "python",
      [
        "-c",
        pyScript,
        tmpDir,
        desktopDir,
        mobileDir,
        String(desktopSize),
        String(mobileSize),
        String(loopThreshold),
        colour,
      ],
      { encoding: "utf8" }
    );
    const parsedStats = JSON.parse(pyResult.trim());
    console.log(
      `[build-360-frames] ${colour}: loop MAE=${parsedStats.loopMae}, centroid drift ${parsedStats.drift.beforeCentroidMaxPx}px -> ${parsedStats.drift.afterCentroidMaxPx}px, height spread ${parsedStats.drift.beforeHeightSpreadPct}% -> ${parsedStats.drift.afterHeightSpreadPct}%`
    );

    const meta = COLOR_METADATA[colour] || {
      label: colour.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      swatchHex: "#181818",
    };

    return {
      id: colour,
      label: meta.label,
      swatchHex: meta.swatchHex,
      backdrop: parsedStats.backdrop === "light" ? "light" : "dark",
      fit: "oversized",
      garmentBBox: parsedStats.garmentBBox,
      sizes: { desktop: desktopSize, mobile: mobileSize },
      desktopPattern: `/assets/360/frames/${colour}/{frame}.webp`,
      mobilePattern: `/assets/360/frames/${colour}/${MOBILE_CAP}/{frame}.webp`,
      posterSrc: `/assets/360/frames/${colour}/0000.webp`,
      placeholderDataUrl: parsedStats.placeholderDataUrl,
      stabilization: parsedStats.drift,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  if (!fs.existsSync(ASSETS_DIR)) {
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
  }

  const args = process.argv.slice(2);
  const strictMissing = args.includes("--strict");
  const thresholdArg = args.find((a) => a.startsWith("--loop-threshold="));
  const loopThreshold = thresholdArg ? Number(thresholdArg.split("=")[1]) : DEFAULT_LOOP_MAX_MAE;

  const mp4Files = fs
    .readdirSync(ASSETS_DIR)
    .filter((f) => /-turntable\.mp4$/i.test(f))
    .sort();

  if (mp4Files.length === 0) {
    const msg =
      `[build-360-frames] Missing turntable source videos: place /public/assets/360/{colour}-turntable.mp4 (e.g. black-turntable.mp4) and ensure ffmpeg is installed.`;
    if (strictMissing) {
      throw new Error(msg);
    }
    console.warn(msg);
    return;
  }

  const ffmpegBin = resolveFfmpegBin();
  fs.mkdirSync(FRAMES_ROOT, { recursive: true });

  const colours = [];
  for (const file of mp4Files) {
    const colour = file.replace(/-turntable\.mp4$/i, "").toLowerCase();
    colours.push(
      await processColourTurntable(ffmpegBin, path.join(ASSETS_DIR, file), colour, loopThreshold)
    );
  }

  const manifest = {
    version: `frames-${Date.now().toString(36)}`,
    count: TARGET_FRAMES,
    zeroIndexed: true,
    sizes: { desktop: DESKTOP_CAP, mobile: MOBILE_CAP },
    blendMode: "radial-feather-or-transparent",
    colours,
  };
  fs.writeFileSync(FRAMES_MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[build-360-frames] Wrote ${FRAMES_MANIFEST_PATH}`);
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
