/**
 * IndexedDB persistence for Custom Studio drafts.
 * Preserves full design state (garment, colour, size, prints, positions, and uploaded artwork refs)
 * across page reloads and auth login prompts without sending base64 payloads over the wire.
 */

import type { PlacementKey, PrintSide } from "./config";

const DB_NAME = "district19_studio_db";
const DB_VERSION = 1;
const STORE_NAME = "studio_drafts";
export const ACTIVE_DRAFT_KEY = "active_draft";

export interface SerializedStudioPrint {
  placementKey: PlacementKey;
  type: "image" | "text";
  artworkUrl?: string;
  fileName?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  text?: string;
  fontKey?: string;
  color?: string;
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
  rotation: number;
}

export interface StudioDraftState {
  draftKey: string;
  garmentSlug: string;
  colorName: string;
  colorHex?: string;
  size: string;
  gsm: number;
  quantity: number;
  activeSide: PrintSide;
  selectedPlacements: PlacementKey[];
  selectedPrintKey: PlacementKey;
  prints: SerializedStudioPrint[];
  updatedAt: number;
}

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is unavailable"));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "draftKey" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Failed to open IndexedDB"));
  });
}

export async function saveStudioDraftToIdb(draft: StudioDraftState): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({
        ...draft,
        draftKey: draft.draftKey || ACTIVE_DRAFT_KEY,
        updatedAt: draft.updatedAt || Date.now(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback to sessionStorage if IndexedDB is blocked in private mode
    try {
      sessionStorage.setItem(`d19_studio_${draft.draftKey || ACTIVE_DRAFT_KEY}`, JSON.stringify(draft));
    } catch {
      // Ignore
    }
  }
}

export async function loadStudioDraftFromIdb(
  draftKey: string = ACTIVE_DRAFT_KEY
): Promise<StudioDraftState | null> {
  try {
    const db = await openStudioDb();
    const result = await new Promise<StudioDraftState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(draftKey);
      req.onsuccess = () => resolve((req.result as StudioDraftState) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (result) return result;
  } catch {
    // Try fallback
  }

  try {
    const fallback = sessionStorage.getItem(`d19_studio_${draftKey}`);
    return fallback ? (JSON.parse(fallback) as StudioDraftState) : null;
  } catch {
    return null;
  }
}

export async function clearStudioDraftFromIdb(draftKey: string = ACTIVE_DRAFT_KEY): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(draftKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }

  try {
    sessionStorage.removeItem(`d19_studio_${draftKey}`);
  } catch {
    // Ignore
  }
}
