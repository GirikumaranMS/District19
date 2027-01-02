"use client";

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Upload,
  ShoppingBag,
  Check,
  Trash2,
  Bell,
  X,
  AlertCircle,
  Plus,
  Minus,
  Type,
  ImageIcon,
  RotateCcw,
  AlignHorizontalJustifyCenter,
  Loader2,
  Rotate3d,
  RefreshCw,
} from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { useStoreTheme } from "@/lib/store/store-theme-context";
import { siteConfig, getWhatsAppLink } from "@/config/site";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { InstagramGlyph } from "@/components/ui/BrandSocialGlyphs";
import { InstagramDmLink } from "@/components/ui/InstagramDmProvider";
import { Button } from "@/components/ui/Button";
import DesignOverlay from "@/components/customize/DesignOverlay";
import type { GarmentMockupHandle } from "@/components/customize/GarmentMockup";
import type { Artwork, RectPct, StudioPrint, ViewMode } from "@/components/customize/types";
import {
  PLACEMENT_KEYS,
  PRINT_REGIONS,
  TEXT_COLORS,
  TEXT_FONTS,
  MAX_TEXT_LENGTH,
  clampPrint,
  dpiQuality,
  effectiveDpi,
  fitArtworkToBox,
  garmentKindFromSlug,
  getPlacementPreset,
  getSidePrintRegion,
  isSleevePlacement,
  resolveDeepLinkPlacements,
  round1,
  type GarmentKind,
  type PlacementKey,
  type PrintGeometry,
  type PrintSide,
  type TextFontKey,
} from "@/lib/customizer/config";
import {
  getGarmentCutoutThumbnail,
  getMockupViewConfig,
  getSleevePrintArea,
  printAreaToContainerPct,
} from "@/lib/customizer/mockups";
import {
  CUSTOM_COLOR_CONFIG,
  formatWeightPriceDelta,
  getDefaultWeightOption,
  getGarmentConfig,
  getWeightTierLabel,
  isWeightAvailableForColor,
  type FabricWeightOption,
  type GarmentViewSpec,
  type SleevePrintsConfig,
} from "@/config/garments";
import { getPrintZoneById } from "@/config/print-zones";
import { FabricWeightSelector } from "@/components/customize/FabricWeightSelector";
import { PlacementsSection } from "@/components/customize/PlacementsSection";
import { placementReducer, sortPlacements } from "@/lib/customizer/placements-reducer";
import {
  formatColorHeaderLabel,
  formatCustomColorName,
  isValidHexColor,
  normalizeHexColor,
  type StudioColorOption,
} from "@/lib/customizer/colors";
import CustomColorPopover from "@/components/customize/CustomColorPopover";
import {
  computeCustomUnitPrice,
  getPlacementPrice,
  isPlacementEnabled,
  type PrintPricingEntry,
} from "@/lib/customizer/pricing";
import { drawSideDesign, forgetImage, loadImage, renderTextArtwork } from "@/lib/customizer/render-design";
import type { CustomPrintPayload } from "@/lib/customizer/design-schema";
import { useAuth } from "@/lib/store/auth-context";
import { uploadImage } from "@/lib/storage/upload-client";
import {
  ACTIVE_DRAFT_KEY,
  loadStudioDraftFromIdb,
  saveStudioDraftToIdb,
  type SerializedStudioPrint,
  type StudioDraftState,
} from "@/lib/customizer/draft-idb";

const GarmentMockup = dynamic(() => import("@/components/customize/GarmentMockup"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-4 rounded-2xl bg-neutral-200/80 animate-pulse" aria-hidden="true" />
  ),
});

interface DBSize {
  size: string;
  available: number;
  inStock: boolean;
}

interface DBGarment {
  id: string;
  name: string;
  slug: string;
  basePrice: number;
  thumbnail?: string;
  views?: {
    front: GarmentViewSpec | null;
    back: GarmentViewSpec | null;
    side: GarmentViewSpec | null;
    model360?: string | null;
  };
  sleevePrints?: SleevePrintsConfig;
  exclusions?: string[];
  defaultWeightGsm?: number;
  unavailableWeightsByColor?: Record<string, number[]>;
  colors: StudioColorOption[];
  sizes: DBSize[];
  gsms: number[];
  fabricWeights?: FabricWeightOption[];
}

interface CustomizerOptionsResponse {
  success: boolean;
  message?: string;
  code?: string;
  garments: DBGarment[];
  printPricing: PrintPricingEntry[];
  bulkTiers: Array<{ minQuantity: number; discountPercent: number }>;
  printMethods: Array<{ id: string; name: string; extraPrice: number }>;
  customColorConfig?: {
    surcharge: number;
    showDisclaimer: boolean;
    disclaimerText: string;
  };
}

/** Preview stage aspect (width / height); must match the `aspect-[4/5]` box below. */
const STAGE_ASPECT = 4 / 5;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function initialPrints(kind: GarmentKind): Record<PlacementKey, StudioPrint> {
  const out = {} as Record<PlacementKey, StudioPrint>;
  for (const key of PLACEMENT_KEYS) {
    const p = getPlacementPreset(key, kind);
    out[key] = {
      key,
      xCm: p.defaultXCm,
      yCm: p.defaultYCm,
      widthCm: p.defaultWidthCm,
      heightCm: p.defaultHeightCm,
      rotation: 0,
      artwork: null,
    };
  }
  return out;
}

function geometryOf(p: StudioPrint): PrintGeometry {
  return { xCm: p.xCm, yCm: p.yCm, widthCm: p.widthCm, heightCm: p.heightCm, rotation: p.rotation };
}

function getGarmentSideRegion(kind: GarmentKind, side: PrintSide) {
  return side === "side" ? getSidePrintRegion(kind) : PRINT_REGIONS[kind][side];
}

export default function CustomizeStudioPage() {
  const { addItem } = useCart();
  const { user, consumeIntentFor, showToast } = useAuth();
  const draftReadyRef = useRef(false);

  // Database-driven options
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadErrorMessage, setLoadErrorMessage] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [options, setOptions] = useState<CustomizerOptionsResponse>({
    success: false,
    garments: [],
    printPricing: [],
    bulkTiers: [],
    printMethods: [],
  });

  // Theme & Product selection
  const { isLight: isStoreLight } = useStoreTheme();
  const [selectedGarment, setSelectedGarment] = useState<DBGarment | null>(null);
  const [selectedColor, setSelectedColor] = useState<StudioColorOption | null>(null);
  const [isColorPopoverOpen, setIsColorPopoverOpen] = useState(false);
  const customColorBtnRef = useRef<HTMLButtonElement>(null);
  const [selectedGsm, setSelectedGsm] = useState<number>(240);
  const [weightNotice, setWeightNotice] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>("L");
  const [quantity, setQuantity] = useState(1);

  // Prints & design
  const garmentKind: GarmentKind = garmentKindFromSlug(selectedGarment?.slug);
  const [prints, setPrints] = useState<Record<PlacementKey, StudioPrint>>(() => initialPrints("tee"));
  const [placementState, dispatchPlacement] = useReducer(placementReducer, {
    activePlacements: ["front_custom"],
    selectedPrintKey: "front_custom",
    pendingRemoveKey: null,
  });
  const { activePlacements, selectedPrintKey, pendingRemoveKey } = placementState;
  const [mirrorOtherSleeve, setMirrorOtherSleeve] = useState(false);
  const [designTab, setDesignTab] = useState<"upload" | "text">("upload");
  const [textDraft, setTextDraft] = useState({ fontKey: TEXT_FONTS[0].key as TextFontKey, color: "#FFFFFF" });
  const [uploadErrors, setUploadErrors] = useState<Partial<Record<PlacementKey, string>>>({});
  const [isDragOver, setIsDragOver] = useState(false);
  const filesRef = useRef(new Map<string, File>());
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preview
  const [viewMode, setViewMode] = useState<ViewMode>("front");
  const [sideSleeve, setSideSleeve] = useState<"left" | "right">("left");
  const [controlled360Angle, setControlled360Angle] = useState<number | undefined>(undefined);
  const [showPrintArea, setShowPrintArea] = useState(true);
  const [canvases, setCanvases] = useState<{
    front: HTMLCanvasElement;
    back: HTMLCanvasElement;
    leftSleeve: HTMLCanvasElement;
    rightSleeve: HTMLCanvasElement;
  } | null>(null);
  const [designVersion, setDesignVersion] = useState(0);
  const stageApiRef = useRef<GarmentMockupHandle | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  // Out of Stock "Notify Me" Modal State
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifySize, setNotifySize] = useState("");
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [notifySuccess, setNotifySuccess] = useState(false);
  const [notifyError, setNotifyError] = useState("");

  // Cart action
  const [isAdding, setIsAdding] = useState(false);
  const [cartError, setCartError] = useState("");
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [noCustomModalOpen, setNoCustomModalOpen] = useState(false);
  const step04Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!noCustomModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNoCustomModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [noCustomModalOpen]);

  // ------------------------------------------------------------------ load
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadOptions() {
      try {
        setLoading(true);
        setLoadError(false);
        setLoadErrorMessage("");
        const res = await fetch("/api/customizer/options", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data: CustomizerOptionsResponse = await res.json();
        if (cancelled) return;
        if (!res.ok || !data.success || !Array.isArray(data.garments)) {
          throw new Error(data.message || `Custom Studio options request failed (${res.status}).`);
        }

        setOptions(data);
        if (data.garments.length > 0) {
            const firstGarment = data.garments[0];
            setSelectedGarment(firstGarment);
            setPrints(initialPrints(garmentKindFromSlug(firstGarment.slug)));
            const greenColor = firstGarment.colors.find((c) => c.name.toLowerCase().includes("green"));
            setSelectedColor(greenColor || firstGarment.colors[0] || null);
            const firstDefault =
              firstGarment.fabricWeights?.find((w) => w.isDefault && w.enabled)?.gsm ??
              firstGarment.defaultWeightGsm ??
              firstGarment.gsms?.[0];
            if (firstDefault) setSelectedGsm(firstDefault);
            const sizeL = firstGarment.sizes.find((s) => s.size === "L" && s.inStock);
            const fallbackSize = firstGarment.sizes.find((s) => s.inStock);
            if (sizeL) setSelectedSize(sizeL.size);
            else if (fallbackSize) setSelectedSize(fallbackSize.size);

            // Restore saved Custom Studio draft from IndexedDB (e.g. after login or reload)
            const savedDraft = await loadStudioDraftFromIdb(ACTIVE_DRAFT_KEY);
            if (savedDraft) {
              const draftGarment = data.garments.find((g) => g.slug === savedDraft.garmentSlug) || firstGarment;
              const draftKind = garmentKindFromSlug(draftGarment.slug);
              setSelectedGarment(draftGarment);
              const presetMatch = draftGarment.colors.find(
                (c) => c.name.toLowerCase() === savedDraft.colorName.toLowerCase()
              );
              const validCustomHex =
                savedDraft.colorHex && isValidHexColor(savedDraft.colorHex)
                  ? normalizeHexColor(savedDraft.colorHex)
                  : null;
              if (presetMatch) {
                setSelectedColor(presetMatch);
              } else if (validCustomHex) {
                setSelectedColor({
                  hex: validCustomHex,
                  name: formatCustomColorName(validCustomHex),
                  isCustom: true,
                });
              } else if (draftGarment.colors[0]) {
                setSelectedColor(draftGarment.colors[0]);
              }
              const availGsms = (draftGarment.fabricWeights || [])
                .filter((w) => w.enabled)
                .map((w) => w.gsm);
              const gsmsList = availGsms.length > 0 ? availGsms : draftGarment.gsms || [];
              const draftDefault =
                draftGarment.fabricWeights?.find((w) => w.isDefault && w.enabled)?.gsm ??
                draftGarment.defaultWeightGsm ??
                gsmsList[0];
              if (gsmsList.includes(savedDraft.gsm)) setSelectedGsm(savedDraft.gsm);
              else if (draftDefault) setSelectedGsm(draftDefault);
              if (savedDraft.size) setSelectedSize(savedDraft.size);
              if (savedDraft.quantity > 0) setQuantity(savedDraft.quantity);
              if (Array.isArray(savedDraft.selectedPlacements)) {
                dispatchPlacement({ type: "SET_ALL", placements: savedDraft.selectedPlacements });
              }
              if (savedDraft.selectedPrintKey) {
                dispatchPlacement({ type: "SELECT", key: savedDraft.selectedPrintKey });
              }

              const restoredPrints = initialPrints(draftKind);
              for (const sp of savedDraft.prints || []) {
                const slot = restoredPrints[sp.placementKey];
                if (!slot) continue;
                let artwork: StudioPrint["artwork"] = null;
                if (sp.type === "text" && sp.text) {
                  const fontKey = (sp.fontKey || TEXT_FONTS[0].key) as TextFontKey;
                  const color = sp.color || "#FFFFFF";
                  const rendered = renderTextArtwork(sp.text, fontKey, color);
                  artwork = {
                    kind: "text",
                    text: sp.text,
                    fontKey,
                    color,
                    previewSrc: rendered.dataUrl,
                    naturalWidth: rendered.width,
                    naturalHeight: rendered.height,
                  };
                } else if (sp.type === "image" && sp.artworkUrl) {
                  artwork = {
                    kind: "image",
                    previewSrc: sp.artworkUrl,
                    uploadUrl: sp.artworkUrl,
                    fileName: sp.fileName || "artwork.png",
                    naturalWidth: sp.naturalWidth || 1000,
                    naturalHeight: sp.naturalHeight || 1000,
                    uploadState: "done",
                  };
                }
                restoredPrints[sp.placementKey] = {
                  ...slot,
                  xCm: sp.xCm,
                  yCm: sp.yCm,
                  widthCm: sp.widthCm,
                  heightCm: sp.heightCm,
                  rotation: sp.rotation,
                  artwork,
                };
              }
              setPrints(restoredPrints);
            }

            // Apply safe query-param deep linking (?zone=&garment=&colour=&color=&placement=)
            // when arriving from Know Your Print (<PrintPlacement360>) or Lookbook
            if (typeof window !== "undefined" && window.location.search) {
              const params = new URLSearchParams(window.location.search);
              const garmentParam = (params.get("garment") || "").trim().toLowerCase();
              const colorParam = (params.get("colour") || params.get("color") || "")
                .trim()
                .toLowerCase();
              const zoneParam = (params.get("zone") || "").trim().toLowerCase();
              const placementParam = (params.get("placement") || "").trim().toLowerCase();

              let targetGarment = savedDraft
                ? data.garments.find((g) => g.slug === savedDraft.garmentSlug) || firstGarment
                : firstGarment;

              if (garmentParam) {
                const matchedGarment = data.garments.find(
                  (g) =>
                    g.slug.toLowerCase() === garmentParam ||
                    garmentKindFromSlug(g.slug) === garmentKindFromSlug(garmentParam)
                );
                if (matchedGarment) {
                  targetGarment = matchedGarment;
                  setSelectedGarment(matchedGarment);
                  const defWeight =
                    matchedGarment.fabricWeights?.find((w) => w.isDefault && w.enabled)?.gsm ??
                    matchedGarment.defaultWeightGsm ??
                    matchedGarment.gsms?.[0];
                  if (defWeight) setSelectedGsm(defWeight);
                  const matchSz =
                    matchedGarment.sizes.find((s) => s.size === "L" && s.inStock) ||
                    matchedGarment.sizes.find((s) => s.inStock);
                  if (matchSz) setSelectedSize(matchSz.size);
                  if (!savedDraft || savedDraft.garmentSlug !== matchedGarment.slug) {
                    setPrints(initialPrints(garmentKindFromSlug(matchedGarment.slug)));
                  }
                }
              }

              if (colorParam) {
                const COLOR_ALIASES: Record<string, string[]> = {
                  olive: ["olive", "green"],
                  black: ["black", "obsidian"],
                  "obsidian-black": ["black", "obsidian"],
                  charcoal: ["charcoal", "black"],
                  bone: ["bone", "off-white", "white"],
                  "off-white": ["off-white", "white", "bone"],
                  "raw-off-white": ["white", "off-white"],
                  white: ["white", "bone"],
                  rust: ["rust", "maroon", "brown", "red"],
                  green: ["green", "olive"],
                };
                const candidates = COLOR_ALIASES[colorParam] || [colorParam];
                const matchedColor = candidates
                  .map((term) =>
                    targetGarment.colors.find((c) => c.name.toLowerCase().includes(term))
                  )
                  .find(Boolean);
                if (matchedColor) {
                  setSelectedColor(matchedColor);
                }
              }

              const targetKind = garmentKindFromSlug(targetGarment.slug);
              const sleeveCfg =
                targetGarment.sleevePrints ?? getGarmentConfig(targetGarment.slug).sleevePrints;
              const enabledKeys = PLACEMENT_KEYS.filter((k) => {
                if (!isPlacementEnabled(k, data.printPricing)) return false;
                if (isSleevePlacement(k)) {
                  return Boolean(
                    sleeveCfg?.enabled &&
                      (k === "left_sleeve" ? sleeveCfg.leftPrintArea : sleeveCfg.rightPrintArea)
                  );
                }
                return true;
              });

              const matchedZone = getPrintZoneById(zoneParam);
              if (matchedZone && enabledKeys.includes(matchedZone.studioDefaults.placementKey)) {
                const zKey = matchedZone.studioDefaults.placementKey;
                const preset = getPlacementPreset(zKey, targetKind);
                const sideRegion = getGarmentSideRegion(targetKind, preset.side);
                const clampedBox = clampPrint(
                  {
                    xCm: matchedZone.studioDefaults.xCm,
                    yCm: matchedZone.studioDefaults.yCm,
                    widthCm: matchedZone.studioDefaults.widthCm,
                    heightCm: matchedZone.studioDefaults.heightCm,
                    rotation: 0,
                  },
                  preset,
                  sideRegion
                );
                setPrints((prev) => ({
                  ...prev,
                  [zKey]: {
                    ...prev[zKey],
                    xCm: clampedBox.xCm,
                    yCm: clampedBox.yCm,
                    widthCm: clampedBox.widthCm,
                    heightCm: clampedBox.heightCm,
                    rotation: 0,
                  },
                }));
                dispatchPlacement({ type: "SET_ALL", placements: [zKey] });
                dispatchPlacement({ type: "SELECT", key: zKey });
                if (zKey === "left_sleeve") setSideSleeve("left");
                if (zKey === "right_sleeve") setSideSleeve("right");
                setShowPrintArea(true);
                setViewMode(preset.side);
              } else if (placementParam) {
                const resolved = resolveDeepLinkPlacements(placementParam).filter((k) =>
                  enabledKeys.includes(k)
                );
                if (resolved.length > 0) {
                  const firstKey = resolved[0];
                  const preset = getPlacementPreset(firstKey, targetKind);
                  dispatchPlacement({ type: "SET_ALL", placements: resolved });
                  dispatchPlacement({ type: "SELECT", key: firstKey });
                  if (firstKey === "left_sleeve") setSideSleeve("left");
                  if (firstKey === "right_sleeve") setSideSleeve("right");
                  setViewMode(preset.side);
                }
              }
            }
          }
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) return;
        console.error("Failed to load customizer DB options:", err);
        setLoadError(true);
        setLoadErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : "We couldn't reach the garment catalog. Check your connection and try again."
        );
      } finally {
        if (!cancelled) {
          draftReadyRef.current = true;
          setLoading(false);
        }
      }
    }
    loadOptions();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [loadAttempt]);

  const buildStudioDraftState = useCallback((): StudioDraftState | null => {
    if (!selectedGarment || !selectedColor) return null;
    const serializedPrints: SerializedStudioPrint[] = activePlacements
      .map((key) => prints[key])
      .filter(Boolean)
      .map((p) => {
        if (p.artwork?.kind === "text") {
          return {
            placementKey: p.key,
            type: "text" as const,
            text: p.artwork.text,
            fontKey: p.artwork.fontKey,
            color: p.artwork.color,
            xCm: p.xCm,
            yCm: p.yCm,
            widthCm: p.widthCm,
            heightCm: p.heightCm,
            rotation: p.rotation,
          };
        }
        return {
          placementKey: p.key,
          type: "image" as const,
          artworkUrl:
            p.artwork?.kind === "image"
              ? p.artwork.uploadUrl ||
                (!p.artwork.previewSrc.startsWith("blob:") ? p.artwork.previewSrc : undefined)
              : undefined,
          fileName: p.artwork?.kind === "image" ? p.artwork.fileName : undefined,
          naturalWidth: p.artwork?.naturalWidth,
          naturalHeight: p.artwork?.naturalHeight,
          xCm: p.xCm,
          yCm: p.yCm,
          widthCm: p.widthCm,
          heightCm: p.heightCm,
          rotation: p.rotation,
        };
      });

    return {
      draftKey: ACTIVE_DRAFT_KEY,
      garmentSlug: selectedGarment.slug,
      colorName: selectedColor.name,
      colorHex: selectedColor.hex,
      size: selectedSize,
      gsm: selectedGsm,
      quantity,
      activeSide: (viewMode === "back" ? "back" : "front") as PrintSide,
      selectedPlacements: activePlacements,
      selectedPrintKey,
      prints: serializedPrints,
      updatedAt: Date.now(),
    };
  }, [
    selectedGarment,
    selectedColor,
    selectedSize,
    selectedGsm,
    quantity,
    activePlacements,
    selectedPrintKey,
    prints,
    viewMode,
  ]);

  // Autosave Custom Studio draft to IndexedDB (and server when logged in) while editing
  useEffect(() => {
    if (!draftReadyRef.current || loading) return;
    const draft = buildStudioDraftState();
    if (!draft) return;

    const timer = window.setTimeout(() => {
      void saveStudioDraftToIdb(draft);
      if (user && draft.prints.some((p) => p.artworkUrl || p.text)) {
        const preview = stageApiRef.current?.capture("front") || undefined;
        fetch("/api/studio/drafts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            draftKey: draft.draftKey,
            garmentSlug: draft.garmentSlug,
            colorName: draft.colorName,
            colorHex: draft.colorHex,
            size: draft.size,
            designJson: JSON.stringify(draft),
            previewUrl: preview,
          }),
        }).catch(() => undefined);
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [loading, user, buildStudioDraftState]);

  // Resume custom_studio_save intent when returning authenticated
  useEffect(() => {
    if (!user || loading) return;
    const pending = consumeIntentFor("custom_studio_save");
    if (pending) {
      const draft = buildStudioDraftState();
      if (draft) {
        void saveStudioDraftToIdb(draft);
      }
      showToast("Your custom design was restored");
    }
  }, [user, loading, consumeIntentFor, buildStudioDraftState, showToast]);

  // Design texture canvases (client only)
  useEffect(() => {
    setCanvases({
      front: document.createElement("canvas"),
      back: document.createElement("canvas"),
      leftSleeve: document.createElement("canvas"),
      rightSleeve: document.createElement("canvas"),
    });
  }, []);

  // Release local artwork object URLs on unmount
  useEffect(() => {
    const files = filesRef.current;
    return () => {
      files.forEach((_file, url) => URL.revokeObjectURL(url));
      files.clear();
    };
  }, []);

  // ------------------------------------------------------- derived state
  const regions = PRINT_REGIONS[garmentKind];
  const activePrints = useMemo(
    () => sortPlacements(activePlacements).map((k) => prints[k]),
    [activePlacements, prints]
  );
  const hasFrontArt = activePrints.some((p) => p.artwork && getPlacementPreset(p.key, garmentKind).side === "front");
  const hasBackArt = activePrints.some((p) => p.artwork && getPlacementPreset(p.key, garmentKind).side === "back");
  const hasLeftSleeveArt = activePrints.some((p) => p.artwork && p.key === "left_sleeve");
  const hasRightSleeveArt = activePrints.some((p) => p.artwork && p.key === "right_sleeve");
  const hasSideArt = hasLeftSleeveArt || hasRightSleeveArt;
  const selectedPrint = prints[selectedPrintKey];
  const selectedPreset = getPlacementPreset(selectedPrintKey, garmentKind);

  // Redraw the 3D & 2D design textures whenever prints change.
  useEffect(() => {
    if (!canvases) return;
    let cancelled = false;
    (async () => {
      for (const side of ["front", "back"] as const) {
        const items: Array<{ geometry: PrintGeometry; image: CanvasImageSource }> = [];
        for (const p of activePrints) {
          if (!p.artwork || getPlacementPreset(p.key, garmentKind).side !== side) continue;
          try {
            items.push({ geometry: geometryOf(p), image: await loadImage(p.artwork.previewSrc) });
          } catch {
            /* unreadable image — skip */
          }
        }
        if (cancelled) return;
        drawSideDesign(canvases[side], PRINT_REGIONS[garmentKind][side], items);
      }

      const sideRegion = getSidePrintRegion(garmentKind);
      for (const [key, canvasKey] of [
        ["left_sleeve", "leftSleeve"],
        ["right_sleeve", "rightSleeve"],
      ] as const) {
        const items: Array<{ geometry: PrintGeometry; image: CanvasImageSource }> = [];
        const p = activePrints.find((ap) => ap.key === key && ap.artwork);
        if (p?.artwork) {
          try {
            items.push({ geometry: geometryOf(p), image: await loadImage(p.artwork.previewSrc) });
          } catch {
            /* unreadable image — skip */
          }
        }
        if (cancelled) return;
        drawSideDesign(canvases[canvasKey], sideRegion, items);
      }

      if (!cancelled) setDesignVersion((v) => v + 1);
    })();
    return () => {
      cancelled = true;
    };
  }, [canvases, activePrints, garmentKind]);

  // Screen rect of the visible side's print region derived from mockups.config.json & garments config.
  const editSide: PrintSide =
    viewMode === "back" ? "back" : viewMode === "side" ? "side" : "front";
  const activeRegion = getGarmentSideRegion(garmentKind, editSide);
  const regionRect: RectPct = useMemo(
    () => printAreaToContainerPct(garmentKind, editSide, STAGE_ASPECT, sideSleeve),
    [garmentKind, editSide, sideSleeve]
  );
  const imageRegionRect: RectPct = useMemo(() => {
    const pa =
      editSide === "side"
        ? getSleevePrintArea(garmentKind, sideSleeve)
        : getMockupViewConfig(garmentKind, editSide).printArea;
    return pa
      ? { left: pa.x * 100, top: pa.y * 100, width: pa.w * 100, height: pa.h * 100 }
      : regionRect;
  }, [garmentKind, editSide, sideSleeve, regionRect]);

  // ----------------------------------------------------------- handlers
  const handleSelectGarment = (g: DBGarment) => {
    setSelectedGarment(g);
    const kind = garmentKindFromSlug(g.slug);
    const fromKind = garmentKind;
    // Keep the design but re-fit every print to the new garment's print areas,
    // preserving each print's offset from the centre line (centred stays centred).
    setPrints((prev) => {
      const fresh = initialPrints(kind);
      const next = {} as Record<PlacementKey, StudioPrint>;
      for (const key of PLACEMENT_KEYS) {
        const p = prev[key];
        if (!p.artwork) {
          next[key] = fresh[key];
          continue;
        }
        const preset = getPlacementPreset(key, kind);
        const toRegion = getGarmentSideRegion(kind, preset.side);
        const fromRegion = getGarmentSideRegion(fromKind, preset.side);
        const moved = { ...geometryOf(p), xCm: toRegion.widthCm / 2 + (p.xCm - fromRegion.widthCm / 2) };
        next[key] = { ...p, ...clampPrint(moved, preset, toRegion) };
      }
      return next;
    });
    const nextSleeveCfg = g.sleevePrints ?? getGarmentConfig(g.slug).sleevePrints;
    dispatchPlacement({
      type: "SWITCH_GARMENT",
      kind,
      sleevesEnabled: Boolean(
        nextSleeveCfg?.enabled && (nextSleeveCfg.leftPrintArea || nextSleeveCfg.rightPrintArea)
      ),
    });
    const nextColor =
      g.colors.length > 0
        ? selectedColor?.isCustom
          ? selectedColor
          : g.colors.find((c) => c.name.toLowerCase() === selectedColor?.name.toLowerCase()) || g.colors[0]
        : selectedColor;
    if (g.colors.length > 0) {
      setSelectedColor(nextColor);
    }
    const gWeights =
      g.fabricWeights && g.fabricWeights.length > 0
        ? g.fabricWeights
        : getGarmentConfig(g.slug).fabricWeights;
    const defaultWeight =
      gWeights.find(
        (w) =>
          w.isDefault &&
          w.enabled &&
          isWeightAvailableForColor(g.slug, w.gsm, nextColor?.name, g.unavailableWeightsByColor)
      ) ||
      gWeights.find(
        (w) =>
          w.enabled &&
          isWeightAvailableForColor(g.slug, w.gsm, nextColor?.name, g.unavailableWeightsByColor)
      ) ||
      getDefaultWeightOption(g.slug);
    setSelectedGsm(defaultWeight.gsm);
    if (g.slug !== selectedGarment?.slug) {
      setWeightNotice("Fabric weight reset for this garment");
    }
    if (g.sizes.length > 0) {
      const matchSize = g.sizes.find((s) => s.size === selectedSize);
      if (matchSize && matchSize.inStock) {
        setSelectedSize(matchSize.size);
      } else {
        const available = g.sizes.find((s) => s.inStock);
        setSelectedSize(available ? available.size : g.sizes[0].size);
      }
    }
  };

  const releaseArtwork = useCallback((art: Artwork | null) => {
    if (!art) return;
    forgetImage(art.previewSrc);
    if (art.kind === "image") {
      URL.revokeObjectURL(art.previewSrc);
      filesRef.current.delete(art.previewSrc);
    }
  }, []);

  const syncViewForKey = useCallback(
    (key: PlacementKey, currentGarment: DBGarment | null) => {
      const k = garmentKindFromSlug(currentGarment?.slug);
      const side = getPlacementPreset(key, k).side;
      if (key === "left_sleeve") setSideSleeve("left");
      if (key === "right_sleeve") setSideSleeve("right");
      if (side === "side") {
        const regGarment = getGarmentConfig(currentGarment?.slug);
        const hasSideAsset = Boolean((currentGarment?.views?.side ?? regGarment.views.side)?.cutout);
        if (hasSideAsset) {
          setViewMode("side");
        } else {
          setControlled360Angle(key === "right_sleeve" ? 270 : 90);
          setViewMode("360");
        }
      } else {
        setViewMode((mode) => (mode === side ? mode : side));
      }
    },
    []
  );

  const selectPrint = useCallback(
    (key: PlacementKey) => {
      dispatchPlacement({ type: "SELECT", key });
      const art = prints[key].artwork;
      if (art) setDesignTab(art.kind === "text" ? "text" : "upload");
      if (art?.kind === "text") setTextDraft({ fontKey: art.fontKey, color: art.color });
      syncViewForKey(key, selectedGarment);
    },
    [prints, selectedGarment, syncViewForKey]
  );

  const hasEditedOrArtwork = useCallback(
    (key: PlacementKey) => Boolean(prints[key].artwork),
    [prints]
  );

  const clearPlacementUploadError = useCallback((key: PlacementKey) => {
    setUploadErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const togglePlacement = (key: PlacementKey) => {
    const wasActive = activePlacements.includes(key);
    const needsConfirm = wasActive && hasEditedOrArtwork(key);
    dispatchPlacement({
      type: "TOGGLE",
      key,
      hasEditedOrArtwork: needsConfirm,
    });
    if (!wasActive) {
      const art = prints[key].artwork;
      if (art) setDesignTab(art.kind === "text" ? "text" : "upload");
      if (art?.kind === "text") setTextDraft({ fontKey: art.fontKey, color: art.color });
      syncViewForKey(key, selectedGarment);
    } else if (!needsConfirm) {
      clearPlacementUploadError(key);
      const next = sortPlacements(activePlacements.filter((k) => k !== key));
      if (selectedPrintKey === key && next[0]) {
        syncViewForKey(next[0], selectedGarment);
      }
    }
    setCartError("");
  };

  const handleConfirmRemove = (key: PlacementKey) => {
    releaseArtwork(prints[key].artwork);
    clearPlacementUploadError(key);
    const fresh = initialPrints(garmentKind)[key];
    setPrints((prev) => ({ ...prev, [key]: fresh }));
    dispatchPlacement({ type: "CONFIRM_REMOVE", key });
    const remaining = sortPlacements(activePlacements.filter((k) => k !== key));
    if (selectedPrintKey === key && remaining[0]) {
      syncViewForKey(remaining[0], selectedGarment);
    }
    setCartError("");
  };

  const handleUndoRemove = () => {
    dispatchPlacement({ type: "UNDO_REMOVE" });
  };

  const handleSelectBothSleeves = () => {
    dispatchPlacement({ type: "SELECT_BOTH_SLEEVES" });
    setSideSleeve("left");
    syncViewForKey("left_sleeve", selectedGarment);
    setCartError("");
  };

  const openPreview360Sleeve = (key: PlacementKey) => {
    const angle = key === "right_sleeve" ? 270 : 90;
    setControlled360Angle(angle);
    setViewMode("360");
    previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const updateGeometry = useCallback(
    (key: PlacementKey, g: PrintGeometry) => {
      setPrints((prev) => {
        const next = { ...prev, [key]: { ...prev[key], ...g } };
        if (
          mirrorOtherSleeve &&
          isSleevePlacement(key) &&
          activePlacements.includes("left_sleeve") &&
          activePlacements.includes("right_sleeve")
        ) {
          const otherKey: PlacementKey = key === "left_sleeve" ? "right_sleeve" : "left_sleeve";
          next[otherKey] = { ...next[otherKey], ...g };
        }
        return next;
      });
    },
    [mirrorOtherSleeve, activePlacements]
  );

  const setArtwork = (key: PlacementKey, artwork: Artwork | null, keepHeight = false) => {
    const old = prints[key].artwork;
    const siblingKey: PlacementKey | null =
      mirrorOtherSleeve &&
      isSleevePlacement(key) &&
      activePlacements.includes("left_sleeve") &&
      activePlacements.includes("right_sleeve")
        ? key === "left_sleeve"
          ? "right_sleeve"
          : "left_sleeve"
        : null;
    if (old && old.previewSrc !== artwork?.previewSrc && !siblingKey) releaseArtwork(old);
    setPrints((prev) => {
      const p = prev[key];
      let g = geometryOf(p);
      if (artwork) {
        if (keepHeight) {
          g = { ...g, widthCm: (g.heightCm * artwork.naturalWidth) / artwork.naturalHeight };
        } else {
          g = fitArtworkToBox(g, artwork.naturalWidth, artwork.naturalHeight);
        }
        const preset = getPlacementPreset(key, garmentKind);
        g = clampPrint(g, preset, getGarmentSideRegion(garmentKind, preset.side));
      }
      const next: Record<PlacementKey, StudioPrint> = { ...prev, [key]: { ...p, ...g, artwork } };
      if (siblingKey) {
        next[siblingKey] = { ...prev[siblingKey], ...g, artwork };
      }
      return next;
    });
  };

  const uploadArtwork = async (key: PlacementKey, previewSrc: string, file: File) => {
    const markState = (patch: Partial<Extract<Artwork, { kind: "image" }>>) =>
      setPrints((prev) => {
        const art = prev[key].artwork;
        if (!art || art.kind !== "image" || art.previewSrc !== previewSrc) return prev; // replaced meanwhile
        return { ...prev, [key]: { ...prev[key], artwork: { ...art, ...patch } } };
      });

    markState({ uploadState: "uploading", uploadError: undefined });
    try {
      const uploaded = await uploadImage(file, "artwork");
      markState({ uploadState: "done", uploadUrl: uploaded.url });
    } catch (err) {
      markState({
        uploadState: "error",
        uploadError:
          err instanceof Error && err.message
            ? err.message
            : "Upload failed. Please try again.",
      });
    }
  };

  const handleFile = async (key: PlacementKey, file: File | undefined) => {
    if (!file) return;
    setUploadErrors((e) => ({ ...e, [key]: undefined }));
    setCartError("");

    if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
      setUploadErrors((e) => ({ ...e, [key]: "SVG uploads are not permitted. Please upload a PNG, JPEG or WebP." }));
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setUploadErrors((e) => ({ ...e, [key]: "Unsupported file. Please upload a PNG, JPEG or WebP image." }));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadErrors((e) => ({ ...e, [key]: "File exceeds the 10 MB limit. Please upload a smaller image." }));
      return;
    }

    const previewSrc = URL.createObjectURL(file);
    let img: HTMLImageElement;
    try {
      img = await loadImage(previewSrc);
    } catch {
      URL.revokeObjectURL(previewSrc);
      setUploadErrors((e) => ({ ...e, [key]: "We couldn't read that image. Please try another file." }));
      return;
    }
    filesRef.current.set(previewSrc, file);
    setArtwork(key, {
      kind: "image",
      previewSrc,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      fileName: file.name.slice(0, 120),
      uploadState: "uploading",
    });
    setDesignTab("upload");
    void uploadArtwork(key, previewSrc, file);
  };

  const retryUpload = (key: PlacementKey) => {
    const art = prints[key].artwork;
    if (!art || art.kind !== "image") return;
    const file = filesRef.current.get(art.previewSrc);
    if (file) void uploadArtwork(key, art.previewSrc, file);
  };

  const applyText = (key: PlacementKey, text: string, fontKey: TextFontKey, color: string) => {
    const clean = text.slice(0, MAX_TEXT_LENGTH);
    if (!clean.trim()) {
      setArtwork(key, null);
      return;
    }
    const r = renderTextArtwork(clean, fontKey, color);
    const wasText = prints[key].artwork?.kind === "text";
    setArtwork(
      key,
      { kind: "text", text: clean, fontKey, color, previewSrc: r.dataUrl, naturalWidth: r.width, naturalHeight: r.height },
      wasText
    );
  };

  const resetPlacement = (key: PlacementKey) => {
    const preset = getPlacementPreset(key, garmentKind);
    const p = prints[key];
    let g: PrintGeometry = {
      xCm: preset.defaultXCm,
      yCm: preset.defaultYCm,
      widthCm: preset.defaultWidthCm,
      heightCm: preset.defaultHeightCm,
      rotation: 0,
    };
    if (p.artwork) g = fitArtworkToBox(g, p.artwork.naturalWidth, p.artwork.naturalHeight);
    updateGeometry(key, clampPrint(g, preset, getGarmentSideRegion(garmentKind, preset.side)));
  };

  const patchSelected = (patch: Partial<PrintGeometry>) => {
    const p = prints[selectedPrintKey];
    const next = { ...geometryOf(p), ...patch };
    updateGeometry(
      selectedPrintKey,
      clampPrint(next, selectedPreset, getGarmentSideRegion(garmentKind, selectedPreset.side))
    );
  };

  const toggleMirrorOtherSleeve = (checked: boolean) => {
    setMirrorOtherSleeve(checked);
    if (
      checked &&
      activePlacements.includes("left_sleeve") &&
      activePlacements.includes("right_sleeve")
    ) {
      const sourceKey: PlacementKey =
        selectedPrintKey === "right_sleeve" && (prints.right_sleeve.artwork || !prints.left_sleeve.artwork)
          ? "right_sleeve"
          : selectedPrintKey === "left_sleeve"
            ? "left_sleeve"
            : prints.left_sleeve.artwork
              ? "left_sleeve"
              : "right_sleeve";
      const targetKey: PlacementKey = sourceKey === "left_sleeve" ? "right_sleeve" : "left_sleeve";
      const src = prints[sourceKey];
      setPrints((prev) => ({
        ...prev,
        [targetKey]: {
          ...prev[targetKey],
          xCm: src.xCm,
          yCm: src.yCm,
          widthCm: src.widthCm,
          heightCm: src.heightCm,
          rotation: src.rotation,
          artwork: src.artwork,
        },
      }));
    }
  };

  // Out of stock notify handler
  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyEmail || !selectedGarment) return;

    setNotifyLoading(true);
    setNotifyError("");
    try {
      const res = await fetch("/api/stock/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: notifyEmail,
          garment: selectedGarment.name,
          color: selectedColor?.name,
          size: notifySize,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotifySuccess(true);
      } else {
        setNotifyError(data.message || "Could not register restock notification.");
      }
    } catch {
      setNotifyError("Network error. Please try again.");
    } finally {
      setNotifyLoading(false);
    }
  };

  // ------------------------------------------------------------- pricing
  const registryGarment = getGarmentConfig(selectedGarment?.slug);
  const sleeveConfig: SleevePrintsConfig =
    selectedGarment?.sleevePrints ?? registryGarment.sleevePrints;
  const fabricWeightOptions: FabricWeightOption[] = useMemo(() => {
    if (selectedGarment?.fabricWeights && selectedGarment.fabricWeights.length > 0) {
      return selectedGarment.fabricWeights;
    }
    return registryGarment.fabricWeights;
  }, [selectedGarment, registryGarment]);

  const selectedWeightOption = useMemo(
    () => fabricWeightOptions.find((w) => w.gsm === selectedGsm) || fabricWeightOptions[0],
    [fabricWeightOptions, selectedGsm]
  );

  const colorPolicy = options.customColorConfig || CUSTOM_COLOR_CONFIG;
  const isCustomColorSelected = Boolean(selectedColor?.isCustom);
  const customColorSurcharge = isCustomColorSelected ? colorPolicy.surcharge : 0;
  const weightDiff = selectedWeightOption?.priceDelta ?? 0;

  const garmentBasePrice = selectedGarment ? selectedGarment.basePrice : siteConfig.pricing.defaultMinCustomPrice;
  const pricing = computeCustomUnitPrice(garmentBasePrice, activePlacements, options.printPricing, {
    weightDiff,
    customColorSurcharge,
    sleeveBundlePrice: sleeveConfig.bundlePrice,
  });
  const unitPrice = pricing.unitPrice;
  const finalTotal = unitPrice * quantity;
  const backPrintPrice = getPlacementPrice("back", options.printPricing);

  // ---------------------------------------------------------- validation
  const missingArtwork = activePrints.filter((p) => !p.artwork);
  const uploading = activePrints.some((p) => p.artwork?.kind === "image" && p.artwork.uploadState === "uploading");
  const failedUploads = activePrints.filter((p) => p.artwork?.kind === "image" && p.artwork.uploadState === "error");

  const buildPrintPayload = (): CustomPrintPayload[] =>
    activePrints
      .filter((p) => p.artwork)
      .map((p) => {
        const art = p.artwork!;
        const base = {
          placementKey: p.key,
          side: getPlacementPreset(p.key, garmentKind).side,
          xCm: round1(p.xCm),
          yCm: round1(p.yCm),
          widthCm: round1(p.widthCm),
          heightCm: round1(p.heightCm),
          rotation: Math.round(p.rotation),
        };
        return art.kind === "image"
          ? { ...base, type: "image" as const, artworkUrl: art.uploadUrl, fileName: art.fileName }
          : { ...base, type: "text" as const, text: art.text, font: art.fontKey, color: art.color };
      });

  const placementSummary = activePrints
    .map((p) => {
      const preset = getPlacementPreset(p.key, garmentKind);
      if (preset.side === "front") return `${preset.label} (front)`;
      if (preset.side === "side") return `${preset.label} (side)`;
      return preset.label;
    })
    .join(" + ");

  // Add to Cart (custom or confirmed plain)
  const submitGarmentToBag = async (allowEmptyPlacements = false) => {
    if (!selectedGarment || !selectedColor) return;
    setCartError("");

    const draft = buildStudioDraftState();
    if (draft) {
      await saveStudioDraftToIdb(draft);
    }

    const sizeInfo = selectedGarment.sizes.find((s) => s.size === selectedSize);
    if (!selectedSize || !sizeInfo || !sizeInfo.inStock) {
      setCartError(
        selectedSize
          ? `Size ${selectedSize} is out of stock. Please pick another standard size.`
          : "Please choose a standard size to continue."
      );
      return;
    }

    const isPlain = activePlacements.length === 0;
    if (isPlain && !allowEmptyPlacements) {
      setNoCustomModalOpen(true);
      return;
    }

    if (!isPlain) {
      if (missingArtwork.length > 0) {
        const names = missingArtwork.map((p) => getPlacementPreset(p.key, garmentKind).label).join(", ");
        setCartError(`Add a design for: ${names} — or untick it in step 04.`);
        selectPrint(missingArtwork[0].key);
        return;
      }
      if (uploading) {
        setCartError("Your artwork is still uploading — this only takes a moment.");
        return;
      }
      if (failedUploads.length > 0) {
        setCartError("An artwork upload failed. Tap “Retry upload” in step 05 or choose the file again.");
        selectPrint(failedUploads[0].key);
        return;
      }
    }

    setIsAdding(true);
    try {
      const api = stageApiRef.current;
      const frontPreview = !isPlain && api && (hasFrontArt || !hasBackArt) ? api.capture("front") : null;
      const backPreview = !isPlain && api && hasBackArt ? api.capture("back") : null;
      const printsPayload = isPlain ? [] : buildPrintPayload();
      const firstText = isPlain ? undefined : activePrints.find((p) => p.artwork?.kind === "text")?.artwork;
      const cleanGarmentName = selectedGarment.name.replace(/^(Custom|Plain)\s+/i, "");

      const added = await addItem({
        productId: `custom-${selectedGarment.slug}`,
        name: isPlain ? `Plain ${cleanGarmentName}` : `Custom ${cleanGarmentName}`,
        slug: "custom-studio",
        price: unitPrice,
        quantity,
        color: formatColorHeaderLabel(selectedColor),
        size: selectedSize,
        gsm: selectedGsm,
        imageUrl: frontPreview || backPreview || selectedGarment.thumbnail || getGarmentCutoutThumbnail(selectedGarment.slug),
        isCustom: true,
        priceSnapshot: {
          basePrice: garmentBasePrice,
          gsm: selectedGsm,
          weightLabel: getWeightTierLabel(selectedGsm, selectedGarment.slug),
          weightDelta: weightDiff,
          weightSurcharge: weightDiff,
          customColorSurcharge,
          isCustomColor: Boolean(selectedColor.isCustom),
          colorHex: selectedColor.hex,
          placements: pricing.placementItems,
          unitPrice,
        },
        customDesign: {
          designId: `${isPlain ? "plain" : "studio"}-${selectedGarment.slug}-${Date.now()}`,
          garmentName: selectedGarment.name,
          garmentSlug: selectedGarment.slug,
          gsm: selectedGsm,
          colorName: formatColorHeaderLabel(selectedColor),
          colorHex: selectedColor.hex,
          isCustomColor: Boolean(selectedColor.isCustom),
          placement: isPlain ? undefined : placementSummary,
          customText: firstText?.kind === "text" ? firstText.text : undefined,
          previewUrl: frontPreview || undefined,
          backPreviewUrl: backPreview || undefined,
          side: !isPlain && hasFrontArt && hasBackArt ? "both" : !isPlain && hasBackArt ? "back" : "front",
          prints: printsPayload,
        },
      });
      if (added) {
        setShowSuccessToast(true);
        setTimeout(() => setShowSuccessToast(false), 4000);
      }
    } finally {
      setIsAdding(false);
    }
  };

  const handleAddToCart = () => submitGarmentToBag(false);

  const openPreview360 = () => {
    if (selectedPrintKey === "left_sleeve") setControlled360Angle(90);
    else if (selectedPrintKey === "right_sleeve") setControlled360Angle(270);
    else if (viewMode === "back") setControlled360Angle(180);
    else if (viewMode === "side") setControlled360Angle(sideSleeve === "right" ? 270 : 90);
    else setControlled360Angle(undefined);
    setViewMode("360");
    previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex items-center justify-center font-sans">
        <div className="space-y-4 text-center">
          <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs uppercase tracking-widest text-amber-400 font-bold">LOADING CUSTOM STUDIO...</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex items-center justify-center p-6 text-center font-sans">
        <div className="max-w-md space-y-4 bg-[#141414] border border-white/15 p-8 rounded-2xl shadow-xl" role="alert">
          <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
          <h2 className="text-lg font-bold uppercase tracking-wide text-white">CUSTOM STUDIO COULDN&apos;T LOAD</h2>
          <p className="text-xs text-[#A3A3A3] leading-relaxed">
            {loadErrorMessage || "We couldn't reach the garment catalog. Check your connection and try again."}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setLoadError(false);
              setLoadAttempt((attempt) => attempt + 1);
            }}
            className="inline-flex items-center justify-center gap-2 mt-2 px-6 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#0A0A0A] font-bold text-xs uppercase rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <RefreshCw className="w-4 h-4" />
            RETRY
          </button>
        </div>
      </div>
    );
  }

  // An empty response means the request succeeded but no blank garments are configured.
  if (!selectedGarment || options.garments.length === 0) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex items-center justify-center p-6 text-center font-sans">
        <div className="max-w-md space-y-4 bg-[#141414] border border-white/15 p-8 rounded-2xl shadow-xl">
          <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
          <h2 className="text-lg font-bold uppercase tracking-wide text-white">NO CUSTOM GARMENTS AVAILABLE</h2>
          <p className="text-xs text-[#A3A3A3] leading-relaxed">
            Our custom blank garments are currently being prepared. Please check back shortly or connect with our team on
            WhatsApp for bespoke orders.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href={getWhatsAppLink()}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat with District19 on WhatsApp, opens in a new tab"
              className="inline-flex items-center justify-center px-6 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#0A0A0A] font-bold text-xs uppercase rounded-full transition-colors"
            >
              CHAT ON WHATSAPP
            </a>
            <InstagramDmLink
              aria-label="DM District19 on Instagram, opens in a new tab"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#1a1a1a] border border-white/25 hover:border-amber-400 text-white font-bold text-xs uppercase rounded-full transition-colors"
            >
              <InstagramGlyph className="w-3.5 h-3.5" />
              DM ON INSTAGRAM
            </InstagramDmLink>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setLoadAttempt((attempt) => attempt + 1);
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-transparent border border-white/25 hover:border-amber-400 text-white font-bold text-xs uppercase rounded-full transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              REFRESH
            </button>
          </div>
        </div>
      </div>
    );
  }

  const selectedSizeInfo = selectedGarment.sizes.find((s) => s.size === selectedSize);
  const stockQty = selectedSizeInfo ? selectedSizeInfo.available : 0;
  const sidePrints = activePrints.filter((p) => {
    const preset = getPlacementPreset(p.key, garmentKind);
    if (editSide === "side") {
      return p.key === (sideSleeve === "left" ? "left_sleeve" : "right_sleeve");
    }
    return preset.side === editSide;
  });

  const selectedArt = selectedPrint.artwork;
  const selectedDpi =
    selectedArt?.kind === "image" ? effectiveDpi(selectedArt.naturalWidth, selectedPrint.widthCm) : null;
  const maxWidthForSelected = clampPrint(
    { ...geometryOf(selectedPrint), widthCm: 999, heightCm: 999 * (selectedPrint.heightCm / selectedPrint.widthCm) },
    selectedPreset,
    getGarmentSideRegion(garmentKind, selectedPreset.side)
  ).widthCm;
  const textValue = selectedArt?.kind === "text" ? selectedArt.text : "";

  return (
    <div className="d19-studio-theme min-h-screen bg-[#FBFBFB] text-neutral-900 pt-4 sm:pt-6 pb-24 lg:pb-16 font-sans selection:bg-black selection:text-white">
      <div className="d19-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
          {/* ================================================================= */}
          {/* LEFT: LIVE PREVIEW (sticky on desktop, sized for 1280x720+ laptops)*/}
          {/* ================================================================= */}
          <div ref={previewRef} className="lg:col-span-6 lg:sticky lg:top-[calc(var(--header-h)+12px)] scroll-mt-20">
            <div className="rounded-3xl bg-[#F0F1F3] border border-neutral-200/80 p-3.5 sm:p-5 relative flex flex-col shadow-sm overflow-hidden">
              {/* Top Controls Row */}
              <div className="flex items-center justify-between z-20 gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex items-center bg-white rounded-full p-1 border border-neutral-200/80 shadow-sm">
                    {(["front", "back", "side", "360"] as const).map((m) => {
                      const viewAssetExists =
                        m === "360"
                          ? Boolean(selectedGarment.views?.front ?? registryGarment.views.front)
                          : m === "side"
                            ? Boolean(
                                (selectedGarment.views?.side ?? registryGarment.views.side)?.cutout &&
                                  sleeveConfig.enabled
                              )
                            : Boolean((selectedGarment.views?.[m] ?? registryGarment.views[m])?.cutout);
                      return (
                        <button
                          key={m}
                          type="button"
                          disabled={!viewAssetExists}
                          title={!viewAssetExists ? "Unavailable for this garment" : undefined}
                          onClick={() => {
                            if (!viewAssetExists) return;
                            if (m === "360" && viewMode === "side") {
                              setControlled360Angle(sideSleeve === "right" ? 270 : 90);
                            } else if (m === "360") {
                              setControlled360Angle(undefined);
                            }
                            setViewMode(m);
                          }}
                          className={`text-[11px] font-bold px-3 sm:px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1 ${
                            !viewAssetExists
                              ? "text-neutral-300 cursor-not-allowed"
                              : viewMode === m
                                ? "bg-black text-white shadow-sm"
                                : "text-neutral-500 hover:text-black"
                          }`}
                          aria-pressed={viewMode === m}
                        >
                          {m === "360" && <Rotate3d className="w-3.5 h-3.5" />}
                          {m === "360" ? "360°" : m.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                  {viewMode === "side" && (
                    <div className="inline-flex items-center bg-white rounded-full p-1 border border-neutral-200/80 shadow-sm">
                      {(["left", "right"] as const).map((sl) => (
                        <button
                          key={sl}
                          type="button"
                          onClick={() => {
                            setSideSleeve(sl);
                            const slKey: PlacementKey = sl === "left" ? "left_sleeve" : "right_sleeve";
                            if (activePlacements.includes(slKey)) {
                              dispatchPlacement({ type: "SELECT", key: slKey });
                            }
                          }}
                          className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full transition-all ${
                            sideSleeve === sl ? "bg-black text-white" : "text-neutral-500 hover:text-black"
                          }`}
                          aria-pressed={sideSleeve === sl}
                        >
                          {sl} sleeve
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {viewMode !== "360" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPrintArea(!showPrintArea)}
                      className={`w-8 h-4 rounded-full p-0.5 transition-colors cursor-pointer flex items-center ${
                        showPrintArea ? "bg-black" : "bg-neutral-300"
                      }`}
                      aria-label="Toggle print area"
                      aria-pressed={showPrintArea}
                    >
                      <div
                        data-studio-keep="true"
                        className={`w-3 h-3 bg-white rounded-full transition-transform ${
                          showPrintArea ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-600">PRINT AREA</span>
                  </div>
                )}
              </div>

              {/* Stage */}
              <div
                data-studio-canvas="true"
                className="relative w-full max-w-[360px] xl:max-w-[420px] mx-auto aspect-[4/5] my-2 sm:my-3"
              >
                <GarmentMockup
                  kind={garmentKind}
                  colorHex={selectedColor?.hex || "#222222"}
                  colorName={selectedColor?.name}
                  mode={viewMode}
                  frontCanvas={canvases?.front ?? null}
                  backCanvas={canvases?.back ?? null}
                  leftSleeveCanvas={canvases?.leftSleeve ?? null}
                  rightSleeveCanvas={canvases?.rightSleeve ?? null}
                  hasFront={hasFrontArt}
                  hasBack={hasBackArt}
                  hasLeftSleeve={hasLeftSleeveArt}
                  hasRightSleeve={hasRightSleeveArt}
                  sideSleeve={sideSleeve}
                  controlled360Angle={controlled360Angle}
                  designVersion={designVersion}
                  model360Url={selectedGarment.views?.model360 ?? registryGarment.views.model360}
                  surface={isStoreLight ? "light" : "dark"}
                  apiRef={stageApiRef}
                  imageOverlay={
                    viewMode !== "360" ? (
                      <DesignOverlay
                        kind={garmentKind}
                        region={activeRegion}
                        regionRect={imageRegionRect}
                        prints={sidePrints}
                        selectedKey={selectedPrintKey}
                        showRegion={showPrintArea}
                        onSelect={selectPrint}
                        onChange={updateGeometry}
                      />
                    ) : undefined
                  }
                />

                {viewMode === "back" && sidePrints.length === 0 && (
                  <div className="absolute inset-x-0 bottom-4 flex justify-center z-20">
                    <button
                      type="button"
                      onClick={() => togglePlacement("back")}
                      className="bg-black text-white text-[11px] font-bold uppercase tracking-wide px-4 py-2 rounded-full shadow-md flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add a back print{backPrintPrice > 0 ? ` · +₹${backPrintPrice}` : ""}
                    </button>
                  </div>
                )}
              </div>

              {/* Bottom Info Chips — always single horizontal line on mobile */}
              <div className="space-y-2 z-20">
                <div
                  data-testid="customize-info-chips"
                  className="flex items-center justify-start sm:justify-center flex-nowrap overflow-x-auto no-scrollbar gap-1.5 w-full"
                >
                  <span className="bg-black text-white text-[10px] sm:text-[11px] font-bold px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full shadow-sm uppercase tracking-wide whitespace-nowrap shrink-0">
                    {selectedGarment.name}
                  </span>
                  <span className="bg-white text-neutral-800 border border-neutral-200 text-[10px] sm:text-[11px] font-medium px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                    <span
                      className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 border border-neutral-300"
                      style={{ backgroundColor: selectedColor?.hex }}
                    />
                    <span>{formatColorHeaderLabel(selectedColor)}</span>
                  </span>
                  <span className="bg-white text-neutral-800 border border-neutral-200 text-[10px] sm:text-[11px] font-medium px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full shadow-sm whitespace-nowrap shrink-0">
                    Size {selectedSize}
                  </span>
                  <span className="bg-white text-neutral-800 border border-neutral-200 text-[10px] sm:text-[11px] font-medium px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full shadow-sm whitespace-nowrap shrink-0">
                    {selectedGsm} GSM
                  </span>
                  <span className="bg-white/90 border border-neutral-200 text-neutral-700 text-[10px] sm:text-[11px] font-bold px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full whitespace-nowrap shrink-0">
                    {activePlacements.length === 0
                      ? "Plain (0 prints)"
                      : `${activePlacements.length} print${activePlacements.length === 1 ? "" : "s"}`}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 font-medium text-center">
                  {viewMode === "360"
                    ? "Drag to spin your design. Switch to Front or Back to edit."
                    : "Tap a print to select · drag to move · corner to resize · bottom handle to rotate"}
                </p>
              </div>
            </div>
          </div>

          {/* ================================================================= */}
          {/* RIGHT: CONFIGURATION STEPS                                         */}
          {/* ================================================================= */}
          <div className="lg:col-span-6 space-y-4">
            {/* 01 GARMENT */}
            <div className="bg-white rounded-2xl border border-neutral-200/90 p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-black">01 GARMENT</h3>
                <span className="text-xs font-semibold text-neutral-500 uppercase">{selectedGarment.name}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {options.garments.map((g) => {
                  const isSelected = selectedGarment.id === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => handleSelectGarment(g)}
                      className={`rounded-xl border p-2.5 flex flex-col items-center text-center cursor-pointer transition-all ${
                        isSelected
                          ? "border-black ring-1 ring-black bg-white shadow-sm"
                          : "border-neutral-200 bg-white/70 hover:border-neutral-300"
                      }`}
                      aria-pressed={isSelected}
                    >
                      <div className="w-full aspect-[4/5] relative rounded-lg bg-[#E6E7EA] overflow-hidden flex items-center justify-center">
                        <Image
                          src={g.thumbnail || getGarmentCutoutThumbnail(g.slug)}
                          alt={`${g.name} blank garment cutout`}
                          fill
                          sizes="(max-width: 640px) 28vw, 150px"
                          className="object-contain p-2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.08)]"
                        />
                      </div>
                      <span className="text-xs font-bold text-neutral-900 leading-tight w-full mt-2 line-clamp-1">{g.name}</span>
                      <span className="text-[11px] text-neutral-600 font-mono mt-0.5">from ₹{g.basePrice}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 02 COLOUR */}
            <div className="bg-white rounded-2xl border border-neutral-200/90 p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-black">02 COLOUR</h3>
                <span className="text-xs font-semibold text-neutral-600 text-right truncate">
                  {formatColorHeaderLabel(selectedColor)}
                </span>
              </div>
              <div className="flex items-center gap-3 flex-wrap pt-1">
                <div
                  role="radiogroup"
                  aria-label="Garment blank colour"
                  className="flex items-center gap-3 flex-wrap"
                >
                  {selectedGarment.colors.map((c) => {
                    const isSelected = !selectedColor?.isCustom && selectedColor?.name === c.name;
                    const isLight = ["#ffffff", "#f8f9fa"].includes(c.hex.toLowerCase());
                    return (
                      <button
                        key={c.name}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setSelectedColor({ ...c, isCustom: false });
                          setIsColorPopoverOpen(false);
                          const slug = selectedGarment?.slug || "oversized-tee";
                          const restrictions = selectedGarment?.unavailableWeightsByColor;
                          if (!isWeightAvailableForColor(slug, selectedGsm, c.name, restrictions)) {
                            const fallback =
                              fabricWeightOptions.find(
                                (w) => w.isDefault && w.enabled && isWeightAvailableForColor(slug, w.gsm, c.name, restrictions)
                              ) ||
                              fabricWeightOptions.find(
                                (w) => w.enabled && isWeightAvailableForColor(slug, w.gsm, c.name, restrictions)
                              );
                            if (fallback) {
                              setSelectedGsm(fallback.gsm);
                              setWeightNotice("Fabric weight adjusted for this colour");
                            }
                          }
                        }}
                        className={`w-9 h-9 rounded-full transition-transform cursor-pointer relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 ${
                          isSelected ? "ring-2 ring-black ring-offset-2 scale-110" : "hover:scale-105"
                        } ${isLight ? "border border-neutral-300" : ""}`}
                        style={{ backgroundColor: c.hex }}
                        aria-label={c.name}
                        title={c.name}
                      />
                    );
                  })}
                </div>
                <button
                  ref={customColorBtnRef}
                  type="button"
                  onClick={() => setIsColorPopoverOpen((v) => !v)}
                  aria-label={
                    isCustomColorSelected
                      ? `Custom colour active: ${formatColorHeaderLabel(selectedColor)}`
                      : "Pick a custom hex colour"
                  }
                  aria-haspopup="dialog"
                  aria-expanded={isColorPopoverOpen}
                  aria-pressed={isCustomColorSelected}
                  title="Pick custom colour"
                  className={`w-9 h-9 rounded-full p-[2.5px] bg-[conic-gradient(from_0deg,#EF4444,#F59E0B,#10B981,#3B82F6,#8B5CF6,#EC4899,#EF4444)] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 ${
                    isCustomColorSelected ? "ring-2 ring-black ring-offset-2 scale-110" : "hover:scale-105"
                  }`}
                >
                  <span
                    className="w-full h-full rounded-full flex items-center justify-center border border-white/80 text-xs font-black"
                    style={{
                      backgroundColor: isCustomColorSelected ? selectedColor?.hex : "#FFFFFF",
                      color: isCustomColorSelected ? "#FFFFFF" : "#111111",
                      textShadow: isCustomColorSelected ? "0 1px 2px rgba(0,0,0,0.65)" : undefined,
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>
              <CustomColorPopover
                isOpen={isColorPopoverOpen}
                initialHex={selectedColor?.hex || "#3A5F4B"}
                triggerRef={customColorBtnRef}
                onClose={() => setIsColorPopoverOpen(false)}
                onApply={(customCol) => setSelectedColor(customCol)}
              />
              {colorPolicy.showDisclaimer && (
                <p className="text-[11px] text-neutral-500 leading-relaxed">{colorPolicy.disclaimerText}</p>
              )}
            </div>

            {/* 03 FABRIC WEIGHT */}
            <FabricWeightSelector
              garmentSlug={selectedGarment?.slug || "oversized-tee"}
              options={fabricWeightOptions}
              selectedGsm={selectedGsm}
              selectedColorName={selectedColor?.isCustom ? null : selectedColor?.name}
              unavailableWeightsByColor={selectedGarment?.unavailableWeightsByColor}
              notice={weightNotice}
              onSelect={(gsm) => {
                setSelectedGsm(gsm);
                setWeightNotice(null);
              }}
            />

            {/* 04 PRINTS */}
            <div ref={step04Ref} className="scroll-mt-24">
              <PlacementsSection
                garmentKind={garmentKind}
                garmentName={selectedGarment.name}
                activePlacements={activePlacements}
                pendingRemoveKey={pendingRemoveKey}
                printPricing={options.printPricing}
                sleeveConfig={sleeveConfig}
                sizes={selectedGarment.sizes}
                selectedSize={selectedSize}
                onSelectSize={(size) => {
                  setSelectedSize(size);
                  setCartError("");
                }}
                onOutOfStockSize={(size) => {
                  setNotifySize(size);
                  setNotifyModalOpen(true);
                }}
                onTogglePlacement={togglePlacement}
                onConfirmRemove={handleConfirmRemove}
                onUndoRemove={handleUndoRemove}
                onSelectBothSleeves={handleSelectBothSleeves}
                onPreview360Sleeve={openPreview360Sleeve}
              />
            </div>

            {/* 05 YOUR DESIGN */}
            <div className="bg-white rounded-2xl border border-neutral-200/90 p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-black">05 YOUR DESIGN</h3>
                <span className="text-xs font-semibold text-neutral-500">
                  {activePrints.length === 0
                    ? "Optional"
                    : `${activePrints.length - missingArtwork.length}/${activePrints.length} ready`}
                </span>
              </div>

              {activePrints.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 text-xs text-neutral-600 text-center">
                  All print options are unticked in step 04 — no file upload or text is required. Tick any option in step 04 to add artwork or custom text.
                </div>
              ) : (
                <>
                  {/* Print selector */}
                  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose which print to design">
                    {activePrints.map((p) => {
                      const preset = getPlacementPreset(p.key, garmentKind);
                      const isSel = p.key === selectedPrintKey;
                      return (
                        <button
                          key={p.key}
                          type="button"
                          role="tab"
                          aria-selected={isSel}
                          onClick={() => selectPrint(p.key)}
                          className={`flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-full border transition-all ${
                            isSel
                              ? "bg-black text-white border-black"
                              : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              p.artwork ? "bg-emerald-500" : isSel ? "bg-white/50" : "bg-neutral-300"
                            }`}
                          />
                          {preset.label}
                          <span className={`font-normal ${isSel ? "text-white/60" : "text-neutral-400"}`}>
                            · {preset.side}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {isSleevePlacement(selectedPrintKey) &&
                    activePlacements.includes("left_sleeve") &&
                    activePlacements.includes("right_sleeve") && (
                      <label className="flex items-center gap-2 text-xs font-medium text-neutral-700 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mirrorOtherSleeve}
                          onChange={(e) => toggleMirrorOtherSleeve(e.target.checked)}
                          className="rounded border-neutral-300 accent-black"
                        />
                        <span>Mirror for other sleeve</span>
                      </label>
                    )}

              {/* Upload / Text tabs */}
              <div className="flex items-center gap-1 bg-neutral-100 p-0.5 rounded-lg border border-neutral-200 w-fit">
                {(
                  [
                    { id: "upload", label: "Upload artwork", icon: ImageIcon },
                    { id: "text", label: "Add text", icon: Type },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDesignTab(t.id)}
                    className={`flex items-center gap-1.5 text-[10px] font-bold uppercase px-3 py-1.5 rounded-md transition-all ${
                      designTab === t.id ? "bg-white text-black shadow-sm font-extrabold" : "text-neutral-500 hover:text-black"
                    }`}
                    aria-pressed={designTab === t.id}
                  >
                    <t.icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                ))}
              </div>

              {designTab === "upload" && (
                <div className="space-y-3">
                  {selectedArt?.kind === "image" ? (
                    <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl space-y-2.5">
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={selectedArt.previewSrc}
                          alt="Your uploaded artwork"
                          className="w-12 h-12 object-contain rounded bg-[repeating-conic-gradient(#e5e5e5_0%_25%,#fff_0%_50%)] bg-[length:10px_10px] border border-neutral-200"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-neutral-800 truncate">{selectedArt.fileName}</p>
                          <p className="text-[11px] text-neutral-500">
                            {selectedArt.naturalWidth} × {selectedArt.naturalHeight} px
                          </p>
                          {selectedArt.uploadState === "uploading" && (
                            <p className="text-[11px] text-neutral-500 flex items-center gap-1">
                              <Loader2 className="w-3 h-3 animate-spin" /> Uploading securely…
                            </p>
                          )}
                          {selectedArt.uploadState === "done" && (
                            <p className="text-[11px] text-emerald-700 flex items-center gap-1">
                              <Check className="w-3 h-3" /> Uploaded
                            </p>
                          )}
                          {selectedArt.uploadState === "error" && (
                            <p className="text-[11px] text-red-600">
                              {selectedArt.uploadError}{" "}
                              <button type="button" onClick={() => retryUpload(selectedPrintKey)} className="underline font-bold">
                                Retry upload
                              </button>
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-neutral-500 hover:text-black p-1"
                          aria-label="Replace artwork"
                          title="Replace artwork"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setArtwork(selectedPrintKey, null)}
                          className="text-neutral-400 hover:text-red-600 p-1"
                          aria-label="Remove artwork"
                          title="Remove artwork"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {selectedDpi !== null && (
                        <div
                          className={`text-[11px] font-semibold rounded-lg px-2.5 py-1.5 ${
                            dpiQuality(selectedDpi) === "great"
                              ? "bg-emerald-50 text-emerald-800"
                              : dpiQuality(selectedDpi) === "ok"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-red-50 text-red-700"
                          }`}
                        >
                          {dpiQuality(selectedDpi) === "great" && `Print quality: great (${selectedDpi} dpi at this size)`}
                          {dpiQuality(selectedDpi) === "ok" &&
                            `Print quality: good (${selectedDpi} dpi). A larger file will look sharper.`}
                          {dpiQuality(selectedDpi) === "low" &&
                            `Low resolution (${selectedDpi} dpi) — may print blurry. Shrink the print or upload a bigger file.`}
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragOver(true);
                      }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragOver(false);
                        void handleFile(selectedPrintKey, e.dataTransfer.files?.[0]);
                      }}
                      className={`w-full border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                        isDragOver ? "border-black bg-neutral-100" : "border-neutral-300 hover:border-black bg-neutral-50/50"
                      }`}
                    >
                      <Upload className="w-6 h-6 text-neutral-500 mb-2" />
                      <span className="text-xs font-bold text-neutral-900">
                        Drop artwork for the {selectedPreset.label.toLowerCase()} or click to browse
                      </span>
                      <span className="text-[11px] text-neutral-500 mt-0.5">
                        PNG, JPEG or WebP up to 10 MB · transparent PNG at 300 dpi prints best
                      </span>
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      void handleFile(selectedPrintKey, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                    className="hidden"
                    aria-hidden="true"
                    tabIndex={-1}
                  />
                  {uploadErrors[selectedPrintKey] && (
                    <p className="text-xs text-red-600 font-medium">{uploadErrors[selectedPrintKey]}</p>
                  )}
                  {selectedArt?.kind === "text" && (
                    <p className="text-[11px] text-neutral-500">
                      This print currently uses text. Uploading an image will replace it.
                    </p>
                  )}
                </div>
              )}

              {designTab === "text" && (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={textValue}
                    onChange={(e) => applyText(selectedPrintKey, e.target.value, textDraft.fontKey, textDraft.color)}
                    placeholder={`Text for the ${selectedPreset.label.toLowerCase()}…`}
                    maxLength={MAX_TEXT_LENGTH}
                    className="w-full bg-neutral-50 border border-neutral-300 rounded-xl px-4 py-3 text-sm text-neutral-900 focus:outline-none focus:border-black transition-colors"
                    aria-label="Print text"
                  />
                  {selectedArt?.kind === "image" && (
                    <p className="text-[11px] text-neutral-500">Typing here will replace the uploaded image on this print.</p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {TEXT_FONTS.map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => {
                          setTextDraft((d) => ({ ...d, fontKey: f.key }));
                          if (textValue) applyText(selectedPrintKey, textValue, f.key, textDraft.color);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          textDraft.fontKey === f.key
                            ? "border-black bg-white shadow-sm"
                            : "border-neutral-200 bg-neutral-50 hover:border-neutral-300"
                        }`}
                        style={{ fontFamily: f.css, fontWeight: f.weight, letterSpacing: `${f.tracking}em` }}
                        aria-pressed={textDraft.fontKey === f.key}
                      >
                        <span className={`text-sm ${f.uppercase ? "uppercase" : ""}`}>{f.name}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-neutral-600 mr-1">Colour:</span>
                    {TEXT_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => {
                          setTextDraft((d) => ({ ...d, color: col }));
                          if (textValue) applyText(selectedPrintKey, textValue, textDraft.fontKey, col);
                        }}
                        className={`w-6 h-6 rounded-full border border-neutral-300 transition-transform ${
                          textDraft.color.toUpperCase() === col ? "ring-2 ring-black ring-offset-1 scale-110" : ""
                        }`}
                        style={{ backgroundColor: col }}
                        aria-label={`Text colour ${col}`}
                      />
                    ))}
                    <label className="relative w-6 h-6 rounded-full border border-neutral-300 overflow-hidden cursor-pointer bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" title="Custom colour">
                      <input
                        type="color"
                        value={textDraft.color}
                        onChange={(e) => {
                          const col = e.target.value.toUpperCase();
                          setTextDraft((d) => ({ ...d, color: col }));
                          if (textValue) applyText(selectedPrintKey, textValue, textDraft.fontKey, col);
                        }}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        aria-label="Custom text colour"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Placement adjustments */}
              <div className="pt-3 border-t border-neutral-100 space-y-3">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-neutral-700">
                    <span>Size</span>
                    <span className="font-mono">
                      {round1(selectedPrint.widthCm)} × {round1(selectedPrint.heightCm)} cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={Math.max(3.1, round1(maxWidthForSelected))}
                    step={0.1}
                    value={Math.min(selectedPrint.widthCm, maxWidthForSelected)}
                    onChange={(e) => {
                      const w = Number(e.target.value);
                      patchSelected({ widthCm: w, heightCm: (w * selectedPrint.heightCm) / selectedPrint.widthCm });
                    }}
                    className="w-full accent-black cursor-pointer"
                    aria-label="Print width in centimetres"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-neutral-700">
                    <span>Rotation</span>
                    <span className="font-mono">{Math.round(selectedPrint.rotation)}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={selectedPrint.rotation}
                    onChange={(e) => patchSelected({ rotation: Number(e.target.value) })}
                    className="w-full accent-black cursor-pointer"
                    aria-label="Print rotation in degrees"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      patchSelected({
                        xCm: getGarmentSideRegion(garmentKind, selectedPreset.side).widthCm / 2,
                      })
                    }
                    className="flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-black"
                  >
                    <AlignHorizontalJustifyCenter className="w-3.5 h-3.5" /> Centre
                  </button>
                  <button
                    type="button"
                    onClick={() => resetPlacement(selectedPrintKey)}
                    className="flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-black"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset placement
                  </button>
                  <button
                    type="button"
                    onClick={openPreview360}
                    className="flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-black"
                  >
                    <Rotate3d className="w-3.5 h-3.5" /> View in 360°
                  </button>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Need help with your artwork?{" "}
                  <a href={getWhatsAppLink()} target="_blank" rel="noopener noreferrer" className="underline font-semibold">
                    Message us on WhatsApp
                  </a>{" "}
                  or{" "}
                  <InstagramDmLink className="underline font-semibold">
                    DM us on Instagram
                  </InstagramDmLink>
                  .
                </p>
              </div>
                </>
              )}
            </div>

            {/* 06 SIZE & QUANTITY */}
            <div className="bg-white rounded-2xl border border-neutral-200/90 p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-black">06 SIZE & QUANTITY</h3>
                <span className="text-xs font-semibold text-neutral-500">
                  {!activePlacements.includes("front_custom") ? "Standard size: " : ""}
                  Size {selectedSize} • {stockQty} in stock
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {selectedGarment.sizes.map((s) => {
                  const isSelected = selectedSize === s.size;
                  return (
                    <button
                      key={s.size}
                      type="button"
                      onClick={() => {
                        if (!s.inStock) {
                          setNotifySize(s.size);
                          setNotifyModalOpen(true);
                        } else {
                          setSelectedSize(s.size);
                        }
                      }}
                      className={`flex-1 py-2.5 rounded-full border text-xs font-bold transition-all relative ${
                        isSelected
                          ? "bg-black text-white border-black shadow-sm"
                          : s.inStock
                            ? "bg-white text-neutral-800 border-neutral-200 hover:border-neutral-400"
                            : "bg-neutral-100 text-neutral-400 border-neutral-200 opacity-60"
                      }`}
                      aria-pressed={isSelected}
                    >
                      <span>{s.size}</span>
                      {!s.inStock && <span className="block text-[8px] font-mono text-red-500 font-normal">RESTOCK</span>}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                <span className="text-xs font-bold text-neutral-700">Quantity</span>
                <div className="flex items-center border border-neutral-300 rounded-full overflow-hidden bg-white px-1">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="p-2.5 hover:bg-neutral-100 text-neutral-600 transition-colors"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-4 text-xs font-bold font-mono">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.min(99, quantity + 1))}
                    className="p-2.5 hover:bg-neutral-100 text-neutral-600 transition-colors"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* SUMMARY & ACTIONS */}
            <div className="bg-white rounded-2xl border border-neutral-200/90 p-5 space-y-4 shadow-sm">
              <div className="space-y-2 text-xs text-neutral-600">
                <div className="flex justify-between">
                  <span>Base garment ({selectedGarment.name}):</span>
                  <span className="font-mono font-bold text-neutral-900">₹{garmentBasePrice}</span>
                </div>
                <div className="flex justify-between">
                  <span>
                    Fabric weight ({selectedGsm} GSM · {getWeightTierLabel(selectedGsm, selectedGarment?.slug)}):
                  </span>
                  {selectedWeightOption?.isDefault ? (
                    <span className="font-mono font-bold text-neutral-900">+₹0</span>
                  ) : (
                    <span
                      className={`font-mono font-bold ${
                        weightDiff < 0 ? "text-emerald-700" : "text-neutral-900"
                      }`}
                    >
                      {formatWeightPriceDelta(weightDiff, false)}
                    </span>
                  )}
                </div>
                {isCustomColorSelected && (
                  <div className="flex justify-between">
                    <span>Custom shade ({selectedColor?.hex}):</span>
                    <span className="font-mono font-bold text-neutral-900">+₹{customColorSurcharge}</span>
                  </div>
                )}
                {pricing.placementItems.length === 0 ? (
                  <div className="flex justify-between text-neutral-600">
                    <span>Customization:</span>
                    <span className="font-semibold text-neutral-700">None (Plain garment)</span>
                  </div>
                ) : (
                  pricing.placementItems.map((item) => (
                    <div key={item.key} className="flex justify-between">
                      <span>{item.label}:</span>
                      <span className="font-mono font-bold text-neutral-900">+₹{item.price}</span>
                    </div>
                  ))
                )}
                {quantity > 1 && (
                  <div className="flex justify-between">
                    <span>Quantity:</span>
                    <span className="font-mono font-bold text-neutral-900">
                      ₹{unitPrice} × {quantity}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-neutral-900 pt-3 border-t border-neutral-200">
                  <span>TOTAL:</span>
                  <span key={finalTotal} className="inline-block font-mono text-base font-black motion-safe:animate-price-pop">
                    ₹{finalTotal}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100 space-y-1.5 text-xs text-neutral-600">
                {siteConfig.pricing.tickLines.map((tick, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{tick}</span>
                  </div>
                ))}
              </div>

              {cartError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex gap-2" role="alert">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{cartError}</span>
                </div>
              )}

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isAdding}
                  data-testid="customize-place-order-btn"
                  data-store-keep-dark="true"
                  className="w-full min-h-[52px] flex items-center justify-center gap-2 text-xs font-bold tracking-wider bg-black hover:bg-neutral-800 disabled:bg-neutral-300 disabled:text-neutral-600 text-white uppercase py-4 px-5 rounded-full shadow-md transition-all"
                >
                  {isAdding || uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShoppingBag className="w-4 h-4" />
                  )}
                  <span>
                    {activePlacements.length === 0
                      ? `ADD TO BAG • ₹${finalTotal}`
                      : uploading
                        ? "UPLOADING ARTWORK…"
                        : `ADD CUSTOM PIECE TO BAG • ₹${finalTotal}`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={openPreview360}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3 bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-900 text-xs font-bold uppercase tracking-wider rounded-full transition-colors"
                >
                  <Rotate3d className="w-4 h-4" />
                  <span>SEE IT IN 360°</span>
                </button>
                <a
                  href={getWhatsAppLink(
                    `Hi District19! I'd like to submit proof/design for a custom ${selectedGarment.name} (${formatColorHeaderLabel(selectedColor)}, Size ${selectedSize}, ${selectedGsm} GSM).`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-store-keep-dark="true"
                  aria-label="Submit proof via WhatsApp, opens in a new tab"
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3.5 bg-[#0F7A43] hover:bg-[#13894D] text-white text-xs font-bold uppercase tracking-wider rounded-full shadow-sm transition-colors"
                >
                  <WhatsAppIcon variant="solid" size={16} className="text-white" />
                  <span>SUBMIT PROOF VIA WHATSAPP</span>
                </a>
                <InstagramDmLink
                  data-store-keep-dark="true"
                  aria-label="DM District19 on Instagram, opens in a new tab"
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3 bg-[#181818] hover:bg-black border border-[#262626] text-white text-xs font-bold uppercase tracking-wider rounded-full shadow-sm transition-colors"
                >
                  <InstagramGlyph className="w-4 h-4" />
                  <span>DM ON INSTAGRAM</span>
                </InstagramDmLink>
                {quantity >= 20 && (
                  <p className="text-[11px] text-neutral-500 text-center">
                    Ordering 20+ pieces? Message us on WhatsApp for bulk pricing.
                  </p>
                )}
              </div>

              {showSuccessToast && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between rounded-xl animate-fade-in">
                  <span>
                    {activePlacements.length === 0
                      ? "✓ Plain piece added to bag."
                      : "✓ Added to bag with your design preview."}
                  </span>
                  <Link href="/cart" className="underline font-bold">
                    View Cart
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* NO CUSTOMIZATION SELECTED POPUP */}
      {noCustomModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
          onClick={() => setNoCustomModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="no-custom-dialog-title"
            aria-describedby="no-custom-dialog-desc"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-neutral-200 p-6 sm:p-8 space-y-5 rounded-2xl shadow-xl relative font-sans"
          >
            <button
              type="button"
              onClick={() => {
                setNoCustomModalOpen(false);
                step04Ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              className="absolute top-4 right-4 text-neutral-400 hover:text-black"
              aria-label="Close dialog"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-2">
              <h3
                id="no-custom-dialog-title"
                className="text-lg font-bold tracking-tight text-neutral-900"
              >
                No customization selected
              </h3>
              <p
                id="no-custom-dialog-desc"
                className="text-sm text-neutral-600 leading-relaxed"
              >
                You are proceeding with no customization. Your tee will be delivered plain.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setNoCustomModalOpen(false);
                  step04Ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}
                className="px-5 py-2.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                Go back
              </button>
              <button
                type="button"
                onClick={() => {
                  setNoCustomModalOpen(false);
                  void submitGarmentToBag(true);
                }}
                className="px-5 py-2.5 rounded-xl bg-black hover:bg-neutral-800 text-xs font-bold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESTOCK NOTIFICATION MODAL */}
      {notifyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white border border-neutral-200 p-6 sm:p-8 space-y-5 rounded-2xl shadow-xl relative font-sans">
            <button
              onClick={() => setNotifyModalOpen(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-black"
              aria-label="Close dialog"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-neutral-100 text-neutral-800 text-[10px] font-bold tracking-widest uppercase rounded-full">
                <Bell className="w-3 h-3" />
                <span>RESTOCK NOTIFICATION</span>
              </div>
              <h3 className="text-xl font-bold uppercase tracking-tight">SIZE {notifySize} IS CURRENTLY OUT OF STOCK</h3>
              <p className="text-xs text-neutral-500 leading-relaxed">
                Enter your email address to receive an immediate notification the moment {selectedGarment.name} in size{" "}
                {notifySize} is restocked.
              </p>
            </div>

            {notifyError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl">{notifyError}</div>
            )}

            {notifySuccess ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl space-y-2">
                <p className="font-bold">✓ Notification registered!</p>
                <p>
                  We will alert {notifyEmail} when size {notifySize} becomes available.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setNotifyModalOpen(false);
                    setNotifySuccess(false);
                    setNotifyEmail("");
                  }}
                  className="w-full mt-2"
                >
                  Close
                </Button>
              </div>
            ) : (
              <form onSubmit={handleNotifySubmit} className="space-y-4">
                <input
                  type="email"
                  required
                  placeholder="name@district19.in"
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-300 rounded-xl px-4 py-3 text-xs text-neutral-900 focus:outline-none focus:border-black"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={notifyLoading}
                  className="w-full bg-black text-white py-3 rounded-xl text-xs font-bold uppercase"
                >
                  NOTIFY ME WHEN AVAILABLE
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
