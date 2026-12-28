import sharp from "sharp";
import { AppError } from "./api-response.js";

export interface SanitizedSvgResult {
  cleanSvg: string;
  width: number | null;
  height: number | null;
}

export interface ValidatedRasterResult {
  format: "png" | "jpeg";
  width: number;
  height: number;
  hasAlpha: boolean;
}

const MAX_DIMENSION_PX = 10000;

/**
 * Strips potentially dangerous elements, attributes, and scriptable URIs from SVG markup.
 */
export function sanitizeSvg(input: string | Buffer): SanitizedSvgResult {
  const raw = (typeof input === "string" ? input : input.toString("utf8")).trim();
  if (!raw || !/<svg[\s>]/i.test(raw) || !/<\/svg>/i.test(raw)) {
    throw new AppError(400, "INVALID_SVG", "Uploaded file is not a valid SVG document.");
  }

  // Strip XML entity declarations (XXE defense)
  if (/<!ENTITY/i.test(raw) || /<!DOCTYPE[^>]*\[/i.test(raw)) {
    throw new AppError(400, "UNSAFE_SVG", "SVG files with custom XML entities are not permitted.");
  }

  let clean = raw
    // Remove dangerous elements & their inner content
    .replace(/<\s*(script|foreignObject|iframe|object|embed|applet|meta|link|base)\b[\s\S]*?>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    // Remove self-closing dangerous tags
    .replace(/<\s*(script|foreignObject|iframe|object|embed|applet|meta|link|base)\b[^>]*\/?\s*>/gi, "")
    // Strip inline event handlers: onclick="...", onload='...', onmouseover=alert(1)
    .replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // Neutralize javascript: / vbscript: / data:text/html URIs in href/xlink:href/src
    .replace(
      /\b(href|xlink:href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"']*\2/gi,
      '$1="#"'
    )
    // Neutralize dangerous CSS expressions / url(javascript:...)
    .replace(/expression\s*\([^)]*\)/gi, "none")
    .replace(/url\s*\(\s*["']?\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^)]*\)/gi, "none");

  if (!/<svg[\s>]/i.test(clean)) {
    throw new AppError(400, "INVALID_SVG", "Sanitized SVG has no root element.");
  }

  const svgTagMatch = clean.match(/<svg\b([^>]*)>/i);
  const attrs = svgTagMatch?.[1] ?? "";

  const widthAttr = attrs.match(/\bwidth\s*=\s*["']([0-9.]+)(?:px)?["']/i);
  const heightAttr = attrs.match(/\bheight\s*=\s*["']([0-9.]+)(?:px)?["']/i);
  let width = widthAttr ? Math.round(Number(widthAttr[1])) : null;
  let height = heightAttr ? Math.round(Number(heightAttr[1])) : null;

  if (!width || !height) {
    const viewBoxMatch = attrs.match(/\bviewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
    if (viewBoxMatch) {
      width = width ?? Math.round(Number(viewBoxMatch[1]));
      height = height ?? Math.round(Number(viewBoxMatch[2]));
    }
  }

  return {
    cleanSvg: clean,
    width: width && Number.isFinite(width) && width > 0 ? width : null,
    height: height && Number.isFinite(height) && height > 0 ? height : null,
  };
}

/**
 * Validates raster artwork using magic-byte inspection via Sharp (no trusting client filenames/MIME alone).
 */
export async function validateRasterArtwork(
  buffer: Buffer,
  declaredMime: string
): Promise<ValidatedRasterResult> {
  if (!buffer || buffer.length < 16) {
    throw new AppError(400, "INVALID_IMAGE", "Uploaded image buffer is empty or corrupted.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: MAX_DIMENSION_PX * MAX_DIMENSION_PX }).metadata();
  } catch {
    throw new AppError(400, "INVALID_IMAGE", "Could not decode image file. Upload a valid PNG or JPG.");
  }

  const format = metadata.format;
  if (format !== "png" && format !== "jpeg") {
    throw new AppError(
      400,
      "UNSUPPORTED_IMAGE_FORMAT",
      `Unsupported image format "${format ?? declaredMime}". Only PNG, JPG, and sanitized SVG are supported.`
    );
  }

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (width <= 0 || height <= 0 || width > MAX_DIMENSION_PX || height > MAX_DIMENSION_PX) {
    throw new AppError(
      400,
      "INVALID_IMAGE_DIMENSIONS",
      `Image dimensions must be between 1px and ${MAX_DIMENSION_PX}px.`
    );
  }

  return {
    format,
    width,
    height,
    hasAlpha: Boolean(metadata.hasAlpha),
  };
}
