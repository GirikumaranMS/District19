import type { PlacementKey, PrintGeometry, TextFontKey } from "@/lib/customizer/config";

export interface ImageArtwork {
  kind: "image";
  /** Local object URL used for previews (no CORS / no network). */
  previewSrc: string;
  naturalWidth: number;
  naturalHeight: number;
  fileName: string;
  /** Server URL returned by /api/upload once the upload finishes. */
  uploadUrl?: string;
  uploadState: "uploading" | "done" | "error";
  uploadError?: string;
}

export interface TextArtwork {
  kind: "text";
  text: string;
  fontKey: TextFontKey;
  color: string;
  /** Rendered PNG data URL of the text, used as the print image. */
  previewSrc: string;
  naturalWidth: number;
  naturalHeight: number;
}

export type Artwork = ImageArtwork | TextArtwork;

export interface StudioPrint extends PrintGeometry {
  key: PlacementKey;
  artwork: Artwork | null;
}

export type ViewMode = "front" | "back" | "side" | "360";

export interface RectPct {
  left: number;
  top: number;
  width: number;
  height: number;
}
