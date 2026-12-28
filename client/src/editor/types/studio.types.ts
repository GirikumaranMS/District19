import type { ProductSize } from "@/types/domain";

export type PrintSurface = "front" | "back" | "left_sleeve" | "right_sleeve";

export interface PrintZoneBounds {
  surface: PrintSurface;
  label: string;
  widthCm: number;
  heightCm: number;
  /** Canonical virtual stage box in 600x720 coordinate space (independent of screen CSS pixels) */
  rect: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  surchargeInr: number;
}

export interface StudioDpiWarning {
  objectId: string;
  surface: PrintSurface;
  effectiveDpi: number;
  recommendedDpi: number;
  severity: "warning" | "critical";
  message: string;
}

export interface StudioAssetRef {
  path: string;
  bucket: string;
  url: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  originalName: string;
}

export interface StudioLayerItem {
  id: string;
  name: string;
  type: string;
  surface: PrintSurface;
  visible: boolean;
  locked: boolean;
  opacity: number;
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
  scaleX: number;
  scaleY: number;
  fill?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string | number;
  fontStyle?: string;
  underline?: boolean;
  textAlign?: string;
  charSpacing?: number;
  lineHeight?: number;
  text?: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface StudioTemplatePreset {
  id: string;
  name: string;
  tag: string;
  surface: PrintSurface;
  text: string;
  subtext?: string;
  fill: string;
  fontFamily: string;
}

export interface SerializedDesignPayload {
  schemaVersion: number;
  productId: string;
  title: string;
  garmentColor: string;
  garmentSize: ProductSize;
  viewConfigs: Record<
    PrintSurface,
    {
      enabled: boolean;
      widthCm: number;
      heightCm: number;
    }
  >;
  canvasJson: Record<PrintSurface, Record<string, unknown>>;
  assetRefs: StudioAssetRef[];
  dpiWarnings: StudioDpiWarning[];
}
