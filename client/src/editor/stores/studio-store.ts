import { create } from "zustand";
import type { ProductSize } from "@/types/domain";
import type {
  PrintSurface,
  StudioAssetRef,
  StudioDpiWarning,
  StudioLayerItem,
} from "../types/studio.types";
import { hydrateSnapshotSrc, stripHeavySrcFromSnapshot } from "../utils/print-area";

const EMPTY_SURFACE_JSON = (): Record<string, unknown> => ({
  version: "6.5.4",
  objects: [],
});

interface SurfaceHistory {
  past: Record<string, unknown>[];
  future: Record<string, unknown>[];
}

interface StudioState {
  productId: string;
  title: string;
  garmentColor: string;
  garmentSize: ProductSize;
  activeSurface: PrintSurface;
  zoom: number;
  showPrintGuides: boolean;
  savedDesignId: string | null;
  currentVersionNumber: number | null;
  surfaceJsons: Record<PrintSurface, Record<string, unknown>>;
  historyBySurface: Record<PrintSurface, SurfaceHistory>;
  layers: StudioLayerItem[];
  selectedLayerId: string | null;
  assetRefs: StudioAssetRef[];
  dpiWarnings: StudioDpiWarning[];
  assetDataCache: Map<string, string>;

  initStudio: (params: {
    productId: string;
    garmentColor: string;
    garmentSize: ProductSize;
    designId?: string | null;
    versionNumber?: number | null;
    title?: string;
    surfaceJsons?: Partial<Record<PrintSurface, Record<string, unknown>>>;
    assetRefs?: StudioAssetRef[];
    dpiWarnings?: StudioDpiWarning[];
  }) => void;
  setTitle: (title: string) => void;
  setGarmentColor: (color: string) => void;
  setGarmentSize: (size: ProductSize) => void;
  setActiveSurface: (surface: PrintSurface) => void;
  setZoom: (zoom: number) => void;
  setShowPrintGuides: (show: boolean) => void;
  setLayers: (layers: StudioLayerItem[]) => void;
  setSelectedLayerId: (id: string | null) => void;
  addAssetRef: (asset: StudioAssetRef) => void;
  setDpiWarnings: (warnings: StudioDpiWarning[]) => void;
  setSavedMetadata: (designId: string, versionNumber: number) => void;
  commitSurfaceSnapshot: (surface: PrintSurface, rawJson: Record<string, unknown>) => void;
  undo: (surface: PrintSurface) => Record<string, unknown> | null;
  redo: (surface: PrintSurface) => Record<string, unknown> | null;
  canUndo: (surface: PrintSurface) => boolean;
  canRedo: (surface: PrintSurface) => boolean;
}

const createInitialSurfaces = (): Record<PrintSurface, Record<string, unknown>> => ({
  front: EMPTY_SURFACE_JSON(),
  back: EMPTY_SURFACE_JSON(),
  left_sleeve: EMPTY_SURFACE_JSON(),
  right_sleeve: EMPTY_SURFACE_JSON(),
});

const createInitialHistory = (): Record<PrintSurface, SurfaceHistory> => ({
  front: { past: [], future: [] },
  back: { past: [], future: [] },
  left_sleeve: { past: [], future: [] },
  right_sleeve: { past: [], future: [] },
});

export const useStudioStore = create<StudioState>((set, get) => ({
  productId: "",
  title: "Untitled District19 Custom",
  garmentColor: "Obsidian Black",
  garmentSize: "L",
  activeSurface: "front",
  zoom: 1,
  showPrintGuides: true,
  savedDesignId: null,
  currentVersionNumber: null,
  surfaceJsons: createInitialSurfaces(),
  historyBySurface: createInitialHistory(),
  layers: [],
  selectedLayerId: null,
  assetRefs: [],
  dpiWarnings: [],
  assetDataCache: new Map(),

  initStudio: ({
    productId,
    garmentColor,
    garmentSize,
    designId = null,
    versionNumber = null,
    title = "Untitled District19 Custom",
    surfaceJsons,
    assetRefs = [],
    dpiWarnings = [],
  }) => {
    const base = createInitialSurfaces();
    if (surfaceJsons) {
      (["front", "back", "left_sleeve", "right_sleeve"] as PrintSurface[]).forEach((s) => {
        if (surfaceJsons[s]) {
          base[s] = surfaceJsons[s]!;
        }
      });
    }
    set({
      productId,
      garmentColor,
      garmentSize,
      savedDesignId: designId,
      currentVersionNumber: versionNumber,
      title,
      activeSurface: "front",
      zoom: 1,
      surfaceJsons: base,
      historyBySurface: createInitialHistory(),
      layers: [],
      selectedLayerId: null,
      assetRefs,
      dpiWarnings,
      assetDataCache: new Map(),
    });
  },

  setTitle: (title) => set({ title }),
  setGarmentColor: (garmentColor) => set({ garmentColor }),
  setGarmentSize: (garmentSize) => set({ garmentSize }),
  setActiveSurface: (activeSurface) => set({ activeSurface, selectedLayerId: null }),
  setZoom: (zoom) => set({ zoom: Math.min(2, Math.max(0.5, Number(zoom.toFixed(2)))) }),
  setShowPrintGuides: (showPrintGuides) => set({ showPrintGuides }),
  setLayers: (layers) => set({ layers }),
  setSelectedLayerId: (selectedLayerId) => set({ selectedLayerId }),
  addAssetRef: (asset) =>
    set((state) => ({
      assetRefs: state.assetRefs.some((a) => a.path === asset.path)
        ? state.assetRefs
        : [asset, ...state.assetRefs],
    })),
  setDpiWarnings: (dpiWarnings) => set({ dpiWarnings }),
  setSavedMetadata: (savedDesignId, currentVersionNumber) =>
    set({ savedDesignId, currentVersionNumber }),

  commitSurfaceSnapshot: (surface, rawJson) => {
    const { surfaceJsons, historyBySurface, assetDataCache } = get();
    const compactPrev = stripHeavySrcFromSnapshot(surfaceJsons[surface], assetDataCache);
    const compactNext = stripHeavySrcFromSnapshot(rawJson, assetDataCache);

    if (JSON.stringify(compactPrev) === JSON.stringify(compactNext)) {
      return;
    }

    const prevHistory = historyBySurface[surface];
    const nextPast = [...prevHistory.past, compactPrev].slice(-30);

    set({
      surfaceJsons: {
        ...surfaceJsons,
        [surface]: rawJson,
      },
      historyBySurface: {
        ...historyBySurface,
        [surface]: {
          past: nextPast,
          future: [],
        },
      },
    });
  },

  undo: (surface) => {
    const { historyBySurface, surfaceJsons, assetDataCache } = get();
    const hist = historyBySurface[surface];
    if (hist.past.length === 0) return null;

    const targetCompact = hist.past[hist.past.length - 1];
    const currentCompact = stripHeavySrcFromSnapshot(surfaceJsons[surface], assetDataCache);
    const restored = hydrateSnapshotSrc(targetCompact, assetDataCache);

    set({
      surfaceJsons: {
        ...surfaceJsons,
        [surface]: restored,
      },
      historyBySurface: {
        ...historyBySurface,
        [surface]: {
          past: hist.past.slice(0, -1),
          future: [currentCompact, ...hist.future].slice(0, 30),
        },
      },
    });
    return restored;
  },

  redo: (surface) => {
    const { historyBySurface, surfaceJsons, assetDataCache } = get();
    const hist = historyBySurface[surface];
    if (hist.future.length === 0) return null;

    const targetCompact = hist.future[0];
    const currentCompact = stripHeavySrcFromSnapshot(surfaceJsons[surface], assetDataCache);
    const restored = hydrateSnapshotSrc(targetCompact, assetDataCache);

    set({
      surfaceJsons: {
        ...surfaceJsons,
        [surface]: restored,
      },
      historyBySurface: {
        ...historyBySurface,
        [surface]: {
          past: [...hist.past, currentCompact].slice(-30),
          future: hist.future.slice(1),
        },
      },
    });
    return restored;
  },

  canUndo: (surface) => get().historyBySurface[surface].past.length > 0,
  canRedo: (surface) => get().historyBySurface[surface].future.length > 0,
}));
