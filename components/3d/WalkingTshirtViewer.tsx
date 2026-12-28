"use client";

import React, { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  ImagePlus,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  classifyShirtMeshes,
  createCompositedShirtTexture,
  DEFAULT_WALKING_MODEL_URL,
  detectSupportedExportFormats,
  FABRIC_SWATCHES,
  FALLBACK_STUDIO_MODEL_URL,
  isPngFile,
  pickWalkClip,
  type SupportedVideoFormat,
} from "@/lib/three/walking-shirt-helpers";

interface AnimationMeta {
  hasClips: boolean;
  clipNames: string[];
  activeClip: string | null;
}

interface ModelSceneProps {
  modelUrl: string;
  colorHex: string;
  graphicImage: HTMLImageElement | null;
  graphicScale: number;
  graphicOffsetX: number;
  graphicOffsetY: number;
  isPlaying: boolean;
  playbackSpeed: number;
  selectedClipName: string | null;
  targetMeshOverride: string;
  turntableFallback: boolean;
  onAnimationMeta: (meta: AnimationMeta) => void;
  onMeshNames: (names: string[]) => void;
  onLoadSuccess: () => void;
}

interface ErrorBoundaryProps {
  resetKey: string;
  onError: (err: Error) => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class GlbLoadErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function WalkingShirtModel({
  modelUrl,
  colorHex,
  graphicImage,
  graphicScale,
  graphicOffsetX,
  graphicOffsetY,
  isPlaying,
  playbackSpeed,
  selectedClipName,
  targetMeshOverride,
  turntableFallback,
  onAnimationMeta,
  onMeshNames,
  onLoadSuccess,
}: ModelSceneProps) {
  const gltf = useLoader(GLTFLoader, modelUrl);

  const { clonedScene, normScale, centerOffset } = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 1.75 / maxDim;
    const center = box.getCenter(new THREE.Vector3());
    const offset = new THREE.Vector3(-center.x * scale, -box.min.y * scale, -center.z * scale);

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // Clone materials so mutations never leak back to cached GLTF assets
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => m.clone());
        } else if (mesh.material) {
          mesh.material = mesh.material.clone();
        }
      }
    });

    return { clonedScene: clone, normScale: scale, centerOffset: offset };
  }, [gltf]);

  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const hasClipsRef = useRef<boolean>(false);

  // Set up AnimationMixer cleanly with loop & missing-clip fallback reporting
  useEffect(() => {
    onLoadSuccess();

    const clipSelection = pickWalkClip(gltf.animations || [], selectedClipName);
    hasClipsRef.current = clipSelection.hasClips;
    onAnimationMeta({
      hasClips: clipSelection.hasClips,
      clipNames: clipSelection.clipNames,
      activeClip: clipSelection.clipName,
    });

    if (!clipSelection.clip) {
      mixerRef.current = null;
      activeActionRef.current = null;
      return;
    }

    const mixer = new THREE.AnimationMixer(clonedScene);
    const action = mixer.clipAction(clipSelection.clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = false;
    action.reset().fadeIn(0.15).play();

    mixerRef.current = mixer;
    activeActionRef.current = action;

    return () => {
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
      mixerRef.current = null;
      activeActionRef.current = null;
    };
  }, [clonedScene, gltf.animations, selectedClipName, onAnimationMeta, onLoadSuccess]);

  // Apply fabric color and uploaded PNG graphic texture with proper disposal
  useEffect(() => {
    const { graphicMeshes, shirtMeshes, allMeshNames } = classifyShirtMeshes(
      clonedScene,
      targetMeshOverride || undefined
    );
    onMeshNames(allMeshNames);

    const createdTextures: THREE.Texture[] = [];
    const targetColor = new THREE.Color(colorHex);

    // 1. Fabric color on shirt meshes (plus composited texture if no dedicated graphic layer exists)
    let sharedCompositeTex: THREE.CanvasTexture | null = null;
    if (graphicMeshes.length === 0 && graphicImage) {
      sharedCompositeTex = createCompositedShirtTexture({
        colorHex,
        graphicImage,
        scale: graphicScale,
        offsetX: graphicOffsetX,
        offsetY: graphicOffsetY,
        flipY: false,
      });
      if (sharedCompositeTex) createdTextures.push(sharedCompositeTex);
    }

    for (const mesh of shirtMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat && "color" in mat) {
          const std = mat as THREE.MeshStandardMaterial;
          if (sharedCompositeTex) {
            std.map = sharedCompositeTex;
            std.color.set("#ffffff");
          } else {
            if (std.map && (std.map as any).__d19Owned) {
              std.map = null;
            }
            std.color.copy(targetColor);
          }
          std.needsUpdate = true;
        }
      }
    }
    if (sharedCompositeTex) {
      (sharedCompositeTex as any).__d19Owned = true;
    }

    // 2. If the GLB has dedicated graphic/print/decal meshes, swap their texture cleanly
    if (graphicMeshes.length > 0 && graphicImage) {
      const graphicTex = new THREE.Texture(graphicImage);
      graphicTex.flipY = false;
      graphicTex.colorSpace = THREE.SRGBColorSpace;
      graphicTex.anisotropy = 4;
      graphicTex.needsUpdate = true;
      (graphicTex as any).__d19Owned = true;
      createdTextures.push(graphicTex);

      for (const gMesh of graphicMeshes) {
        const mats = Array.isArray(gMesh.material) ? gMesh.material : [gMesh.material];
        for (const mat of mats) {
          if (mat && "map" in mat) {
            const std = mat as THREE.MeshStandardMaterial;
            std.map = graphicTex;
            std.transparent = true;
            std.alphaTest = 0.05;
            std.color.set("#ffffff");
            std.needsUpdate = true;
          }
        }
      }
    }

    return () => {
      for (const tex of createdTextures) {
        tex.dispose();
      }
    };
  }, [
    clonedScene,
    colorHex,
    graphicImage,
    graphicScale,
    graphicOffsetX,
    graphicOffsetY,
    targetMeshOverride,
    onMeshNames,
  ]);

  useFrame((_state, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    if (isPlaying && mixerRef.current) {
      mixerRef.current.update(clampedDelta * playbackSpeed);
    } else if (isPlaying && !hasClipsRef.current && turntableFallback && groupRef.current) {
      groupRef.current.rotation.y += clampedDelta * 0.65 * playbackSpeed;
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={clonedScene} scale={normScale} position={[centerOffset.x, centerOffset.y, centerOffset.z]} />
    </group>
  );
}

export function WalkingTshirtViewer() {
  const [modelUrl, setModelUrl] = useState<string>(DEFAULT_WALKING_MODEL_URL);
  const [modelStatus, setModelStatus] = useState<"checking" | "ready" | "error">("checking");
  const [modelError, setModelError] = useState<string>("");

  const [colorHex, setColorHex] = useState<string>(FABRIC_SWATCHES[0].hex);
  const [graphicImage, setGraphicImage] = useState<HTMLImageElement | null>(null);
  const [graphicName, setGraphicName] = useState<string>("");
  const [graphicError, setGraphicError] = useState<string>("");
  const [graphicScale, setGraphicScale] = useState<number>(0.34);
  const [graphicOffsetX, setGraphicOffsetX] = useState<number>(0);
  const [graphicOffsetY, setGraphicOffsetY] = useState<number>(0);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [selectedClipName, setSelectedClipName] = useState<string | null>(null);
  const [animMeta, setAnimMeta] = useState<AnimationMeta>({
    hasClips: true,
    clipNames: [],
    activeClip: null,
  });
  const [turntableFallback, setTurntableFallback] = useState<boolean>(true);

  const [meshNames, setMeshNames] = useState<string[]>([]);
  const [targetMeshOverride, setTargetMeshOverride] = useState<string>("");

  const [exportFormats, setExportFormats] = useState<SupportedVideoFormat[]>([]);
  const [selectedFormatIdx, setSelectedFormatIdx] = useState<number>(0);
  const [exportDurationSec, setExportDurationSec] = useState<number>(5);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordProgressPct, setRecordProgressPct] = useState<number>(0);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string>("");
  const [exportedExt, setExportedExt] = useState<"mp4" | "webm">("webm");
  const [exportError, setExportError] = useState<string>("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const localModelBlobRef = useRef<string | null>(null);
  const pngInputRef = useRef<HTMLInputElement>(null);
  const glbInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setExportFormats(detectSupportedExportFormats());
  }, []);

  // Preflight check so a missing GLB renders a clean UI prompt instead of uncaught WebGL crash
  useEffect(() => {
    let cancelled = false;
    setModelError("");

    if (modelUrl.startsWith("blob:")) {
      setModelStatus("ready");
      return;
    }

    setModelStatus("checking");
    fetch(modelUrl, { method: "HEAD" })
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setModelStatus("error");
          setModelError(
            `Model not found at ${modelUrl} (HTTP ${res.status}). Add public${modelUrl} or load a local .glb file below.`
          );
          return;
        }
        setModelStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setModelStatus("error");
        setModelError(
          `Could not reach ${modelUrl}. Verify the file exists in public${modelUrl} or upload a local .glb file.`
        );
      });

    return () => {
      cancelled = true;
    };
  }, [modelUrl]);

  useEffect(() => {
    return () => {
      if (localModelBlobRef.current) URL.revokeObjectURL(localModelBlobRef.current);
      if (exportedVideoUrl) URL.revokeObjectURL(exportedVideoUrl);
    };
  }, [exportedVideoUrl]);

  const handleGlbLoadSuccess = useCallback(() => {
    setModelStatus("ready");
    setModelError("");
  }, []);

  const handleGlbBoundaryError = useCallback((err: Error) => {
    setModelStatus("error");
    setModelError(err?.message || "Failed to parse 3D GLB model.");
  }, []);

  const handleAnimationMeta = useCallback((meta: AnimationMeta) => {
    setAnimMeta(meta);
  }, []);

  const handleMeshNames = useCallback((names: string[]) => {
    setMeshNames(names);
  }, []);

  const handlePngUpload = (file: File | undefined) => {
    if (!file) return;
    setGraphicError("");

    if (!isPngFile(file)) {
      setGraphicError("Please upload a transparent PNG (.png) file.");
      return;
    }

    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      setGraphicImage(img);
      setGraphicName(file.name);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      setGraphicError("Could not read that PNG image. Try another transparent PNG.");
    };
    img.src = objUrl;
  };

  const handleLocalGlbUpload = (file: File | undefined) => {
    if (!file) return;
    if (!/\.(glb|gltf)$/i.test(file.name)) {
      setModelStatus("error");
      setModelError("Please choose a valid .glb or .gltf model file.");
      return;
    }
    if (localModelBlobRef.current) {
      URL.revokeObjectURL(localModelBlobRef.current);
    }
    const blobUrl = URL.createObjectURL(file);
    localModelBlobRef.current = blobUrl;
    setSelectedClipName(null);
    setTargetMeshOverride("");
    setModelUrl(blobUrl);
  };

  const stopExport = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }, []);

  const startExport = () => {
    setExportError("");
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== "function" || exportFormats.length === 0) {
      setExportError("Video export requires MediaRecorder and canvas.captureStream() in your browser.");
      return;
    }

    const chosen = exportFormats[selectedFormatIdx] || exportFormats[0];
    try {
      const stream = canvas.captureStream(30);
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream, { mimeType: chosen.mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setIsRecording(false);
        setRecordProgressPct(0);

        if (chunks.length === 0) {
          setExportError("No video frames were captured. Try extending the duration.");
          return;
        }
        const blob = new Blob(chunks, { type: chosen.mimeType });
        if (exportedVideoUrl) URL.revokeObjectURL(exportedVideoUrl);
        setExportedExt(chosen.extension);
        setExportedVideoUrl(URL.createObjectURL(blob));
      };

      recorder.onerror = () => {
        setIsRecording(false);
        setExportError("Video recording failed in this browser.");
      };

      const startedAt = Date.now();
      const durationMs = exportDurationSec * 1000;
      setIsRecording(true);
      setRecordProgressPct(0);
      recorder.start(250);

      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
        setRecordProgressPct(pct);
        if (elapsed >= durationMs) {
          stopExport();
        }
      }, 100);
    } catch (err: any) {
      setIsRecording(false);
      setExportError(err?.message || "Unable to start video export.");
    }
  };

  return (
    <div className="d19-container py-8 sm:py-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <span className="inline-block px-2.5 py-1 bg-amber-400/10 border border-amber-400/30 text-amber-400 text-[10px] font-mono font-bold uppercase tracking-widest rounded mb-2">
            3D MOTION STUDIO
          </span>
          <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
            WALKING T-SHIRT PREVIEW
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Inspect seamless walk motion, swap transparent PNG chest artwork, toggle fabric shade, and export a video clip.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => glbInputRef.current?.click()}
            className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 bg-[#161616] hover:bg-[#1f1f1f] border border-white/15 rounded-lg text-xs font-mono uppercase text-white transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            <span>Load Local GLB</span>
          </button>
          <input
            ref={glbInputRef}
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={(e) => handleLocalGlbUpload(e.target.files?.[0])}
          />
          {modelUrl !== DEFAULT_WALKING_MODEL_URL && (
            <button
              type="button"
              onClick={() => {
                setSelectedClipName(null);
                setTargetMeshOverride("");
                setModelUrl(DEFAULT_WALKING_MODEL_URL);
              }}
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 bg-[#161616] hover:bg-[#1f1f1f] border border-white/15 rounded-lg text-xs font-mono uppercase text-neutral-300 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to /assets/walking-tshirt.glb</span>
            </button>
          )}
        </div>
      </div>

      {/* Warning banner when GLB has no embedded animation clips */}
      {modelStatus === "ready" && !animMeta.hasClips && (
        <div
          role="status"
          data-testid="no-animation-fallback-banner"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-400/35 text-amber-200 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold uppercase tracking-wider block text-amber-300">
                No Embedded Animation Clips Found
              </strong>
              <span>
                This GLB does not contain skeleton/walk animation tracks. Showing static garment pose{" "}
                {turntableFallback ? "with smooth studio turntable rotation." : "."}
              </span>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 font-mono text-[11px] uppercase cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={turntableFallback}
              onChange={(e) => setTurntableFallback(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Turntable Fallback</span>
          </label>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        {/* 3D Canvas Stage */}
        <div className="relative rounded-2xl border border-white/10 bg-[#121212] overflow-hidden min-h-[420px] h-[62vh] max-h-[680px]">
          {modelStatus === "error" ? (
            <div
              role="alert"
              data-testid="glb-load-error"
              className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4 bg-[#111111]"
            >
              <AlertTriangle className="w-9 h-9 text-amber-400" />
              <div className="max-w-md space-y-1.5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Could Not Load 3D Model
                </h2>
                <p className="text-xs text-neutral-400 leading-relaxed">{modelError}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => glbInputRef.current?.click()}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs uppercase rounded-lg transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Local GLB</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModelUrl(FALLBACK_STUDIO_MODEL_URL)}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 bg-[#1c1c1c] hover:bg-[#252525] border border-white/20 text-white font-bold text-xs uppercase rounded-lg transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Test with Studio Tee</span>
                </button>
              </div>
            </div>
          ) : modelStatus === "checking" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-xs font-mono uppercase tracking-widest text-neutral-400">
              <div className="w-7 h-7 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
              <span>Checking {modelUrl}...</span>
            </div>
          ) : (
            <Canvas
              shadows
              dpr={[1, 2]}
              camera={{ position: [0, 1.05, 3.1], fov: 38 }}
              gl={{
                preserveDrawingBuffer: true,
                antialias: true,
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.06,
              }}
              onCreated={({ gl }) => {
                canvasRef.current = gl.domElement;
              }}
            >
              <color attach="background" args={["#141414"]} />
              <ambientLight intensity={0.75} />
              <hemisphereLight args={["#ffffff", "#262626", 0.9]} />
              <directionalLight
                position={[2.4, 4.2, 3.0]}
                intensity={1.65}
                castShadow
                shadow-mapSize-width={1024}
                shadow-mapSize-height={1024}
              />
              <directionalLight position={[-2.6, 2.5, -2.2]} intensity={0.7} />

              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
                <circleGeometry args={[2.2, 48]} />
                <shadowMaterial opacity={0.32} />
              </mesh>

              <GlbLoadErrorBoundary resetKey={modelUrl} onError={handleGlbBoundaryError}>
                <Suspense fallback={null}>
                  <WalkingShirtModel
                    modelUrl={modelUrl}
                    colorHex={colorHex}
                    graphicImage={graphicImage}
                    graphicScale={graphicScale}
                    graphicOffsetX={graphicOffsetX}
                    graphicOffsetY={graphicOffsetY}
                    isPlaying={isPlaying}
                    playbackSpeed={playbackSpeed}
                    selectedClipName={selectedClipName}
                    targetMeshOverride={targetMeshOverride}
                    turntableFallback={turntableFallback}
                    onAnimationMeta={handleAnimationMeta}
                    onMeshNames={handleMeshNames}
                    onLoadSuccess={handleGlbLoadSuccess}
                  />
                </Suspense>
              </GlbLoadErrorBoundary>

              <OrbitControls
                enableDamping
                dampingFactor={0.07}
                minDistance={1.4}
                maxDistance={6.5}
                target={[0, 0.88, 0]}
              />
            </Canvas>
          )}

          {/* Playback bar overlay */}
          {modelStatus === "ready" && (
            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-black/75 border border-white/15 px-3 py-1.5 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? "Pause animation" : "Play animation"}
                  className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-white hover:text-amber-400"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? "Pause" : "Play"}</span>
                </button>
                <span className="text-white/20">|</span>
                {[0.5, 1, 1.5].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPlaybackSpeed(spd)}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                      playbackSpeed === spd ? "bg-amber-400 text-black font-bold" : "text-neutral-300 hover:text-white"
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              {animMeta.clipNames.length > 1 && (
                <select
                  aria-label="Animation clip"
                  value={animMeta.activeClip || ""}
                  onChange={(e) => setSelectedClipName(e.target.value)}
                  className="pointer-events-auto bg-black/80 border border-white/15 rounded-full px-3 py-1.5 text-[11px] font-mono text-white"
                >
                  {animMeta.clipNames.map((name) => (
                    <option key={name} value={name}>
                      Clip: {name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {/* Right Controls Panel */}
        <aside className="space-y-4">
          {/* 1. Fabric Colour */}
          <div className="p-4 rounded-2xl border border-white/10 bg-[#111111] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
                01 Fabric Colour
              </h2>
              <span className="text-[11px] font-mono text-neutral-400 uppercase">{colorHex}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {FABRIC_SWATCHES.map((sw) => {
                const selected = colorHex.toLowerCase() === sw.hex.toLowerCase();
                return (
                  <button
                    key={sw.id}
                    type="button"
                    aria-label={`Select ${sw.name}`}
                    aria-pressed={selected}
                    onClick={() => setColorHex(sw.hex)}
                    className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-105 ${
                      selected ? "border-amber-400 scale-110" : "border-white/20"
                    }`}
                    style={{ backgroundColor: sw.hex }}
                    title={sw.name}
                  />
                );
              })}

              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1a1a1a] border border-white/15 text-[11px] font-mono text-neutral-300 cursor-pointer">
                <input
                  type="color"
                  aria-label="Custom fabric color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="w-4 h-4 bg-transparent border-0 cursor-pointer p-0"
                />
                <span>Custom</span>
              </label>
            </div>
          </div>

          {/* 2. Transparent PNG Upload */}
          <div className="p-4 rounded-2xl border border-white/10 bg-[#111111] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
                02 Shirt Graphic (PNG)
              </h2>
              {graphicName && (
                <button
                  type="button"
                  onClick={() => {
                    setGraphicImage(null);
                    setGraphicName("");
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-400 hover:text-red-400"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => pngInputRef.current?.click()}
              className="w-full min-h-[56px] border border-dashed border-white/20 hover:border-amber-400 rounded-xl p-3 flex items-center justify-center gap-2.5 text-xs text-neutral-300 hover:text-white transition-colors"
            >
              <ImagePlus className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">
                {graphicName ? `Loaded: ${graphicName}` : "Upload transparent PNG graphic"}
              </span>
            </button>
            <input
              ref={pngInputRef}
              type="file"
              accept="image/png,.png"
              className="hidden"
              onChange={(e) => handlePngUpload(e.target.files?.[0])}
            />

            {graphicError && (
              <p role="alert" className="text-[11px] text-red-400 font-mono">
                {graphicError}
              </p>
            )}

            {graphicImage && (
              <div className="space-y-2.5 pt-1 text-[11px] font-mono text-neutral-400">
                <label className="block space-y-1">
                  <span className="flex justify-between">
                    <span>Graphic Scale</span>
                    <span className="text-white">{Math.round(graphicScale * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.15}
                    max={0.75}
                    step={0.02}
                    value={graphicScale}
                    onChange={(e) => setGraphicScale(parseFloat(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span>Horizontal ({Math.round(graphicOffsetX * 100)}%)</span>
                    <input
                      type="range"
                      min={-0.25}
                      max={0.25}
                      step={0.01}
                      value={graphicOffsetX}
                      onChange={(e) => setGraphicOffsetX(parseFloat(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span>Vertical ({Math.round(graphicOffsetY * 100)}%)</span>
                    <input
                      type="range"
                      min={-0.25}
                      max={0.25}
                      step={0.01}
                      value={graphicOffsetY}
                      onChange={(e) => setGraphicOffsetY(parseFloat(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </label>
                </div>
              </div>
            )}

            {meshNames.length > 1 && (
              <label className="block space-y-1 pt-1 text-[11px] font-mono text-neutral-400">
                <span>Target Shirt Mesh (optional)</span>
                <select
                  value={targetMeshOverride}
                  onChange={(e) => setTargetMeshOverride(e.target.value)}
                  className="w-full bg-[#181818] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">Auto-detect shirt mesh</option>
                  {meshNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* 3. Export Video Preview */}
          <div className="p-4 rounded-2xl border border-white/10 bg-[#111111] space-y-3">
            <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              03 Export Video Preview
            </h2>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <label className="space-y-1 text-[11px] text-neutral-400">
                <span>Format</span>
                <select
                  aria-label="Export format"
                  value={selectedFormatIdx}
                  onChange={(e) => setSelectedFormatIdx(Number(e.target.value))}
                  disabled={exportFormats.length === 0 || isRecording}
                  className="w-full bg-[#181818] border border-white/15 rounded-lg px-2.5 py-2 text-white text-xs"
                >
                  {exportFormats.length === 0 ? (
                    <option value={0}>Unavailable</option>
                  ) : (
                    exportFormats.map((fmt, idx) => (
                      <option key={fmt.mimeType} value={idx}>
                        {fmt.label}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <label className="space-y-1 text-[11px] text-neutral-400">
                <span>Duration</span>
                <select
                  aria-label="Export duration"
                  value={exportDurationSec}
                  onChange={(e) => setExportDurationSec(Number(e.target.value))}
                  disabled={isRecording}
                  className="w-full bg-[#181818] border border-white/15 rounded-lg px-2.5 py-2 text-white text-xs"
                >
                  <option value={3}>3 seconds</option>
                  <option value={5}>5 seconds</option>
                  <option value={8}>8 seconds</option>
                </select>
              </label>
            </div>

            {isRecording ? (
              <div className="space-y-2">
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-100"
                    style={{ width: `${recordProgressPct}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={stopExport}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 bg-red-500 hover:bg-red-400 text-white font-bold text-xs uppercase rounded-lg transition-colors"
                >
                  <span>Stop &amp; Save ({recordProgressPct}%)</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={modelStatus !== "ready" || exportFormats.length === 0}
                onClick={startExport}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 disabled:bg-neutral-800 disabled:text-neutral-500 text-black font-bold text-xs uppercase tracking-wider rounded-lg transition-colors"
              >
                <Film className="w-4 h-4" />
                <span>Record &amp; Export Clip</span>
              </button>
            )}

            {exportError && (
              <p role="alert" className="text-[11px] text-red-400 font-mono">
                {exportError}
              </p>
            )}

            {exportedVideoUrl && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Preview ready ({exportedExt.toUpperCase()})</span>
                </div>
                <video
                  src={exportedVideoUrl}
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full rounded-lg border border-white/15 bg-black"
                />
                <a
                  href={exportedVideoUrl}
                  download={`walking-tshirt-preview.${exportedExt}`}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 bg-[#1c1c1c] hover:bg-[#262626] border border-white/20 text-white font-bold text-xs uppercase rounded-lg transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Download .{exportedExt.toUpperCase()}</span>
                </a>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default WalkingTshirtViewer;
