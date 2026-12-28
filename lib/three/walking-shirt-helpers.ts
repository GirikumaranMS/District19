import * as THREE from "three";

export interface FabricSwatch {
  id: string;
  name: string;
  hex: string;
}

export const DEFAULT_WALKING_MODEL_URL = "/assets/walking-tshirt.glb";
export const FALLBACK_STUDIO_MODEL_URL = "/models/district19-oversized-tee-cc0.glb";

export const FABRIC_SWATCHES: readonly FabricSwatch[] = [
  { id: "white", name: "Vintage White", hex: "#FAF8F4" },
  { id: "black", name: "Obsidian Black", hex: "#141414" },
  { id: "grey", name: "Concrete Grey", hex: "#5A5A5A" },
  { id: "olive", name: "Sage Olive", hex: "#4A5340" },
  { id: "navy", name: "Midnight Navy", hex: "#1C2536" },
  { id: "oxblood", name: "Oxblood", hex: "#6E1E26" },
];

export interface PickClipResult {
  clip: THREE.AnimationClip | null;
  clipName: string | null;
  clipNames: string[];
  hasClips: boolean;
}

/**
 * Selects the embedded walk animation clip (matching "walk" case-insensitively),
 * or falls back cleanly to the first clip or a static-pose indicator when none exist.
 */
export function pickWalkClip(
  animations: readonly THREE.AnimationClip[],
  preferredName?: string | null
): PickClipResult {
  const validClips = (animations || []).filter(
    (c): c is THREE.AnimationClip => Boolean(c) && Array.isArray(c.tracks)
  );
  if (validClips.length === 0) {
    return { clip: null, clipName: null, clipNames: [], hasClips: false };
  }

  const clipNames = validClips.map((c, idx) => c.name || `Clip ${idx + 1}`);
  let chosenIdx = -1;

  if (preferredName) {
    chosenIdx = clipNames.findIndex((n) => n === preferredName);
  }
  if (chosenIdx < 0) {
    chosenIdx = validClips.findIndex((c) => /walk/i.test(c.name || ""));
  }
  if (chosenIdx < 0) {
    chosenIdx = 0;
  }

  return {
    clip: validClips[chosenIdx],
    clipName: clipNames[chosenIdx],
    clipNames,
    hasClips: true,
  };
}

export interface ShirtMeshClassification {
  graphicMeshes: THREE.Mesh[];
  shirtMeshes: THREE.Mesh[];
  allMeshNames: string[];
}

const NON_SHIRT_NAME_RE =
  /skin|body|head|face|hair|eye|brow|lash|teeth|mouth|hand|arm|leg|foot|feet|shoe|sneaker|boot|pant|trouser|jean|short|belt|floor|ground|plane/i;
const GRAPHIC_NAME_RE = /graphic|print|logo|decal|artwork|art|design|emblem|patch/i;
const SHIRT_NAME_RE = /shirt|tee|tshirt|t-shirt|top|torso|garment|cloth|fabric|jersey|hoodie/i;

/**
 * Finds graphic/decal meshes vs primary shirt fabric meshes across varied rigged GLBs.
 */
export function classifyShirtMeshes(
  root: THREE.Object3D,
  overrideMeshName?: string
): ShirtMeshClassification {
  const allMeshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      allMeshes.push(obj as THREE.Mesh);
    }
  });

  const allMeshNames = allMeshes.map((m, idx) => m.name || `Mesh_${idx + 1}`);

  if (overrideMeshName) {
    const idx = allMeshNames.indexOf(overrideMeshName);
    if (idx >= 0) {
      return {
        graphicMeshes: [],
        shirtMeshes: [allMeshes[idx]],
        allMeshNames,
      };
    }
  }

  const graphicMeshes: THREE.Mesh[] = [];
  const shirtMeshes: THREE.Mesh[] = [];

  for (const mesh of allMeshes) {
    const matNames = Array.isArray(mesh.material)
      ? mesh.material.map((m) => m?.name || "").join(" ")
      : mesh.material?.name || "";
    const combined = `${mesh.name || ""} ${matNames}`;

    if (GRAPHIC_NAME_RE.test(combined)) {
      graphicMeshes.push(mesh);
      continue;
    }

    if (SHIRT_NAME_RE.test(combined)) {
      shirtMeshes.push(mesh);
    }
  }

  if (shirtMeshes.length === 0) {
    const likelyGarment = allMeshes.filter((mesh) => {
      const matNames = Array.isArray(mesh.material)
        ? mesh.material.map((m) => m?.name || "").join(" ")
        : mesh.material?.name || "";
      return !NON_SHIRT_NAME_RE.test(`${mesh.name || ""} ${matNames}`);
    });
    if (likelyGarment.length > 0) {
      shirtMeshes.push(...likelyGarment);
    } else if (allMeshes.length > 0) {
      shirtMeshes.push(allMeshes[0]);
    }
  }

  return { graphicMeshes, shirtMeshes, allMeshNames };
}

export interface CompositeTextureOptions {
  colorHex: string;
  graphicImage: HTMLImageElement | null;
  scale?: number;
  offsetX?: number;
  offsetY?: number;
  flipY?: boolean;
  size?: number;
}

/**
 * Generates an sRGB CanvasTexture combining the selected fabric colour and an uploaded
 * transparent PNG graphic positioned inside the front-chest print area.
 */
export function createCompositedShirtTexture({
  colorHex,
  graphicImage,
  scale = 0.34,
  offsetX = 0,
  offsetY = 0,
  flipY = false,
  size = 1024,
}: CompositeTextureOptions): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, size, size);

  if (graphicImage && graphicImage.naturalWidth > 0 && graphicImage.naturalHeight > 0) {
    const aspect = graphicImage.naturalWidth / graphicImage.naturalHeight;
    const targetW = size * Math.min(0.8, Math.max(0.1, scale));
    const targetH = targetW / aspect;
    const centerX = size * (0.5 + offsetX);
    const centerY = size * (0.44 + offsetY);

    ctx.drawImage(
      graphicImage,
      centerX - targetW / 2,
      centerY - targetH / 2,
      targetW,
      targetH
    );
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = flipY;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export interface SupportedVideoFormat {
  mimeType: string;
  extension: "mp4" | "webm";
  label: string;
}

const CANDIDATE_VIDEO_FORMATS: readonly SupportedVideoFormat[] = [
  { mimeType: "video/mp4;codecs=avc1.42E01E", extension: "mp4", label: "MP4 (H.264)" },
  { mimeType: "video/mp4", extension: "mp4", label: "MP4" },
  { mimeType: "video/webm;codecs=vp9", extension: "webm", label: "WebM (VP9)" },
  { mimeType: "video/webm;codecs=vp8", extension: "webm", label: "WebM (VP8)" },
  { mimeType: "video/webm", extension: "webm", label: "WebM" },
];

export function detectSupportedExportFormats(): SupportedVideoFormat[] {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return [];
  }
  return CANDIDATE_VIDEO_FORMATS.filter((fmt) => {
    try {
      return MediaRecorder.isTypeSupported(fmt.mimeType);
    } catch {
      return false;
    }
  });
}

export function isPngFile(file: Pick<File, "type" | "name">): boolean {
  if (file.type === "image/png") return true;
  return /\.png$/i.test(file.name);
}
