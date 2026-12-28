"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DecalGeometry } from "three/addons/geometries/DecalGeometry.js";
import { AlertCircle, RotateCcw } from "lucide-react";

interface ModelArt {
  front?: HTMLCanvasElement | null;
  back?: HTMLCanvasElement | null;
  leftSleeve?: HTMLCanvasElement | null;
  rightSleeve?: HTMLCanvasElement | null;
  frontBounds: { x: number; y: number; w: number; h: number };
  backBounds: { x: number; y: number; w: number; h: number };
  sideBounds: { x: number; y: number; w: number; h: number };
}

interface GarmentModelViewerProps {
  modelUrl: string;
  colorHex: string;
  angle?: number;
  autoRotate?: boolean;
  restSwayAmplitudeDeg?: number;
  designVersion?: number;
  art?: ModelArt;
  surface?: "light" | "dark";
  interactive?: boolean;
  showControls?: boolean;
  logoTone?: "light" | "dark";
  foldContrast?: boolean;
}

type ModelBounds = { width: number; height: number; depth: number };

function disposeObject(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => material.dispose());
  });
}

export default function GarmentModelViewer({
  modelUrl,
  colorHex,
  angle,
  autoRotate = false,
  restSwayAmplitudeDeg = 0,
  designVersion = 0,
  art,
  surface = "dark",
  interactive = true,
  showControls = true,
  logoTone = "light",
  foldContrast = false,
}: GarmentModelViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const turntableRef = useRef<THREE.Group | null>(null);
  const modelRef = useRef<THREE.Object3D | null>(null);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const boundsRef = useRef<ModelBounds | null>(null);
  const decalsRef = useRef<THREE.Group | null>(null);
  const dragRef = useRef<{ pointerId: number; x: number } | null>(null);
  const angleRef = useRef(angle ?? 0);
  const artRef = useRef(art);
  artRef.current = art;
  const lastTimeRef = useRef(0);
  const [displayAngle, setDisplayAngle] = useState(Math.round(angle ?? 0));
  const [loadError, setLoadError] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const restSwayRef = useRef(restSwayAmplitudeDeg);
  restSwayRef.current = restSwayAmplitudeDeg;

  const setAngle = useCallback((next: number) => {
    const normalized = ((next % 360) + 360) % 360;
    angleRef.current = normalized;
    setDisplayAngle(Math.round(normalized));
    if (turntableRef.current) turntableRef.current.rotation.y = (normalized * Math.PI) / 180;
  }, []);

  useEffect(() => {
    if (typeof angle === "number") setAngle(angle);
  }, [angle, setAngle]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    let disposed = false;
    let raf = 0;
    setLoadError(false);
    setModelReady(false);
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 100);
    cameraRef.current = camera;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = foldContrast ? 1.14 : 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    rendererRef.current = renderer;

    const fabricMaterials = new Set<THREE.MeshStandardMaterial>();
    let cottonHeightMap: THREE.Texture | null = null;
    let cottonRoughnessMap: THREE.Texture | null = null;
    const configureFabricMap = (texture: THREE.Texture) => {
      texture.colorSpace = THREE.NoColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(2.5, 2.5);
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      texture.needsUpdate = true;
      return texture;
    };
    const applyCottonMaps = () => {
      fabricMaterials.forEach((material) => {
        if (cottonHeightMap) {
          material.bumpMap = cottonHeightMap;
          material.bumpScale = 0.0012;
        }
        if (cottonRoughnessMap) material.roughnessMap = cottonRoughnessMap;
        material.needsUpdate = true;
      });
      renderer.render(scene, camera);
    };
    const fabricTextureLoader = new THREE.TextureLoader();
    fabricTextureLoader.load("/textures/cotton-jersey-height-1k.jpg", (texture) => {
      if (disposed) return texture.dispose();
      cottonHeightMap = configureFabricMap(texture);
      applyCottonMaps();
    });
    fabricTextureLoader.load("/textures/cotton-jersey-rough-1k.jpg", (texture) => {
      if (disposed) return texture.dispose();
      cottonRoughnessMap = configureFabricMap(texture);
      applyCottonMaps();
    });

    scene.add(new THREE.HemisphereLight(0xffffff, foldContrast ? 0x141414 : 0x242424, foldContrast ? 0.92 : 1.45));
    const key = new THREE.DirectionalLight(foldContrast ? 0xfff8ee : 0xffffff, foldContrast ? 1.85 : 2.15);
    key.position.set(foldContrast ? -3.2 : -2.5, foldContrast ? 2.5 : 3.2, foldContrast ? 3.8 : 4.5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xd8d0c3, foldContrast ? 0.52 : 0.7);
    fill.position.set(3.5, 0.2, -3.5);
    scene.add(fill);

    const turntable = new THREE.Group();
    scene.add(turntable);
    turntableRef.current = turntable;
    const loader = new GLTFLoader();

    const resize = () => {
      if (disposed) return;
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) {
          disposeObject(gltf.scene);
          return;
        }

        const model = gltf.scene;
        const originalBounds = new THREE.Box3().setFromObject(model);
        const center = originalBounds.getCenter(new THREE.Vector3());
        const dimensions = originalBounds.getSize(new THREE.Vector3());
        // The source GLB is Y-up. Keep its authored axes and move the pivot to center.
        model.position.set(-center.x, -center.y, -center.z);
        model.rotation.set(0, 0, 0);
        model.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          materials.forEach((material) => {
            const fabric = material as THREE.MeshStandardMaterial;
            fabric.color.set(colorHex);
            // Keep the GLB's diffuse, roughness and fold normal maps. Cotton is
            // non-metallic with a very broad, low-gloss highlight.
            fabric.metalness = 0;
            fabric.roughness = 0.98;
            const normalStrength = foldContrast ? 1.55 : 1.12;
            fabric.normalScale.set(normalStrength, normalStrength);
            fabricMaterials.add(fabric);
            if (cottonHeightMap) {
              fabric.bumpMap = cottonHeightMap;
              fabric.bumpScale = foldContrast ? 0.0022 : 0.0012;
            }
            if (cottonRoughnessMap) fabric.roughnessMap = cottonRoughnessMap;
            fabric.needsUpdate = true;
          });
          if (!meshRef.current) meshRef.current = mesh;
        });
        turntable.add(model);
        modelRef.current = model;
        boundsRef.current = { width: dimensions.x, height: dimensions.y, depth: dimensions.z };

        const fitDistance = (dimensions.y / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        camera.position.set(0, 0, fitDistance * 1.32);
        camera.lookAt(0, 0, 0);
        setAngle(angleRef.current);
        setModelReady(true);
        renderer.render(scene, camera);
      },
      undefined,
      () => {
        if (!disposed) setLoadError(true);
      }
    );

    const renderFrame = (time: number) => {
      if (disposed) return;
      if (autoRotateRef.current && !dragRef.current) {
        if (lastTimeRef.current) setAngle(angleRef.current + (time - lastTimeRef.current) * 0.012);
      } else if (restSwayRef.current > 0 && turntableRef.current && !dragRef.current) {
        const swayDeg = Math.sin(time * 0.0014) * restSwayRef.current;
        turntableRef.current.rotation.y = ((angleRef.current + swayDeg) * Math.PI) / 180;
      }
      lastTimeRef.current = time;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(renderFrame);
    };
    raf = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      if (modelRef.current) disposeObject(modelRef.current);
      cottonHeightMap?.dispose();
      cottonRoughnessMap?.dispose();
      renderer.dispose();
      sceneRef.current = null;
      rendererRef.current = null;
      cameraRef.current = null;
      turntableRef.current = null;
      modelRef.current = null;
      meshRef.current = null;
      boundsRef.current = null;
      decalsRef.current = null;
    };
  }, [modelUrl, colorHex, foldContrast, setAngle]);

  useEffect(() => {
    const turntable = turntableRef.current;
    const mesh = meshRef.current;
    const bounds = boundsRef.current;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const currentArt = artRef.current;
    if (!turntable || !mesh || !bounds || !renderer || !scene) return;

    if (decalsRef.current) {
      turntable.remove(decalsRef.current);
      disposeObject(decalsRef.current);
    }
    const decals = new THREE.Group();
    decals.name = "District19 artwork decals";
    decalsRef.current = decals;
    turntable.add(decals);

    // Temporarily evaluate all decal projections in canonical 0° turntable pose
    const savedRotY = turntable.rotation.y;
    turntable.rotation.y = 0;
    turntable.updateMatrixWorld(true);

    const addCanvasDecal = (
      canvas: HTMLCanvasElement | null | undefined,
      rect: ModelArt["frontBounds"],
      position: THREE.Vector3,
      orientation: THREE.Euler,
      width: number,
      height: number,
      depth: number
    ) => {
      if (!canvas || canvas.width === 0 || canvas.height === 0) return;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
      const geometry = new DecalGeometry(mesh, position, orientation, new THREE.Vector3(width, height, depth));
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        side: THREE.DoubleSide,
      });
      decals.add(new THREE.Mesh(geometry, material));
      void rect;
    };

    const faceDepth = Math.max(bounds.depth * 0.6, 0.14);
    const frontWidth = bounds.width / (currentArt?.frontBounds.w || 0.8);
    const frontHeight = bounds.height / (currentArt?.frontBounds.h || 0.75);
    const backWidth = bounds.width / (currentArt?.backBounds.w || 0.8);
    const backHeight = bounds.height / (currentArt?.backBounds.h || 0.75);
    const sideWidth = bounds.depth / (currentArt?.sideBounds.w || 0.35);
    const sideHeight = bounds.height / (currentArt?.sideBounds.h || 0.78);

    if (currentArt) {
      addCanvasDecal(currentArt.front, currentArt.frontBounds, new THREE.Vector3(0, 0, bounds.depth / 2 + 0.012), new THREE.Euler(0, 0, 0), frontWidth, frontHeight, faceDepth);
      addCanvasDecal(currentArt.back, currentArt.backBounds, new THREE.Vector3(0, 0, -bounds.depth / 2 - 0.012), new THREE.Euler(0, Math.PI, 0), backWidth, backHeight, faceDepth);
      addCanvasDecal(currentArt.leftSleeve, currentArt.sideBounds, new THREE.Vector3(-bounds.width / 2 - 0.012, 0, 0), new THREE.Euler(0, -Math.PI / 2, 0), sideWidth, sideHeight, Math.max(bounds.width * 0.6, 0.2));
      addCanvasDecal(currentArt.rightSleeve, currentArt.sideBounds, new THREE.Vector3(bounds.width / 2 + 0.012, 0, 0), new THREE.Euler(0, Math.PI / 2, 0), sideWidth, sideHeight, Math.max(bounds.width * 0.6, 0.2));
    }

    // Load & project chest emblem in canonical 0° pose; tint cleanly to dark charcoal when logoTone="dark"
    let cancelled = false;
    let logoTexture: THREE.Texture | null = null;
    const logoImg = new window.Image();
    logoImg.crossOrigin = "anonymous";
    logoImg.onload = () => {
      if (cancelled || decalsRef.current !== decals) return;

      const prevY = turntable.rotation.y;
      turntable.rotation.y = 0;
      turntable.updateMatrixWorld(true);

      let tex: THREE.Texture;
      if (logoTone === "dark") {
        const sizePx = 512;
        const c = document.createElement("canvas");
        c.width = sizePx;
        c.height = sizePx;
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.drawImage(logoImg, 0, 0, sizePx, sizePx);
          ctx.globalCompositeOperation = "source-in";
          ctx.fillStyle = "#161616";
          ctx.fillRect(0, 0, sizePx, sizePx);
        }
        tex = new THREE.CanvasTexture(c);
      } else {
        tex = new THREE.Texture(logoImg);
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      logoTexture = tex;

      const logoX = bounds.width * 0.1;
      const logoY = bounds.height * 0.27;
      const raycaster = new THREE.Raycaster(
        new THREE.Vector3(logoX, logoY, bounds.depth),
        new THREE.Vector3(0, 0, -1)
      );
      const hit = modelRef.current ? raycaster.intersectObject(modelRef.current, true)[0] : undefined;
      const logoPos = hit?.point
        ? hit.point.clone()
        : new THREE.Vector3(logoX, logoY, bounds.depth * 0.45);
      const logoSize = bounds.width * 0.145;
      const decalGeom = new DecalGeometry(
        mesh,
        logoPos,
        new THREE.Euler(0, 0, 0),
        new THREE.Vector3(logoSize, logoSize, Math.max(bounds.depth * 0.5, 0.16))
      );
      const logoMaterial = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        side: THREE.DoubleSide,
      });

      if (decalGeom.attributes.position && decalGeom.attributes.position.count > 0) {
        decals.add(new THREE.Mesh(decalGeom, logoMaterial));
      } else {
        decalGeom.dispose();
        const fallbackPlane = new THREE.PlaneGeometry(logoSize, logoSize);
        const fallbackMesh = new THREE.Mesh(fallbackPlane, logoMaterial);
        fallbackMesh.position.copy(logoPos).add(new THREE.Vector3(0, 0, 0.015));
        decals.add(fallbackMesh);
      }

      turntable.rotation.y = prevY;
      turntable.updateMatrixWorld(true);
      if (cameraRef.current) renderer.render(scene, cameraRef.current);
    };
    logoImg.src = "/images/logo-transparent.png";

    turntable.rotation.y = savedRotY;
    turntable.updateMatrixWorld(true);

    return () => {
      cancelled = true;
      logoTexture?.dispose();
    };
  }, [
    art?.front,
    art?.back,
    art?.leftSleeve,
    art?.rightSleeve,
    art?.frontBounds.x,
    art?.frontBounds.y,
    art?.frontBounds.w,
    art?.frontBounds.h,
    art?.backBounds.x,
    art?.backBounds.y,
    art?.backBounds.w,
    art?.backBounds.h,
    art?.sideBounds.x,
    art?.sideBounds.y,
    art?.sideBounds.w,
    art?.sideBounds.h,
    designVersion,
    logoTone,
    modelReady,
  ]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as Element | null)?.closest("button")) return;
    dragRef.current = { pointerId: event.pointerId, x: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.x;
    drag.x = event.clientX;
    if (Math.abs(deltaX) > 0.1) setAngle(angleRef.current + deltaX * 0.55);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      setAngle(angleRef.current + (event.key === "ArrowRight" ? 8 : -8));
    }
  };

  return (
    <div
      ref={hostRef}
      className={`absolute inset-0 select-none ${interactive ? "touch-pan-y cursor-grab active:cursor-grabbing" : "pointer-events-none"} ${surface === "light" ? "bg-transparent" : "bg-transparent"}`}
      data-model-ready={modelReady ? "true" : "false"}
      role="img"
      aria-label={`Oversized tee, rotated ${displayAngle} degrees. Drag horizontally to rotate around the vertical axis.`}
      tabIndex={0}
      onPointerDown={interactive ? handlePointerDown : undefined}
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerUp={interactive ? handlePointerUp : undefined}
      onPointerCancel={interactive ? handlePointerUp : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {loadError && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-black/70 p-6 text-center text-white" role="alert">
          <div className="space-y-2">
            <AlertCircle className="mx-auto h-7 w-7" aria-hidden="true" />
            <p className="text-sm font-semibold">The oversized tee preview could not load.</p>
          </div>
        </div>
      )}
      {showControls && <div className="absolute bottom-3 left-3 z-10 flex items-center gap-2 pointer-events-none">
        <span className="min-w-12 rounded-full bg-black/75 px-2.5 py-1 text-center text-[11px] font-mono font-bold tabular-nums text-white">
          {String(displayAngle).padStart(3, "0")}°
        </span>
        <span className="text-[10px] font-mono uppercase tracking-wider text-white/70">Drag to rotate</span>
      </div>}
      {showControls && <div className="absolute bottom-3 right-14 z-10 flex items-center gap-1 rounded-full border border-white/15 bg-black/65 p-1">
        {[0, 90, 180, 270].map((viewAngle) => (
          <button
            key={viewAngle}
            type="button"
            onClick={() => setAngle(viewAngle)}
            aria-label={`Set tee angle ${viewAngle} degrees`}
            aria-pressed={Math.abs(displayAngle - viewAngle) < 2}
            className={`rounded-full px-2 py-1 text-[9px] font-mono tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              Math.abs(displayAngle - viewAngle) < 2 ? "bg-white text-black" : "text-white/80 hover:bg-white/15"
            }`}
          >
            {viewAngle}°
          </button>
        ))}
      </div>}
      {showControls && <button
        type="button"
        onClick={() => setAngle(0)}
        aria-label="Reset tee to front view"
        className="absolute bottom-3 right-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
      </button>}
    </div>
  );
}
