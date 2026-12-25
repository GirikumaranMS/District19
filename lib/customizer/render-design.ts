/**
 * Client-only canvas helpers for the Custom Studio: text-to-artwork rendering
 * and drawing a side's prints into the texture used by the 3D garment.
 */
import { getTextFont, type PrintRegion, type PrintGeometry } from "./config";

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = imageCache.get(src);
  if (!p) {
    p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => {
        imageCache.delete(src);
        reject(new Error("Could not load image"));
      };
      img.src = src;
    });
    imageCache.set(src, p);
  }
  return p;
}

export function forgetImage(src: string) {
  imageCache.delete(src);
}

/** Renders a line of text to a tightly-cropped transparent PNG. */
export function renderTextArtwork(text: string, fontKey: string, color: string) {
  const font = getTextFont(fontKey);
  const content = font.uppercase ? text.toUpperCase() : text;
  const size = 180;
  const fontSpec = `${font.weight} ${size}px ${font.css}`;

  const measureCanvas = document.createElement("canvas");
  const m = measureCanvas.getContext("2d")!;
  m.font = fontSpec;
  const tracking = font.tracking * size;
  if ("letterSpacing" in m) (m as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tracking}px`;
  const metrics = m.measureText(content || " ");
  const ascent = metrics.actualBoundingBoxAscent || size * 0.8;
  const descent = metrics.actualBoundingBoxDescent || size * 0.2;
  const pad = Math.round(size * 0.08);
  const width = Math.max(1, Math.ceil(metrics.width + pad * 2));
  const height = Math.max(1, Math.ceil(ascent + descent + pad * 2));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.font = fontSpec;
  if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tracking}px`;
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(content, pad, pad + ascent);

  return { dataUrl: canvas.toDataURL("image/png"), width, height };
}

/** Texture resolution for print regions (pixels per centimetre). */
export const DESIGN_PX_PER_CM = 24;

export function sizeDesignCanvas(canvas: HTMLCanvasElement, region: PrintRegion) {
  const w = Math.round(region.widthCm * DESIGN_PX_PER_CM);
  const h = Math.round(region.heightCm * DESIGN_PX_PER_CM);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}

/**
 * Draws prints (in order) into a region-sized canvas. The canvas maps 1:1 onto
 * the print region of the 3D mesh, viewed from that side.
 */
export function drawSideDesign(
  canvas: HTMLCanvasElement,
  region: PrintRegion,
  items: Array<{ geometry: PrintGeometry; image: CanvasImageSource }>
) {
  sizeDesignCanvas(canvas, region);
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const s = DESIGN_PX_PER_CM;
  for (const { geometry: g, image } of items) {
    ctx.save();
    ctx.translate(g.xCm * s, g.yCm * s);
    ctx.rotate((g.rotation * Math.PI) / 180);
    ctx.drawImage(image, (-g.widthCm / 2) * s, (-g.heightCm / 2) * s, g.widthCm * s, g.heightCm * s);
    ctx.restore();
  }
}
