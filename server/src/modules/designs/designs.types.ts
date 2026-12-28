export type PrintSurface = "front" | "back" | "left_sleeve" | "right_sleeve";

export interface DesignDpiWarning {
  objectId: string;
  surface: PrintSurface;
  effectiveDpi: number;
  recommendedDpi: number;
  severity: "warning" | "critical";
  message: string;
}

export interface DesignAssetRef {
  path: string;
  bucket: string;
  url: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  originalName: string;
}

export interface DesignPrintExport {
  surface: PrintSurface;
  bucket: string;
  path: string;
  signedUrl: string;
  widthPx: number;
  heightPx: number;
  widthCm: number;
  heightCm: number;
  dpi: number;
  hasTransparency: boolean;
  exportedAt: string;
}

export interface DesignVersionRecord {
  id: string;
  designId: string;
  versionNumber: number;
  schemaVersion: number;
  canvasJson: Record<string, unknown>;
  viewConfigs: Record<string, unknown>;
  assetRefs: DesignAssetRef[];
  printExports: Record<string, DesignPrintExport> | null;
  previewUrl: string | null;
  dpiWarnings: DesignDpiWarning[];
  isValidated: boolean;
  createdBy: string;
  createdAt: string;
}

export interface DesignRecord {
  id: string;
  userId: string;
  productId: string;
  title: string;
  garmentColor: string;
  garmentSize: string;
  currentVersionId: string | null;
  previewUrl: string | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  currentVersion?: DesignVersionRecord | null;
}

export interface UploadedDesignAsset {
  bucket: string;
  path: string;
  signedUrl: string;
  mimeType: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  hasAlpha: boolean;
  originalName: string;
}
