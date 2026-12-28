import { useCallback, useEffect, useRef } from "react";
import { Canvas, FabricImage, Textbox, loadSVGFromString, util } from "fabric";
import type { FabricObject } from "fabric";
import { toast } from "sonner";
import { useStudioStore } from "../stores/studio-store";
import type {
  PrintSurface,
  StudioDpiWarning,
  StudioLayerItem,
  StudioTemplatePreset,
} from "../types/studio.types";
import {
  CANVAS_STAGE_HEIGHT,
  CANVAS_STAGE_WIDTH,
  PRINT_ZONES,
  clampObjectToPrintArea,
  computeImageDpiWarning,
  exportSurfacePrintPng,
} from "../utils/print-area";

interface TaggedObjectProps {
  d19Id?: string;
  d19Name?: string;
  d19NaturalWidth?: number;
  d19NaturalHeight?: number;
}

type StudioFabricObject = FabricObject & TaggedObjectProps;

const CUSTOM_JSON_PROPS = ["d19Id", "d19Name", "d19NaturalWidth", "d19NaturalHeight"];

function ensureObjectMeta(obj: StudioFabricObject, fallbackName: string): string {
  if (!obj.d19Id) {
    obj.d19Id = `layer-${Math.random().toString(36).slice(2, 10)}`;
  }
  if (!obj.d19Name) {
    obj.d19Name = fallbackName;
  }
  return obj.d19Id;
}

export function useFabricStudio(canvasElRef: React.RefObject<HTMLCanvasElement>) {
  const fabricRef = useRef<Canvas | null>(null);
  const hydratingRef = useRef(false);

  const activeSurface = useStudioStore((s) => s.activeSurface);
  const surfaceJsons = useStudioStore((s) => s.surfaceJsons);
  const setLayers = useStudioStore((s) => s.setLayers);
  const setSelectedLayerId = useStudioStore((s) => s.setSelectedLayerId);
  const setDpiWarnings = useStudioStore((s) => s.setDpiWarnings);
  const commitSurfaceSnapshot = useStudioStore((s) => s.commitSurfaceSnapshot);
  const undoStore = useStudioStore((s) => s.undo);
  const redoStore = useStudioStore((s) => s.redo);

  const syncLayersAndWarnings = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const surface = useStudioStore.getState().activeSurface;
    const zone = PRINT_ZONES[surface];
    const objs = canvas.getObjects() as StudioFabricObject[];

    const warnings: StudioDpiWarning[] = [];
    const items: StudioLayerItem[] = objs
      .map((obj, idx) => {
        const id = ensureObjectMeta(obj, `${obj.type || "Layer"} ${idx + 1}`);
        const locked = Boolean(obj.lockMovementX && obj.lockMovementY);
        const bound = obj.getBoundingRect();

        if (obj.d19NaturalWidth && obj.d19NaturalHeight) {
          const warn = computeImageDpiWarning({
            objectId: id,
            surface,
            naturalWidth: obj.d19NaturalWidth,
            naturalHeight: obj.d19NaturalHeight,
            renderedCanvasWidth: bound.width,
            renderedCanvasHeight: bound.height,
            zone,
          });
          if (warn) warnings.push(warn);
        }

        const asText = obj as unknown as Partial<Textbox>;
        return {
          id,
          name: obj.d19Name || `Layer ${idx + 1}`,
          type: String(obj.type || "object"),
          surface,
          visible: obj.visible !== false,
          locked,
          opacity: Number((obj.opacity ?? 1).toFixed(2)),
          left: Math.round(obj.left ?? 0),
          top: Math.round(obj.top ?? 0),
          width: Math.round(bound.width),
          height: Math.round(bound.height),
          angle: Math.round(obj.angle ?? 0),
          scaleX: Number((obj.scaleX ?? 1).toFixed(3)),
          scaleY: Number((obj.scaleY ?? 1).toFixed(3)),
          fill: typeof obj.fill === "string" ? obj.fill : undefined,
          stroke: typeof obj.stroke === "string" ? obj.stroke : undefined,
          strokeWidth: typeof obj.strokeWidth === "number" ? obj.strokeWidth : 0,
          fontFamily: typeof asText.fontFamily === "string" ? asText.fontFamily : undefined,
          fontSize: typeof asText.fontSize === "number" ? asText.fontSize : undefined,
          fontWeight: asText.fontWeight,
          fontStyle: typeof asText.fontStyle === "string" ? asText.fontStyle : undefined,
          underline: typeof asText.underline === "boolean" ? asText.underline : undefined,
          textAlign: typeof asText.textAlign === "string" ? asText.textAlign : undefined,
          charSpacing: typeof asText.charSpacing === "number" ? asText.charSpacing : undefined,
          lineHeight: typeof asText.lineHeight === "number" ? asText.lineHeight : undefined,
          text: typeof asText.text === "string" ? asText.text : undefined,
        };
      })
      .reverse();

    setLayers(items);
    const otherWarnings = useStudioStore
      .getState()
      .dpiWarnings.filter((w) => w.surface !== surface);
    setDpiWarnings([...otherWarnings, ...warnings]);

    const active = canvas.getActiveObject() as StudioFabricObject | undefined;
    setSelectedLayerId(active?.d19Id ?? null);
  }, [setDpiWarnings, setLayers, setSelectedLayerId]);

  const serializeCurrentCanvas = useCallback((): Record<string, unknown> => {
    const canvas = fabricRef.current;
    if (!canvas) return { version: "6.5.4", objects: [] };
    return (canvas as unknown as { toObject: (props: string[]) => Record<string, unknown> }).toObject(
      CUSTOM_JSON_PROPS
    );
  }, []);

  const persistSnapshot = useCallback(() => {
    if (hydratingRef.current) return;
    const surface = useStudioStore.getState().activeSurface;
    commitSurfaceSnapshot(surface, serializeCurrentCanvas());
    syncLayersAndWarnings();
  }, [commitSurfaceSnapshot, serializeCurrentCanvas, syncLayersAndWarnings]);

  // Initialize Fabric.js v6 canvas once
  useEffect(() => {
    const el = canvasElRef.current;
    if (!el || fabricRef.current) return;

    const canvas = new Canvas(el, {
      width: CANVAS_STAGE_WIDTH,
      height: CANVAS_STAGE_HEIGHT,
      preserveObjectStacking: true,
      selectionColor: "rgba(251, 191, 36, 0.14)",
      selectionBorderColor: "#FBBF24",
      selectionLineWidth: 1.5,
    });
    fabricRef.current = canvas;

    const handleModified = (evt: { target?: FabricObject }) => {
      if (evt.target) {
        const zone = PRINT_ZONES[useStudioStore.getState().activeSurface];
        clampObjectToPrintArea(evt.target, zone);
      }
      persistSnapshot();
    };

    const handleSelection = () => {
      const active = canvas.getActiveObject() as StudioFabricObject | undefined;
      setSelectedLayerId(active?.d19Id ?? null);
      syncLayersAndWarnings();
    };

    canvas.on("object:modified", handleModified);
    canvas.on("text:changed", persistSnapshot);
    canvas.on("selection:created", handleSelection);
    canvas.on("selection:updated", handleSelection);
    canvas.on("selection:cleared", () => setSelectedLayerId(null));

    return () => {
      canvas.dispose();
      fabricRef.current = null;
    };
  }, [canvasElRef, persistSnapshot, setSelectedLayerId, syncLayersAndWarnings]);

  // Load surface JSON whenever activeSurface switches
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const targetJson = surfaceJsons[activeSurface] ?? { version: "6.5.4", objects: [] };

    hydratingRef.current = true;
    canvas
      .loadFromJSON(targetJson)
      .then(() => {
        canvas.renderAll();
        syncLayersAndWarnings();
      })
      .finally(() => {
        hydratingRef.current = false;
      });
  }, [activeSurface, syncLayersAndWarnings]);

  const loadJsonIntoActiveCanvas = useCallback(
    async (json: Record<string, unknown>) => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      hydratingRef.current = true;
      try {
        await canvas.loadFromJSON(json);
        canvas.renderAll();
        syncLayersAndWarnings();
      } finally {
        hydratingRef.current = false;
      }
    },
    [syncLayersAndWarnings]
  );

  const handleUndo = useCallback(async () => {
    const surface = useStudioStore.getState().activeSurface;
    const restored = undoStore(surface);
    if (restored) {
      await loadJsonIntoActiveCanvas(restored);
    }
  }, [loadJsonIntoActiveCanvas, undoStore]);

  const handleRedo = useCallback(async () => {
    const surface = useStudioStore.getState().activeSurface;
    const restored = redoStore(surface);
    if (restored) {
      await loadJsonIntoActiveCanvas(restored);
    }
  }, [loadJsonIntoActiveCanvas, redoStore]);

  const addTextLayer = useCallback(
    (opts?: { text?: string; fontFamily?: string; fill?: string; fontSize?: number }) => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const zone = PRINT_ZONES[useStudioStore.getState().activeSurface];
      const tb = new Textbox(opts?.text ?? "DISTRICT19", {
        left: zone.rect.left + zone.rect.width * 0.12,
        top: zone.rect.top + zone.rect.height * 0.25,
        width: zone.rect.width * 0.76,
        fontFamily: opts?.fontFamily ?? "Impact",
        fontSize: opts?.fontSize ?? 34,
        fill: opts?.fill ?? "#FBBF24",
        textAlign: "center",
        fontWeight: "bold",
        cornerColor: "#FBBF24",
        borderColor: "#FBBF24",
        transparentCorners: false,
      }) as unknown as StudioFabricObject;

      ensureObjectMeta(tb, "Typography Layer");
      clampObjectToPrintArea(tb, zone);
      canvas.add(tb);
      canvas.setActiveObject(tb);
      canvas.renderAll();
      persistSnapshot();
    },
    [persistSnapshot]
  );

  const addImageUrl = useCallback(
    async (
      url: string,
      meta: { name: string; naturalWidth?: number | null; naturalHeight?: number | null }
    ) => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const zone = PRINT_ZONES[useStudioStore.getState().activeSurface];

      const img = (await FabricImage.fromURL(url, {
        crossOrigin: "anonymous",
      })) as unknown as StudioFabricObject;

      const natW = meta.naturalWidth || img.width || 600;
      const natH = meta.naturalHeight || img.height || 600;
      const fitScale = Math.min(
        (zone.rect.width * 0.75) / Math.max(1, img.width || 1),
        (zone.rect.height * 0.75) / Math.max(1, img.height || 1),
        1
      );

      img.set({
        left: zone.rect.left + (zone.rect.width - (img.width || 100) * fitScale) / 2,
        top: zone.rect.top + (zone.rect.height - (img.height || 100) * fitScale) / 2,
        scaleX: fitScale,
        scaleY: fitScale,
        cornerColor: "#FBBF24",
        borderColor: "#FBBF24",
        transparentCorners: false,
      });
      img.d19NaturalWidth = natW;
      img.d19NaturalHeight = natH;
      ensureObjectMeta(img, meta.name);

      clampObjectToPrintArea(img, zone);
      canvas.add(img);
      canvas.setActiveObject(img);
      canvas.renderAll();
      persistSnapshot();
    },
    [persistSnapshot]
  );

  const addSvgMarkup = useCallback(
    async (svgString: string, name: string) => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const zone = PRINT_ZONES[useStudioStore.getState().activeSurface];

      const parsed = await loadSVGFromString(svgString);
      const validObjects = parsed.objects.filter((o): o is NonNullable<typeof o> => Boolean(o));
      const grouped = util.groupSVGElements(validObjects, parsed.options) as unknown as StudioFabricObject;

      const scale = Math.min(
        (zone.rect.width * 0.55) / Math.max(1, grouped.width || 100),
        (zone.rect.height * 0.55) / Math.max(1, grouped.height || 1)
      );

      grouped.set({
        left: zone.rect.left + (zone.rect.width - (grouped.width || 100) * scale) / 2,
        top: zone.rect.top + (zone.rect.height - (grouped.height || 100) * scale) / 2,
        scaleX: scale,
        scaleY: scale,
        cornerColor: "#FBBF24",
        borderColor: "#FBBF24",
        transparentCorners: false,
      });
      ensureObjectMeta(grouped, name);
      clampObjectToPrintArea(grouped, zone);
      canvas.add(grouped);
      canvas.setActiveObject(grouped);
      canvas.renderAll();
      persistSnapshot();
    },
    [persistSnapshot]
  );

  const applyTemplatePreset = useCallback(
    (preset: StudioTemplatePreset) => {
      const state = useStudioStore.getState();
      if (state.activeSurface !== preset.surface) {
        state.setActiveSurface(preset.surface);
      }
      setTimeout(() => {
        addTextLayer({
          text: preset.text,
          fontFamily: preset.fontFamily,
          fill: preset.fill,
          fontSize: preset.surface === "left_sleeve" ? 22 : 30,
        });
      }, 60);
    },
    [addTextLayer]
  );

  const updateSelectedObject = useCallback(
    (patch: Record<string, unknown>) => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const active = canvas.getActiveObject();
      if (!active) return;

      active.set(patch);
      clampObjectToPrintArea(active, PRINT_ZONES[useStudioStore.getState().activeSurface]);
      canvas.renderAll();
      persistSnapshot();
    },
    [persistSnapshot]
  );

  const alignSelected = useCallback(
    (alignment: "left" | "center" | "right" | "top" | "middle" | "bottom") => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const active = canvas.getActiveObject();
      if (!active) return;

      const zone = PRINT_ZONES[useStudioStore.getState().activeSurface].rect;
      const bound = active.getBoundingRect();
      let left = active.left ?? 0;
      let top = active.top ?? 0;

      if (alignment === "left") left += zone.left - bound.left;
      if (alignment === "center") left += zone.left + (zone.width - bound.width) / 2 - bound.left;
      if (alignment === "right") left += zone.left + zone.width - (bound.left + bound.width);
      if (alignment === "top") top += zone.top - bound.top;
      if (alignment === "middle") top += zone.top + (zone.height - bound.height) / 2 - bound.top;
      if (alignment === "bottom") top += zone.top + zone.height - (bound.top + bound.height);

      active.set({ left, top });
      active.setCoords();
      canvas.renderAll();
      persistSnapshot();
    },
    [persistSnapshot]
  );

  const selectLayerById = useCallback(
    (layerId: string) => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const target = (canvas.getObjects() as StudioFabricObject[]).find((o) => o.d19Id === layerId);
      if (target) {
        canvas.setActiveObject(target);
        canvas.renderAll();
        setSelectedLayerId(layerId);
      }
    },
    [setSelectedLayerId]
  );

  const actOnLayer = useCallback(
    async (
      layerId: string,
      action: "forward" | "backward" | "front" | "back" | "lock" | "hide" | "duplicate" | "delete"
    ) => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const target = (canvas.getObjects() as StudioFabricObject[]).find((o) => o.d19Id === layerId);
      if (!target) return;

      if (action === "forward") canvas.bringObjectForward(target);
      else if (action === "backward") canvas.sendObjectBackwards(target);
      else if (action === "front") canvas.bringObjectToFront(target);
      else if (action === "back") canvas.sendObjectToBack(target);
      else if (action === "lock") {
        const nextLocked = !(target.lockMovementX && target.lockMovementY);
        target.set({
          lockMovementX: nextLocked,
          lockMovementY: nextLocked,
          lockScalingX: nextLocked,
          lockScalingY: nextLocked,
          lockRotation: nextLocked,
          hasControls: !nextLocked,
        });
      } else if (action === "hide") {
        target.set({ visible: target.visible === false });
        if (target.visible === false) canvas.discardActiveObject();
      } else if (action === "delete") {
        canvas.remove(target);
        canvas.discardActiveObject();
      } else if (action === "duplicate") {
        const cloned = (await target.clone()) as StudioFabricObject;
        cloned.d19Id = `layer-${Math.random().toString(36).slice(2, 10)}`;
        cloned.d19Name = `${target.d19Name || "Layer"} Copy`;
        cloned.d19NaturalWidth = target.d19NaturalWidth;
        cloned.d19NaturalHeight = target.d19NaturalHeight;
        cloned.set({ left: (target.left ?? 0) + 18, top: (target.top ?? 0) + 18 });
        clampObjectToPrintArea(cloned, PRINT_ZONES[useStudioStore.getState().activeSurface]);
        canvas.add(cloned);
        canvas.setActiveObject(cloned);
      }

      canvas.renderAll();
      persistSnapshot();
    },
    [persistSnapshot]
  );

  const exportPreviewDataUrl = useCallback((): string | undefined => {
    const canvas = fabricRef.current;
    if (!canvas) return undefined;
    try {
      return canvas.toDataURL({ format: "png", multiplier: 0.6 });
    } catch {
      toast.error("Could not render preview image for tainted external media.");
      return undefined;
    }
  }, []);

  const exportAllProductionSurfaces = useCallback(async () => {
    // Ensure current canvas is synced to store first
    const currentJson = serializeCurrentCanvas();
    const state = useStudioStore.getState();
    const merged: Record<PrintSurface, Record<string, unknown>> = {
      ...state.surfaceJsons,
      [state.activeSurface]: currentJson,
    };

    const surfaces: Array<{
      surface: PrintSurface;
      pngDataUrl: string;
      widthCm: number;
      heightCm: number;
      dpi: number;
    }> = [];

    for (const surfaceKey of Object.keys(PRINT_ZONES) as PrintSurface[]) {
      const zone = PRINT_ZONES[surfaceKey];
      const pngDataUrl = await exportSurfacePrintPng(merged[surfaceKey], zone, 1200);
      if (pngDataUrl) {
        surfaces.push({
          surface: surfaceKey,
          pngDataUrl,
          widthCm: zone.widthCm,
          heightCm: zone.heightCm,
          dpi: 300,
        });
      }
    }

    return { mergedCanvasJson: merged, surfaces };
  }, [serializeCurrentCanvas]);

  const setActiveSurface = useStudioStore((s) => s.setActiveSurface);

  const switchSurface = useCallback(
    (nextSurface: PrintSurface) => {
      const current = useStudioStore.getState().activeSurface;
      if (current === nextSurface) return;
      persistSnapshot();
      setActiveSurface(nextSurface);
    },
    [persistSnapshot, setActiveSurface]
  );

  return {
    switchSurface,
    handleUndo,
    handleRedo,
    addTextLayer,
    addImageUrl,
    addSvgMarkup,
    applyTemplatePreset,
    updateSelectedObject,
    alignSelected,
    selectLayerById,
    actOnLayer,
    exportPreviewDataUrl,
    exportAllProductionSurfaces,
    serializeCurrentCanvas,
  };
}
