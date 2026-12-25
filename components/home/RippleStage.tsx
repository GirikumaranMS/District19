"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

export interface NormalizedBBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RippleConfig {
  /** Gradient UV displacement amplitude (~0.015–0.025). */
  strength: number;
  /** Per-step wave energy damping (~0.974–0.985; settles within ~2.3–3s). */
  damping: number;
  /** Normalized Gaussian impulse radius (~0.04 = 4% of stage width). */
  radius: number;
  /** Maximum impulse injected per pointer event. */
  impulseCap: number;
  /** Subtle +/- fold highlight & shadow intensity (~0.05 = +/-5%). */
  lightIntensity: number;
  /** Base square height-field simulation size (~256; halves to 128 on slow frames). */
  simSize: number;
}

export const DEFAULT_RIPPLE_CONFIG: RippleConfig = {
  strength: 0.02,
  damping: 0.982,
  radius: 0.04,
  impulseCap: 0.45,
  lightIntensity: 0.05,
  simSize: 256,
};

export interface RippleStageProps {
  bitmap: ImageBitmap | HTMLImageElement | null;
  sourceSize: number;
  garmentBBox: NormalizedBBox;
  reducedMotion: boolean;
  frameIdx: number;
  rippleConfig?: Partial<RippleConfig>;
  ariaLabel?: string;
  onDrawSuccess?: (frameIdx: number) => void;
  onTelemetry?: (info: {
    mode: "webgl2" | "2d";
    simSize: number;
    energy: number;
    active: boolean;
    disabledReason?: string;
  }) => void;
}

const VERT_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const SIM_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uState;
uniform vec2 uTexel;
uniform float uDamping;
uniform float uAspect;
uniform float uHasImpulse;
uniform vec2 uImpulsePos;
uniform float uImpulseAmp;
uniform float uRadius;
out vec4 fragColor;

void main() {
  vec4 curr = texture(uState, vUv);
  float u = texture(uState, vUv + vec2(0.0, uTexel.y)).r;
  float d = texture(uState, vUv - vec2(0.0, uTexel.y)).r;
  float l = texture(uState, vUv - vec2(uTexel.x, 0.0)).r;
  float r = texture(uState, vUv + vec2(uTexel.x, 0.0)).r;

  float avg = 0.25 * (u + d + l + r);
  float nextH = (avg * 2.0 - curr.g) * uDamping;

  if (uHasImpulse > 0.5) {
    vec2 diff = (vUv - uImpulsePos) * vec2(uAspect, 1.0);
    float dist2 = dot(diff, diff);
    nextH += uImpulseAmp * exp(-dist2 / max(1e-5, uRadius * uRadius));
  }

  fragColor = vec4(clamp(nextH, -1.0, 1.0), curr.r, 0.0, 1.0);
}`;

const DISPLAY_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uFrameTex;
uniform sampler2D uHeightTex;
uniform vec2 uFitScale;
uniform vec2 uSimTexel;
uniform float uStrength;
uniform float uLightIntensity;
uniform float uEnvelope;
out vec4 fragColor;

void main() {
  vec2 texUv = (vUv - 0.5) / max(uFitScale, vec2(1e-4)) + 0.5;
  if (texUv.x < 0.0 || texUv.x > 1.0 || texUv.y < 0.0 || texUv.y > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  float hL = texture(uHeightTex, vUv - vec2(uSimTexel.x, 0.0)).r;
  float hR = texture(uHeightTex, vUv + vec2(uSimTexel.x, 0.0)).r;
  float hD = texture(uHeightTex, vUv - vec2(0.0, uSimTexel.y)).r;
  float hU = texture(uHeightTex, vUv + vec2(0.0, uSimTexel.y)).r;

  vec2 grad = vec2(hR - hL, hU - hD);
  vec2 dispUv = texUv + grad * (uStrength * uEnvelope);

  if (dispUv.x < 0.0 || dispUv.x > 1.0 || dispUv.y < 0.0 || dispUv.y > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  vec4 texel = texture(uFrameTex, dispUv);
  if (texel.a <= 0.01) {
    fragColor = vec4(0.0);
    return;
  }

  float shade = clamp(1.0 + (grad.x + grad.y) * uLightIntensity * uEnvelope * 6.0, 0.94, 1.06);
  fragColor = vec4(texel.rgb * shade, texel.a);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function linkProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

export function isPointInsideGarmentBBox(
  px: number,
  py: number,
  bbox: NormalizedBBox
): boolean {
  return (
    px >= bbox.x &&
    px <= bbox.x + bbox.w &&
    py >= bbox.y &&
    py <= bbox.y + bbox.h
  );
}

const ENERGY_SETTLE_THRESHOLD = 0.0025;
const PERF_SAMPLE_WINDOW = 30;
const PERF_SLOW_THRESHOLD_MS = 12;

export function RippleStage({
  bitmap,
  sourceSize,
  garmentBBox,
  reducedMotion,
  frameIdx,
  rippleConfig: partialConfig,
  onDrawSuccess,
  onTelemetry,
}: RippleStageProps) {
  const cfg = useMemo<RippleConfig>(
    () => ({ ...DEFAULT_RIPPLE_CONFIG, ...(partialConfig || {}) }),
    [partialConfig]
  );

  const hostRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const canvas2dRef = useRef<HTMLCanvasElement>(null);

  const [use2dFallback, setUse2dFallback] = useState<boolean>(reducedMotion);
  const [simSize, setSimSize] = useState<number>(cfg.simSize);
  const [hasDrawnOnce, setHasDrawnOnce] = useState<boolean>(false);
  const [simActive, setSimActive] = useState<boolean>(false);

  const bitmapRef = useRef(bitmap);
  bitmapRef.current = bitmap;
  const frameIdxRef = useRef(frameIdx);
  frameIdxRef.current = frameIdx;
  const sourceSizeRef = useRef(sourceSize);
  sourceSizeRef.current = sourceSize;
  const onDrawRef = useRef(onDrawSuccess);
  onDrawRef.current = onDrawSuccess;
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  // Shared mutable simulation triggers
  const energyRef = useRef<number>(0);
  const pendingImpulseRef = useRef<{ u: number; v: number; amp: number } | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const isVisibleRef = useRef<boolean>(true);
  const isTabHiddenRef = useRef<boolean>(false);
  const redrawGlNeededRef = useRef<boolean>(true);
  const uploadFrameNeededRef = useRef<boolean>(true);
  const kickGlRafRef = useRef<() => void>(() => {});

  // Sync reducedMotion -> fallback cleanly
  useEffect(() => {
    if (reducedMotion) {
      setUse2dFallback(true);
      energyRef.current = 0;
      setSimActive(false);
    }
  }, [reducedMotion]);

  // ---------------------------------------------------------------------------
  // PATH 1: WebGL2 Ping-Pong Wave Simulation & Textured Garment Quad
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (use2dFallback) return;
    const host = hostRef.current;
    const canvas = glCanvasRef.current;
    if (!host || !canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });

    if (!gl) {
      onTelemetryRef.current?.({
        mode: "2d",
        simSize: 0,
        energy: 0,
        active: false,
        disabledReason: "webgl2-unavailable",
      });
      setUse2dFallback(true);
      return;
    }

    // Require renderable half-float (or float) targets for ping-pong FBOs
    const extHalf = gl.getExtension("EXT_color_buffer_half_float");
    const extFloat = gl.getExtension("EXT_color_buffer_float");
    gl.getExtension("OES_texture_half_float_linear");

    const useHalf = Boolean(extHalf || extFloat);
    if (!useHalf) {
      onTelemetryRef.current?.({
        mode: "2d",
        simSize: 0,
        energy: 0,
        active: false,
        disabledReason: "half-float-unavailable",
      });
      setUse2dFallback(true);
      return;
    }

    const simProg = linkProgram(gl, VERT_SRC, SIM_FRAG_SRC);
    const dispProg = linkProgram(gl, VERT_SRC, DISPLAY_FRAG_SRC);
    if (!simProg || !dispProg) {
      setUse2dFallback(true);
      return;
    }

    let disposed = false;
    let contextLost = false;
    let raf = 0;
    let stageW = 1;
    let stageH = 1;
    let dpr = 1;
    let readIdx = 0;
    let slowWindowSum = 0;
    let slowWindowCount = 0;
    let currentSimW = simSize;
    let currentSimH = simSize;

    // Fullscreen quad VAO
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const simPosLoc = gl.getAttribLocation(simProg, "aPos");
    gl.enableVertexAttribArray(simPosLoc);
    gl.vertexAttribPointer(simPosLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Frame texture (CLAMP_TO_EDGE + LINEAR)
    const frameTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, frameTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 0])
    );
    let hasUploadedFrame = false;

    const createSimTarget = (tw: number, th: number) => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, tw, th, 0, gl.RGBA, gl.HALF_FLOAT, null);

      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { tex, fbo, complete: status === gl.FRAMEBUFFER_COMPLETE };
    };

    const targets = [
      createSimTarget(currentSimW, currentSimH),
      createSimTarget(currentSimW, currentSimH),
    ];

    if (!targets[0].complete || !targets[1].complete) {
      setUse2dFallback(true);
      return () => {
        disposed = true;
      };
    }

    const clearSimTargets = () => {
      for (const t of targets) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    clearSimTargets();

    const uploadCurrentBitmap = () => {
      const bm = bitmapRef.current;
      if (!bm) return false;
      const bw = bm instanceof HTMLImageElement ? bm.naturalWidth : bm.width;
      if (!bw || bw <= 0) return false;

      gl.bindTexture(gl.TEXTURE_2D, frameTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bm);
      hasUploadedFrame = true;
      uploadFrameNeededRef.current = false;
      return true;
    };

    const stepSimulation = (impulse: { u: number; v: number; amp: number } | null) => {
      const writeIdx = 1 - readIdx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[writeIdx].fbo);
      gl.viewport(0, 0, currentSimW, currentSimH);
      gl.useProgram(simProg);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, targets[readIdx].tex);
      gl.uniform1i(gl.getUniformLocation(simProg, "uState"), 0);
      gl.uniform2f(gl.getUniformLocation(simProg, "uTexel"), 1 / currentSimW, 1 / currentSimH);
      gl.uniform1f(gl.getUniformLocation(simProg, "uDamping"), cfg.damping);
      gl.uniform1f(gl.getUniformLocation(simProg, "uAspect"), stageW / Math.max(1, stageH));
      gl.uniform1f(gl.getUniformLocation(simProg, "uHasImpulse"), impulse ? 1 : 0);
      gl.uniform2f(
        gl.getUniformLocation(simProg, "uImpulsePos"),
        impulse ? impulse.u : 0.5,
        impulse ? impulse.v : 0.5
      );
      gl.uniform1f(gl.getUniformLocation(simProg, "uImpulseAmp"), impulse ? impulse.amp : 0);
      gl.uniform1f(gl.getUniformLocation(simProg, "uRadius"), cfg.radius);

      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      readIdx = writeIdx;
    };

    const drawFinal = (envelope: number) => {
      if (uploadFrameNeededRef.current) {
        uploadCurrentBitmap();
      }
      if (!hasUploadedFrame) return;

      const pxW = canvas.width;
      const pxH = canvas.height;
      if (pxW <= 0 || pxH <= 0) return;

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, pxW, pxH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const maxDisplayPx = sourceSizeRef.current * 1.2;
      const drawSide = Math.min(stageW, stageH, maxDisplayPx);
      const fitX = drawSide / Math.max(1, stageW);
      const fitY = drawSide / Math.max(1, stageH);

      gl.useProgram(dispProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, frameTex);
      gl.uniform1i(gl.getUniformLocation(dispProg, "uFrameTex"), 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, targets[readIdx].tex);
      gl.uniform1i(gl.getUniformLocation(dispProg, "uHeightTex"), 1);

      gl.uniform2f(gl.getUniformLocation(dispProg, "uFitScale"), fitX, fitY);
      gl.uniform2f(gl.getUniformLocation(dispProg, "uSimTexel"), 1 / currentSimW, 1 / currentSimH);
      gl.uniform1f(gl.getUniformLocation(dispProg, "uStrength"), cfg.strength);
      gl.uniform1f(gl.getUniformLocation(dispProg, "uLightIntensity"), cfg.lightIntensity);
      gl.uniform1f(gl.getUniformLocation(dispProg, "uEnvelope"), envelope);

      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindVertexArray(null);

      setHasDrawnOnce(true);
      onDrawRef.current?.(frameIdxRef.current);
    };

    let lastTickMs = 0;
    let lastImpulseMs = 0;

    const tick = () => {
      raf = 0;
      if (disposed || contextLost || !isVisibleRef.current || isTabHiddenRef.current) {
        lastTickMs = 0;
        return;
      }

      const workStart = performance.now();
      const dtSeconds =
        lastTickMs > 0 ? Math.min(0.1, Math.max(0.004, (workStart - lastTickMs) / 1000)) : 1 / 60;
      lastTickMs = workStart;

      const imp = pendingImpulseRef.current;
      pendingImpulseRef.current = null;

      if (imp) {
        lastImpulseMs = workStart;
        energyRef.current = Math.min(1, Math.max(energyRef.current, Math.abs(imp.amp) * 2.5));
      }

      const hasEnergy = energyRef.current >= ENERGY_SETTLE_THRESHOLD || Boolean(imp);

      if (hasEnergy) {
        setSimActive(true);
        stepSimulation(imp);
        // Frame-rate independent energy decay so waves settle within ~2.3s on both 30fps SwiftShader and 120Hz displays
        energyRef.current *= Math.exp(-2.6 * dtSeconds);
        if (lastImpulseMs > 0 && workStart - lastImpulseMs >= 2500) {
          energyRef.current = 0;
        }
        const env = Math.min(1, energyRef.current / 0.04);
        drawFinal(env);

        const elapsedMs = performance.now() - workStart;
        slowWindowSum += elapsedMs;
        slowWindowCount++;

        if (slowWindowCount >= PERF_SAMPLE_WINDOW) {
          const avg = slowWindowSum / slowWindowCount;
          slowWindowSum = 0;
          slowWindowCount = 0;
          if (avg > PERF_SLOW_THRESHOLD_MS) {
            if (currentSimW > 128) {
              setSimSize(128);
            } else {
              onTelemetryRef.current?.({
                mode: "2d",
                simSize: 128,
                energy: 0,
                active: false,
                disabledReason: "perf-downgrade",
              });
              setUse2dFallback(true);
              return;
            }
          }
        }

        if (energyRef.current < ENERGY_SETTLE_THRESHOLD) {
          // Settle cleanly back to exact static frame and stop GPU work
          energyRef.current = 0;
          clearSimTargets();
          drawFinal(0);
          setSimActive(false);
          onTelemetryRef.current?.({
            mode: "webgl2",
            simSize: currentSimW,
            energy: 0,
            active: false,
          });
          return;
        }

        onTelemetryRef.current?.({
          mode: "webgl2",
          simSize: currentSimW,
          energy: energyRef.current,
          active: true,
        });
        raf = requestAnimationFrame(tick);
      } else if (redrawGlNeededRef.current || uploadFrameNeededRef.current) {
        redrawGlNeededRef.current = false;
        drawFinal(0);
        setSimActive(false);
        onTelemetryRef.current?.({
          mode: "webgl2",
          simSize: currentSimW,
          energy: 0,
          active: false,
        });
      }
    };

    const kick = () => {
      if (!raf && !disposed && !contextLost && isVisibleRef.current && !isTabHiddenRef.current) {
        raf = requestAnimationFrame(tick);
      }
    };
    kickGlRafRef.current = kick;

    const handleResize = () => {
      const box = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      stageW = Math.max(1, box.width);
      stageH = Math.max(1, box.height);
      const pxW = Math.max(1, Math.round(stageW * dpr));
      const pxH = Math.max(1, Math.round(stageH * dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }
      currentSimW = simSize;
      currentSimH = Math.max(64, Math.round((simSize * stageH) / Math.max(1, stageW)));
      redrawGlNeededRef.current = true;
      kick();
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      onTelemetryRef.current?.({
        mode: "2d",
        simSize: 0,
        energy: 0,
        active: false,
        disabledReason: "webglcontextlost",
      });
      setUse2dFallback(true);
    };

    canvas.addEventListener("webglcontextlost", handleContextLost);

    const ro = new ResizeObserver(handleResize);
    ro.observe(host);

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = Boolean(entry?.isIntersecting);
        if (isVisibleRef.current) {
          redrawGlNeededRef.current = true;
          kick();
        } else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { rootMargin: "100% 0px 100% 0px" }
    );
    io.observe(host);

    const onVisibilityChange = () => {
      isTabHiddenRef.current = document.hidden;
      if (!document.hidden && isVisibleRef.current) {
        redrawGlNeededRef.current = true;
        kick();
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    handleResize();

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      for (const t of targets) {
        gl.deleteFramebuffer(t.fbo);
        gl.deleteTexture(t.tex);
      }
      gl.deleteTexture(frameTex);
      gl.deleteBuffer(vbo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(simProg);
      gl.deleteProgram(dispProg);
    };
  }, [use2dFallback, simSize, cfg.damping, cfg.strength, cfg.lightIntensity, cfg.radius]);

  // Trigger texture upload whenever scroll frame bitmap changes
  useEffect(() => {
    if (!bitmap) return;
    uploadFrameNeededRef.current = true;
    redrawGlNeededRef.current = true;
    kickGlRafRef.current();
  }, [bitmap, frameIdx]);

  // ---------------------------------------------------------------------------
  // PATH 2: Plain 2D Canvas Fallback (Reduced Motion / No WebGL2 / Slow GPU)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!use2dFallback) return;
    const host = hostRef.current;
    const canvas = canvas2dRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw2d = () => {
      const bm = bitmapRef.current;
      if (!bm) return;
      const bw = bm instanceof HTMLImageElement ? bm.naturalWidth : bm.width;
      if (!bw || bw <= 0) return;

      const box = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, box.width);
      const h = Math.max(1, box.height);
      const pxW = Math.max(1, Math.round(w * dpr));
      const pxH = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const maxDisplayPx = sourceSizeRef.current * 1.2;
      const drawSide = Math.min(w, h, maxDisplayPx);
      const ox = (w - drawSide) / 2;
      const oy = (h - drawSide) / 2;

      ctx.drawImage(bm, ox, oy, drawSide, drawSide);
      setHasDrawnOnce(true);
      onDrawRef.current?.(frameIdxRef.current);
      onTelemetryRef.current?.({
        mode: "2d",
        simSize: 0,
        energy: 0,
        active: false,
      });
    };

    const ro = new ResizeObserver(draw2d);
    ro.observe(host);
    draw2d();
    return () => ro.disconnect();
  }, [use2dFallback, bitmap, frameIdx]);

  // Pointer handler on host (triggers ripple ONLY inside normalized garmentBBox; never calls preventDefault)
  const injectPointerImpulse = (clientX: number, clientY: number, isDown: boolean) => {
    if (use2dFallback || reducedMotion) return;
    const host = hostRef.current;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = (clientX - rect.left) / rect.width;
    const py = (clientY - rect.top) / rect.height;

    const maxDisplayPx = sourceSizeRef.current * 1.2;
    const drawSide = Math.min(rect.width, rect.height, maxDisplayPx);
    const fitX = drawSide / Math.max(1, rect.width);
    const fitY = drawSide / Math.max(1, rect.height);
    const texPx = (px - 0.5) / Math.max(1e-4, fitX) + 0.5;
    const texPy = (py - 0.5) / Math.max(1e-4, fitY) + 0.5;

    if (!isPointInsideGarmentBBox(texPx, texPy, garmentBBox)) {
      lastPointerRef.current = { x: px, y: py, time: performance.now() };
      return;
    }

    const now = performance.now();
    const prev = lastPointerRef.current;
    let speedNorm = isDown ? 0.35 : 0.15;
    if (prev && !isDown) {
      const dist = Math.hypot(px - prev.x, py - prev.y);
      const dt = Math.max(8, now - prev.time);
      speedNorm = Math.min(1, (dist / dt) * 28);
    }
    lastPointerRef.current = { x: px, y: py, time: now };

    const amp = Math.min(cfg.impulseCap, Math.max(0.08, speedNorm * cfg.impulseCap));
    pendingImpulseRef.current = { u: px, v: 1 - py, amp };
    kickGlRafRef.current();
  };

  return (
    <div
      ref={hostRef}
      onPointerDown={(e) => injectPointerImpulse(e.clientX, e.clientY, true)}
      onPointerMove={(e) => injectPointerImpulse(e.clientX, e.clientY, false)}
      onPointerLeave={() => {
        lastPointerRef.current = null;
      }}
      data-testid="ripple-stage"
      data-ripple-mode={use2dFallback ? "2d" : "webgl2"}
      data-ripple-active={simActive ? "true" : "false"}
      className="relative z-10 w-full h-full touch-pan-y select-none"
    >
      {use2dFallback ? (
        <canvas
          key="2d"
          ref={canvas2dRef}
          data-testid="print-story-canvas"
          data-frame={String(frameIdx)}
          aria-hidden="true"
          className={`w-full h-full block transition-opacity duration-200 motion-reduce:transition-none ${
            hasDrawnOnce ? "opacity-100" : "opacity-0"
          }`}
        />
      ) : (
        <canvas
          key="gl"
          ref={glCanvasRef}
          data-testid="print-story-canvas"
          data-frame={String(frameIdx)}
          aria-hidden="true"
          className={`w-full h-full block transition-opacity duration-200 motion-reduce:transition-none ${
            hasDrawnOnce ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
    </div>
  );
}

export default RippleStage;
