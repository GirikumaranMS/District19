"use client";

/**
 * Photorealistic multi-layer garment mockup renderer shared by Custom Studio
 * and Print Placements.
 *
 * Layer stack:
 *  1. Soft contact shadow under the garment
 *  2. Cached colour-tinted garment base (multiply over normalized shade map +
 *     highlight pass so very dark & very light colours keep visible texture,
 *     or direct real photo / safe untinted cutout fallback)
 *  3. Artwork print layer clipped to the garment mask & shade-warped
 *  4. Crisp HTML/SVG overlay above the canvas (mounted ONLY once base image loads)
 *
 * 360° mode delegates to the unified <GarmentViewer360 /> component.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, RefreshCw } from "lucide-react";
import type { GarmentKind, PrintSide } from "@/lib/customizer/config";
import { hexToRgbTuple, isValidHexColor } from "@/lib/customizer/colors";
import {
  getMockupViewConfig,
  getSleevePrintArea,
  resolveRealPhotoUrl,
  type MockupView,
} from "@/lib/customizer/mockups";
import GarmentViewer360 from "@/components/3d/GarmentViewer360";
import type { ViewMode } from "./types";

const GarmentModelViewer = dynamic(() => import("@/components/3d/GarmentModelViewer"), { ssr: false });

export interface GarmentMockupHandle {
  /** Composites the garment + print straight-on for one side and returns a PNG data URL. */
  capture: (side: PrintSide, width?: number) => string | null;
}

interface GarmentMockupProps {
  kind: GarmentKind;
  colorHex: string;
  colorName?: string;
  mode: ViewMode | "side";
  frontCanvas?: HTMLCanvasElement | null;
  backCanvas?: HTMLCanvasElement | null;
  leftSleeveCanvas?: HTMLCanvasElement | null;
  rightSleeveCanvas?: HTMLCanvasElement | null;
  hasFront?: boolean;
  hasBack?: boolean;
  hasLeftSleeve?: boolean;
  hasRightSleeve?: boolean;
  sideSleeve?: "left" | "right";
  controlled360Angle?: number;
  designVersion?: number;
  /** Optional future 3D GLB model URL (Path A). */
  model360Url?: string | null;
  /** "light" for Custom Studio, "dark" for dark showcase. */
  surface?: "light" | "dark";
  apiRef?: React.MutableRefObject<GarmentMockupHandle | null>;
  /** Overlay rendered over the fitted 1:1 mockup square only after base image is loaded. */
  imageOverlay?: React.ReactNode;
  /** Overlay rendered over the full stage container. */
  children?: React.ReactNode;
  className?: string;
}

interface LoadedViewAssets {
  cutout: HTMLImageElement;
  mask: HTMLImageElement | null;
  shade: HTMLImageElement | null;
  shadePixels: Uint8ClampedArray | null;
  shadeSize: number;
  dxField: Float32Array | null;
  dyField: Float32Array | null;
  tintSupported: boolean;
}

type ViewLoadState =
  | { status: "loading" }
  | { status: "ready"; assets: LoadedViewAssets }
  | { status: "error"; failedUrl: string };

const IMAGE_CACHE = new Map<string, Promise<HTMLImageElement>>();

function loadSameOriginImg(src: string): Promise<HTMLImageElement> {
  // Force same-origin relative URL so Canvas2D reads never taint
  const resolvedSrc = src.startsWith("http") ? new URL(src).pathname : src;
  let p = IMAGE_CACHE.get(resolvedSrc);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve(img);
        } else {
          IMAGE_CACHE.delete(resolvedSrc);
          reject(new Error(`Zero-dimension image: ${resolvedSrc}`));
        }
      };
      img.onerror = () => {
        IMAGE_CACHE.delete(resolvedSrc);
        reject(new Error(`Failed to load ${resolvedSrc}`));
      };
      img.src = resolvedSrc;
    });
    IMAGE_CACHE.set(resolvedSrc, p);
  }
  return p;
}

/** Precomputes a normalized Sobel displacement field with willReadFrequently set to avoid Canvas2D warnings. */
function buildDisplacementField(shadeImg: HTMLImageElement, size = 384) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return { shadePixels: null, shadeSize: size, dxField: null, dyField: null };
  }
  ctx.drawImage(shadeImg, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;

  const dxField = new Float32Array(size * size);
  const dyField = new Float32Array(size * size);

  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      const l = data[(y * size + (x - 1)) * 4];
      const r = data[(y * size + (x + 1)) * 4];
      const u = data[((y - 1) * size + x) * 4];
      const d = data[((y + 1) * size + x) * 4];
      dxField[idx] = Math.max(-1, Math.min(1, (r - l) / 48));
      dyField[idx] = Math.max(-1, Math.min(1, (d - u) / 48));
    }
  }
  return { shadePixels: data, shadeSize: size, dxField, dyField };
}

/**
 * Single asset pipeline: loads the required base `cutout` first; optionally loads
 * `mask` and `shade` for realistic multi-layer tinting. If `shade` or displacement
 * computation fails, returns `tintSupported: false` cleanly instead of rejecting.
 */
async function loadViewAssets(kind: GarmentKind, view: MockupView): Promise<LoadedViewAssets> {
  const cfg = getMockupViewConfig(kind, view);
  if (!cfg?.cutout) {
    throw new Error(`Missing cutout configuration for ${kind}:${view}`);
  }

  const cutout = await loadSameOriginImg(cfg.cutout);

  const [maskRes, shadeRes] = await Promise.allSettled([
    loadSameOriginImg(cfg.mask),
    loadSameOriginImg(cfg.shade),
  ]);

  const mask = maskRes.status === "fulfilled" ? maskRes.value : null;
  const shade = shadeRes.status === "fulfilled" ? shadeRes.value : null;

  if (!shade) {
    return {
      cutout,
      mask,
      shade: null,
      shadePixels: null,
      shadeSize: 0,
      dxField: null,
      dyField: null,
      tintSupported: false,
    };
  }

  try {
    const field = buildDisplacementField(shade, 384);
    return {
      cutout,
      mask,
      shade,
      ...field,
      tintSupported: Boolean(field.shadePixels),
    };
  } catch (err) {
    console.warn("[GarmentMockup] Displacement field unavailable, falling back:", err);
    return {
      cutout,
      mask,
      shade,
      shadePixels: null,
      shadeSize: 0,
      dxField: null,
      dyField: null,
      tintSupported: false,
    };
  }
}

function relativeLuminance(r: number, g: number, b: number) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * Builds and returns a cached colour-tinted garment base canvas (1:1 square at `dim x dim`).
 * Never leaves a blank canvas: if tinting fails or hex is invalid or shade is missing,
 * falls back cleanly to drawing the untinted base `cutout`.
 */
function renderTintedBase(
  kind: GarmentKind,
  view: MockupView,
  assets: LoadedViewAssets,
  colorHex: string,
  colorName: string | undefined,
  dim: number,
  cache: Map<string, HTMLCanvasElement>
): { canvas: HTMLCanvasElement; tintFailed: boolean } {
  const realUrl = resolveRealPhotoUrl(kind, view, colorHex, colorName);
  const validHex = isValidHexColor(colorHex);
  const canTint = Boolean(!realUrl && validHex && assets.tintSupported && assets.shade);
  const cacheKey = `${kind}:${view}:${realUrl || (canTint ? colorHex.toLowerCase() : "untinted")}:${dim}`;
  const existing = cache.get(cacheKey);
  if (existing) {
    return { canvas: existing, tintFailed: !realUrl && !canTint };
  }

  const base = document.createElement("canvas");
  base.width = dim;
  base.height = dim;
  const ctx = base.getContext("2d");
  if (!ctx) return { canvas: base, tintFailed: true };

  if (realUrl || !canTint || !assets.shade) {
    ctx.drawImage(assets.cutout, 0, 0, dim, dim);
    cache.set(cacheKey, base);
    return { canvas: base, tintFailed: !realUrl };
  }

  try {
    const [r, g, b] = hexToRgbTuple(colorHex);
    const luma = relativeLuminance(r, g, b);
    const isVeryDark = luma < 0.18;
    const isVeryLight = luma > 0.84;

    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, dim, dim);

    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(assets.shade, 0, 0, dim, dim);
    if (isVeryLight) {
      ctx.globalAlpha = 0.25;
      ctx.drawImage(assets.shade, 0, 0, dim, dim);
      ctx.globalAlpha = 1;
    }

    if (!isVeryLight) {
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = isVeryDark ? 0.08 : luma < 0.45 ? 0.08 : 0.05;
      ctx.drawImage(assets.shade, 0, 0, dim, dim);
    }

    if (isVeryDark) {
      ctx.globalCompositeOperation = "soft-light";
      ctx.globalAlpha = 0.34;
      ctx.drawImage(assets.shade, 0, 0, dim, dim);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(assets.cutout, 0, 0, dim, dim);
    ctx.globalCompositeOperation = "source-over";

    if (cache.size > 24) {
      const first = cache.keys().next().value;
      if (first) cache.delete(first);
    }
    cache.set(cacheKey, base);
    return { canvas: base, tintFailed: false };
  } catch (err) {
    console.warn("[GarmentMockup] Tinting failed, falling back to untinted base:", err);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, dim, dim);
    ctx.drawImage(assets.cutout, 0, 0, dim, dim);
    return { canvas: base, tintFailed: true };
  }
}

function compositeWarpedPrint(
  targetCtx: CanvasRenderingContext2D,
  dim: number,
  kind: GarmentKind,
  side: MockupView,
  assets: LoadedViewAssets,
  artCanvas: HTMLCanvasElement,
  colorHex: string,
  realWhite: boolean,
  workBuffers: { warp: HTMLCanvasElement; src: HTMLCanvasElement },
  sleeveSide: "left" | "right" = "left",
  mirrorCutout = false
) {
  const cfg = getMockupViewConfig(kind, side);
  const pa = side === "side" ? getSleevePrintArea(kind, sleeveSide) : cfg.printArea;
  if (!pa) return;

  const px = Math.round(pa.x * dim);
  const py = Math.round(pa.y * dim);
  const pw = Math.max(2, Math.round(pa.w * dim));
  const ph = Math.max(2, Math.round(pa.h * dim));

  const [fr, fg, fb] = hexToRgbTuple(colorHex);
  const fabricLuma = realWhite ? 0.96 : relativeLuminance(fr, fg, fb);
  const darkFabric = fabricLuma < 0.72;

  if (!assets.dxField || !assets.dyField || !assets.shadePixels || assets.shadeSize <= 0) {
    targetCtx.save();
    targetCtx.globalAlpha = 0.92;
    targetCtx.globalCompositeOperation = darkFabric ? "source-over" : "multiply";
    targetCtx.drawImage(artCanvas, px, py, pw, ph);
    targetCtx.globalAlpha = 1;
    targetCtx.globalCompositeOperation = "destination-in";
    if (mirrorCutout) {
      targetCtx.translate(dim, 0);
      targetCtx.scale(-1, 1);
    }
    targetCtx.drawImage(assets.cutout, 0, 0, dim, dim);
    targetCtx.restore();
    return;
  }

  const srcCanvas = workBuffers.src;
  if (srcCanvas.width !== pw || srcCanvas.height !== ph) {
    srcCanvas.width = pw;
    srcCanvas.height = ph;
  }
  const sCtx = srcCanvas.getContext("2d", { willReadFrequently: true })!;
  sCtx.clearRect(0, 0, pw, ph);
  sCtx.imageSmoothingEnabled = true;
  sCtx.imageSmoothingQuality = "high";
  sCtx.drawImage(artCanvas, 0, 0, pw, ph);

  const srcData = sCtx.getImageData(0, 0, pw, ph);
  const warpCanvas = workBuffers.warp;
  if (warpCanvas.width !== pw || warpCanvas.height !== ph) {
    warpCanvas.width = pw;
    warpCanvas.height = ph;
  }
  const wCtx = warpCanvas.getContext("2d", { willReadFrequently: true })!;
  const dstData = wCtx.createImageData(pw, ph);

  const sp = srcData.data;
  const dp = dstData.data;
  const { dxField, dyField, shadePixels, shadeSize } = assets;
  const warpStrength = Math.max(1.2, pw * 0.009);

  for (let y = 0; y < ph; y++) {
    const normY = pa.y + (y / ph) * pa.h;
    const syShade = Math.min(shadeSize - 1, Math.max(0, Math.round(normY * (shadeSize - 1))));
    for (let x = 0; x < pw; x++) {
      const normX = pa.x + (x / pw) * pa.w;
      const sxShade = Math.min(shadeSize - 1, Math.max(0, Math.round(normX * (shadeSize - 1))));
      const fIdx = syShade * shadeSize + sxShade;

      const ox = Math.min(pw - 1, Math.max(0, Math.round(x + dxField[fIdx] * warpStrength)));
      const oy = Math.min(ph - 1, Math.max(0, Math.round(y + dyField[fIdx] * warpStrength)));

      const sOff = (oy * pw + ox) * 4;
      const a = sp[sOff + 3];
      if (a === 0) continue;

      const dOff = (y * pw + x) * 4;
      const shadeVal = shadePixels[fIdx * 4] / 255;
      const shadeFactor = darkFabric ? 0.76 + 0.24 * shadeVal : 0.88 + 0.12 * shadeVal;

      dp[dOff] = Math.min(255, Math.round(sp[sOff] * shadeFactor));
      dp[dOff + 1] = Math.min(255, Math.round(sp[sOff + 1] * shadeFactor));
      dp[dOff + 2] = Math.min(255, Math.round(sp[sOff + 2] * shadeFactor));
      dp[dOff + 3] = a;
    }
  }
  wCtx.putImageData(dstData, 0, 0);

  targetCtx.save();
  targetCtx.globalAlpha = 0.92;
  targetCtx.globalCompositeOperation = darkFabric ? "source-over" : "multiply";
  if ("filter" in targetCtx) {
    targetCtx.filter = "blur(0.35px)";
  }
  targetCtx.drawImage(warpCanvas, px, py, pw, ph);
  if ("filter" in targetCtx) {
    targetCtx.filter = "none";
  }

  targetCtx.globalAlpha = 1;
  targetCtx.globalCompositeOperation = "destination-in";
  if (mirrorCutout) {
    targetCtx.translate(dim, 0);
    targetCtx.scale(-1, 1);
  }
  targetCtx.drawImage(assets.cutout, 0, 0, dim, dim);
  targetCtx.restore();
}

export default function GarmentMockup({
  kind,
  colorHex,
  colorName,
  mode,
  frontCanvas = null,
  backCanvas = null,
  leftSleeveCanvas = null,
  rightSleeveCanvas = null,
  hasFront = false,
  hasBack = false,
  hasLeftSleeve = false,
  hasRightSleeve = false,
  sideSleeve = "left",
  controlled360Angle,
  designVersion = 0,
  model360Url = null,
  surface = "light",
  apiRef,
  imageOverlay,
  children,
  className,
}: GarmentMockupProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const workRef = useRef<{
    comp: HTMLCanvasElement | null;
    printComp: HTMLCanvasElement | null;
    warp: HTMLCanvasElement | null;
    src: HTMLCanvasElement | null;
  }>({ comp: null, printComp: null, warp: null, src: null });

  const [viewStates, setViewStates] = useState<Record<string, ViewLoadState>>({});
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [retryToken, setRetryToken] = useState(0);
  const [tintNotice, setTintNotice] = useState<string | null>(null);

  const loadSingleView = useCallback((targetKind: GarmentKind, view: MockupView, forceClear = false) => {
    const key = `${targetKind}:${view}`;
    if (forceClear) {
      const cfg = getMockupViewConfig(targetKind, view);
      if (cfg?.cutout) IMAGE_CACHE.delete(cfg.cutout);
      if (cfg?.mask) IMAGE_CACHE.delete(cfg.mask);
      if (cfg?.shade) IMAGE_CACHE.delete(cfg.shade);
    }

    setViewStates((prev) => {
      if (!forceClear && prev[key]?.status === "ready") return prev;
      return { ...prev, [key]: { status: "loading" } };
    });

    return loadViewAssets(targetKind, view)
      .then((assets) => {
        setViewStates((prev) => ({ ...prev, [key]: { status: "ready", assets } }));
      })
      .catch((err) => {
        const failedUrl = getMockupViewConfig(targetKind, view)?.cutout || `${targetKind}:${view}`;
        console.error(`[GarmentMockup] Failed to load base image (${failedUrl}):`, err);
        setViewStates((prev) => ({ ...prev, [key]: { status: "error", failedUrl } }));
      });
  }, []);

  useEffect(() => {
    const firstView: MockupView = mode === "back" ? "back" : mode === "side" ? "side" : "front";
    const others = (["front", "back", "side"] as MockupView[]).filter((v) => v !== firstView);

    void loadSingleView(kind, firstView);

    const timer = window.setTimeout(() => {
      for (const v of others) {
        void loadSingleView(kind, v);
      }
    }, 80);

    return () => {
      window.clearTimeout(timer);
    };
  }, [kind, mode, retryToken, loadSingleView]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w > 0 && h > 0) {
        setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const getWorkCanvases = () => {
    const w = workRef.current;
    if (!w.comp) w.comp = document.createElement("canvas");
    if (!w.printComp) w.printComp = document.createElement("canvas");
    if (!w.warp) w.warp = document.createElement("canvas");
    if (!w.src) w.src = document.createElement("canvas");
    return {
      comp: w.comp,
      printComp: w.printComp,
      warp: w.warp,
      src: w.src,
    };
  };

  /** Single unified render path used by Static Front/Back/Side, 360°, and PNG Capture. */
  const renderSingleView = useCallback(
    (view: MockupView, dim: number, mirrorX = false): HTMLCanvasElement | null => {
      const state = viewStates[`${kind}:${view}`];
      if (!state || state.status !== "ready") return null;
      const assets = state.assets;

      const { comp, printComp, warp, src } = getWorkCanvases();
      if (comp.width !== dim || comp.height !== dim) {
        comp.width = dim;
        comp.height = dim;
      }
      const ctx = comp.getContext("2d");
      if (!ctx) return null;
      ctx.clearRect(0, 0, dim, dim);

      const { canvas: base, tintFailed } = renderTintedBase(
        kind,
        view,
        assets,
        colorHex,
        colorName,
        dim,
        baseCacheRef.current
      );
      if (tintFailed) {
        setTintNotice("Tint unavailable — showing base garment.");
      } else {
        setTintNotice((prev) => (prev ? null : prev));
      }

      ctx.save();
      if (mirrorX) {
        ctx.translate(dim, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(base, 0, 0, dim, dim);
      ctx.restore();

      const resolvedSleeveSide: "left" | "right" = mirrorX ? "right" : "left";
      const art =
        view === "front" && hasFront && frontCanvas
          ? frontCanvas
          : view === "back" && hasBack && backCanvas
            ? backCanvas
            : view === "side" && resolvedSleeveSide === "left" && hasLeftSleeve && leftSleeveCanvas
              ? leftSleeveCanvas
              : view === "side" && resolvedSleeveSide === "right" && hasRightSleeve && rightSleeveCanvas
                ? rightSleeveCanvas
                : null;
      if (art) {
        if (printComp.width !== dim || printComp.height !== dim) {
          printComp.width = dim;
          printComp.height = dim;
        }
        const pCtx = printComp.getContext("2d")!;
        pCtx.clearRect(0, 0, dim, dim);
        const realWhite = Boolean(resolveRealPhotoUrl(kind, view, colorHex, colorName));
        compositeWarpedPrint(
          pCtx,
          dim,
          kind,
          view,
          assets,
          art,
          colorHex,
          realWhite,
          { warp, src },
          resolvedSleeveSide,
          mirrorX
        );
        ctx.drawImage(printComp, 0, 0, dim, dim);
      }
      return comp;
    },
    [
      viewStates,
      kind,
      colorHex,
      colorName,
      hasFront,
      hasBack,
      hasLeftSleeve,
      hasRightSleeve,
      frontCanvas,
      backCanvas,
      leftSleeveCanvas,
      rightSleeveCanvas,
    ]
  );

  // Draw static 2D canvas for Front / Back / Side modes
  const drawStaticView = useCallback(() => {
    if (mode === "360" || size.w <= 0 || size.h <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.round(size.w * dpr));
    const ch = Math.max(1, Math.round(size.h * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cw, ch);

    const view: MockupView = mode === "back" ? "back" : mode === "side" ? "side" : "front";
    const squareDim = Math.min(cw, ch);
    const rendered = renderSingleView(view, squareDim, view === "side" && sideSleeve === "right");
    if (!rendered) return;

    const offsetX = Math.round((cw - squareDim) / 2);
    const offsetY = Math.round((ch - squareDim) / 2);

    // Layer 1: Soft floor shadow
    const gb = getMockupViewConfig(kind, view).garmentBounds;
    const shadowCx = offsetX + (gb.x + gb.w / 2) * squareDim;
    const shadowCy = offsetY + (gb.y + gb.h + 0.018) * squareDim;
    const shadowRx = Math.max(20, gb.w * 0.42 * squareDim);
    const shadowRy = Math.max(6, squareDim * 0.022);

    ctx.save();
    const grad = ctx.createRadialGradient(shadowCx, shadowCy, 2, shadowCx, shadowCy, shadowRx);
    if (surface === "dark") {
      grad.addColorStop(0, "rgba(0, 0, 0, 0.72)");
      grad.addColorStop(0.65, "rgba(0, 0, 0, 0.28)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    } else {
      grad.addColorStop(0, "rgba(0, 0, 0, 0.14)");
      grad.addColorStop(0.6, "rgba(0, 0, 0, 0.05)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    }
    ctx.translate(shadowCx, shadowCy);
    ctx.scale(1, shadowRy / shadowRx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, shadowRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.drawImage(rendered, offsetX, offsetY, squareDim, squareDim);
  }, [size, mode, kind, surface, sideSleeve, renderSingleView]);

  useEffect(() => {
    const id = requestAnimationFrame(drawStaticView);
    return () => cancelAnimationFrame(id);
  }, [drawStaticView, designVersion]);

  // Expose PNG export for Cart / Order previews
  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      capture: (side: PrintSide, width = 600) => {
        const st = viewStates[`${kind}:${side}`];
        if (!st || st.status !== "ready") return null;
        try {
          const out = document.createElement("canvas");
          out.width = width;
          out.height = width;
          const ctx = out.getContext("2d")!;
          ctx.fillStyle = surface === "dark" ? "#0F0F0F" : "#F0F1F3";
          ctx.fillRect(0, 0, width, width);

          const gb = getMockupViewConfig(kind, side).garmentBounds;
          const cx = (gb.x + gb.w / 2) * width;
          const cy = (gb.y + gb.h + 0.015) * width;
          const rx = gb.w * 0.4 * width;
          const ry = width * 0.02;
          ctx.save();
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
          g.addColorStop(0, "rgba(0,0,0,0.14)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.translate(cx, cy);
          ctx.scale(1, ry / rx);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          const rendered = renderSingleView(side, width, false);
          if (rendered) ctx.drawImage(rendered, 0, 0, width, width);
          return out.toDataURL("image/png");
        } catch {
          return null;
        }
      },
    };
    return () => {
      if (apiRef) apiRef.current = null;
    };
  }, [apiRef, viewStates, kind, surface, renderSingleView]);

  const activeViewKey: MockupView =
    mode === "back" ? "back" : mode === "side" ? "side" : "front";
  const activeState = viewStates[`${kind}:${activeViewKey}`] ?? { status: "loading" as const };
  const isReady = activeState.status === "ready" && size.w > 0 && size.h > 0;
  const isError = activeState.status === "error";

  // Fitted 1:1 image rect derived strictly from measured container + loaded image aspect ratio
  const imgAspect =
    activeState.status === "ready" && activeState.assets.cutout.naturalHeight > 0
      ? activeState.assets.cutout.naturalWidth / activeState.assets.cutout.naturalHeight
      : 1;
  const containerAspect = size.h > 0 ? size.w / size.h : 1;
  let fittedW = Math.min(size.w, size.h);
  let fittedH = fittedW;
  if (containerAspect > imgAspect) {
    fittedH = size.h;
    fittedW = fittedH * imgAspect;
  } else if (size.w > 0) {
    fittedW = size.w;
    fittedH = fittedW / imgAspect;
  }
  const squareLeft = Math.max(0, (size.w - fittedW) / 2);
  const squareTop = Math.max(0, (size.h - fittedH) / 2);

  return (
    <div ref={containerRef} className={`relative w-full h-full select-none ${className ?? ""}`}>
      {model360Url ? (
        <>
          <GarmentModelViewer
            modelUrl={model360Url}
            colorHex={colorHex}
            angle={mode === "back" ? 180 : mode === "side" ? (sideSleeve === "right" ? 270 : 90) : mode === "360" ? controlled360Angle : 0}
            autoRotate={mode === "360" && controlled360Angle === undefined}
            designVersion={designVersion}
            surface={surface}
            art={{
              front: hasFront ? frontCanvas : null,
              back: hasBack ? backCanvas : null,
              leftSleeve: hasLeftSleeve ? leftSleeveCanvas : null,
              rightSleeve: hasRightSleeve ? rightSleeveCanvas : null,
              frontBounds: getMockupViewConfig(kind, "front").garmentBounds,
              backBounds: getMockupViewConfig(kind, "back").garmentBounds,
              sideBounds: getMockupViewConfig(kind, "side").garmentBounds,
            }}
          />
          {imageOverlay && size.w > 10 && size.h > 10 && (
            <div
              className="absolute pointer-events-none"
              style={{ left: `${squareLeft}px`, top: `${squareTop}px`, width: `${fittedW}px`, height: `${fittedH}px` }}
            >
              {imageOverlay}
            </div>
          )}
          {children}
        </>
      ) : mode === "360" ? (
        isError ? (
          <div className="absolute inset-4 rounded-2xl border border-neutral-300 bg-white/95 flex flex-col items-center justify-center p-6 text-center gap-3 z-20">
            <AlertCircle className="w-7 h-7 text-red-500" />
            <p className="text-xs font-bold text-neutral-900">Preview unavailable for this view</p>
            <button
              type="button"
              onClick={() => {
                void loadSingleView(kind, "front", true);
                setRetryToken((t) => t + 1);
              }}
              className="min-h-[44px] px-4 py-2 rounded-full bg-black text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        ) : !viewStates[`${kind}:front`] || viewStates[`${kind}:front`]?.status === "loading" ? (
          <div
            aria-label="Loading 360 garment preview"
            className="absolute inset-6 rounded-2xl bg-neutral-300/70 animate-pulse flex items-center justify-center"
          >
            <span className="text-[11px] font-mono uppercase tracking-widest text-neutral-600">
              Loading 360° preview…
            </span>
          </div>
        ) : (
          <GarmentViewer360
            source={{
              kind: "cutout",
              renderView: renderSingleView,
              designVersion,
              garmentKey: kind,
              colorKey: colorHex,
              surface,
              alt: `360 degree ${kind} mockup in ${colorName || colorHex}. Drag or swipe to rotate.`,
            }}
            controlledAngle={controlled360Angle}
            model360Url={model360Url}
            surface={surface}
            showHud
            defaultAutoSpin={controlled360Angle === undefined}
          />
        )
      ) : (
        <>
          {!isReady && !isError && (
            <div
              aria-label="Loading garment preview"
              className={`absolute inset-4 rounded-2xl animate-pulse flex flex-col items-center justify-center gap-2 ${
                surface === "dark" ? "bg-neutral-800/70" : "bg-neutral-300/70"
              }`}
            >
              <span
                className={`text-[11px] font-mono uppercase tracking-widest ${
                  surface === "dark" ? "text-neutral-300" : "text-neutral-600"
                }`}
              >
                Loading garment…
              </span>
            </div>
          )}

          {isError && (
            <div
              role="alert"
              className={`absolute inset-4 rounded-2xl border flex flex-col items-center justify-center p-6 text-center gap-3 z-20 ${
                surface === "dark"
                  ? "border-white/15 bg-[#141414] text-neutral-100"
                  : "border-neutral-300 bg-white/95 text-neutral-900"
              }`}
            >
              <AlertCircle className="w-7 h-7 text-red-500" />
              <p className="text-xs font-bold">Preview unavailable for this view</p>
              <button
                type="button"
                onClick={() => {
                  void loadSingleView(kind, activeViewKey, true);
                  setRetryToken((t) => t + 1);
                }}
                className="min-h-[44px] px-4 py-2 rounded-full bg-black text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-neutral-800"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>
          )}

          <div
            className="absolute inset-0"
            role="img"
            aria-label={`${colorName || colorHex} ${kind} ${activeViewKey} view mockup`}
          >
            <canvas
              ref={canvasRef}
              className={`w-full h-full block transition-opacity duration-200 ${isReady ? "opacity-100" : "opacity-0"}`}
            />
          </div>

          {tintNotice && isReady && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 bg-black/75 text-white text-[10px] font-mono px-2.5 py-1 rounded-full whitespace-nowrap">
              {tintNotice}
            </div>
          )}

          {/* Render print-area & handles strictly after base garment image is loaded and measured */}
          {imageOverlay && isReady && fittedW > 10 && fittedH > 10 && (
            <div
              className="absolute pointer-events-none"
              style={{
                left: `${squareLeft}px`,
                top: `${squareTop}px`,
                width: `${fittedW}px`,
                height: `${fittedH}px`,
              }}
            >
              {imageOverlay}
            </div>
          )}

          {children}
        </>
      )}
    </div>
  );
}
