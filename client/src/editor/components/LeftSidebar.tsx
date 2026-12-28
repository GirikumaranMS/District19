import React, { useRef, useState } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  LayoutTemplate,
  Lock,
  Palette,
  Shapes,
  Trash2,
  Type,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { designsApi } from "@/services/api";
import { useAuthStore } from "@/stores/auth-store";
import { PRODUCT_SIZES, type Product } from "@/types/domain";
import { useStudioStore } from "../stores/studio-store";
import type { StudioTemplatePreset } from "../types/studio.types";
import { STUDIO_FONTS, STUDIO_GRAPHICS, STUDIO_TEMPLATES } from "../utils/print-area";

type LeftTab = "templates" | "text" | "uploads" | "graphics" | "layers" | "colours";

interface LeftSidebarProps {
  product: Product;
  onAddText: (opts: { text: string; fontFamily: string; fill: string; fontSize: number }) => void;
  onAddImage: (
    url: string,
    meta: { name: string; naturalWidth?: number | null; naturalHeight?: number | null }
  ) => void;
  onAddSvg: (svg: string, name: string) => void;
  onApplyTemplate: (preset: StudioTemplatePreset) => void;
  onSelectLayer: (id: string) => void;
  onActOnLayer: (
    id: string,
    action: "forward" | "backward" | "front" | "back" | "lock" | "hide" | "duplicate" | "delete"
  ) => void;
}

const TABS: Array<{ id: LeftTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "templates", label: "Templates", icon: LayoutTemplate },
  { id: "text", label: "Text", icon: Type },
  { id: "uploads", label: "Uploads", icon: ImagePlus },
  { id: "graphics", label: "Graphics", icon: Shapes },
  { id: "layers", label: "Layers", icon: Layers },
  { id: "colours", label: "Colours", icon: Palette },
];

export function LeftSidebar({
  product,
  onAddText,
  onAddImage,
  onAddSvg,
  onApplyTemplate,
  onSelectLayer,
  onActOnLayer,
}: LeftSidebarProps) {
  const [tab, setTab] = useState<LeftTab>("text");
  const [textDraft, setTextDraft] = useState("DISTRICT19");
  const [textFont, setTextFont] = useState<string>(STUDIO_FONTS[1]);
  const [textColor, setTextColor] = useState("#FBBF24");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const user = useAuthStore((s) => s.user);
  const layers = useStudioStore((s) => s.layers);
  const selectedLayerId = useStudioStore((s) => s.selectedLayerId);
  const garmentColor = useStudioStore((s) => s.garmentColor);
  const garmentSize = useStudioStore((s) => s.garmentSize);
  const assetRefs = useStudioStore((s) => s.assetRefs);
  const addAssetRef = useStudioStore((s) => s.addAssetRef);
  const setGarmentColor = useStudioStore((s) => s.setGarmentColor);
  const setGarmentSize = useStudioStore((s) => s.setGarmentSize);

  const colors = Array.from(
    new Map(product.variants.map((v) => [v.colorName, { name: v.colorName, hex: v.colorHex }])).values()
  );

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("File exceeds the 10 MB artwork limit.");
      return;
    }

    const isSvg = file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");
    const isRaster = ["image/png", "image/jpeg", "image/jpg"].includes(file.type.toLowerCase());
    if (!isSvg && !isRaster) {
      toast.error("Only PNG, JPG, and sanitized SVG files are accepted.");
      return;
    }

    // Authenticated uploads go through server sanitizer & Supabase Storage bucket
    if (user) {
      setUploading(true);
      try {
        const res = await designsApi.uploadArtwork(file);
        const asset = res.data.asset;
        addAssetRef({
          path: asset.path,
          bucket: asset.bucket,
          url: asset.signedUrl,
          mimeType: asset.mimeType,
          width: asset.width,
          height: asset.height,
          originalName: asset.originalName,
        });

        if (isSvg) {
          const text = await file.text();
          await onAddSvg(text, file.name);
        } else {
          await onAddImage(asset.signedUrl, {
            name: file.name,
            naturalWidth: asset.width,
            naturalHeight: asset.height,
          });
        }
        toast.success(`Uploaded ${file.name}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setUploading(false);
      }
      return;
    }

    // Guest local canvas placement (encourages sign-in to persist drafts)
    if (isSvg) {
      const svgText = await file.text();
      await onAddSvg(svgText, file.name);
    } else {
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === "string") {
          await onAddImage(reader.result, { name: file.name });
        }
      };
      reader.readAsDataURL(file);
    }
    toast.info("Artwork added locally. Sign in to upload & save cloud design versions.");
  }

  return (
    <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-white/15 bg-[#111111] flex flex-col shrink-0">
      {/* Vertical/Grid Tab Rail */}
      <div className="grid grid-cols-6 border-b border-white/10 bg-[#0C0C0C]">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center py-2.5 px-1 text-[10px] font-mono uppercase gap-1 border-b-2 transition-colors ${
                active
                  ? "border-amber-400 text-amber-400 bg-white/[0.03]"
                  : "border-transparent text-neutral-400 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-4 flex-1 overflow-y-auto space-y-4 max-h-[420px] lg:max-h-none">
        {tab === "templates" && (
          <div className="space-y-2.5">
            <p className="text-[11px] font-mono uppercase text-neutral-400">Quick Drop Layouts</p>
            {STUDIO_TEMPLATES.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyTemplate(preset)}
                className="w-full text-left p-3 rounded-lg border border-white/10 bg-[#181818] hover:border-amber-400/60 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{preset.name}</span>
                  <span className="text-[10px] font-mono text-amber-400">{preset.tag}</span>
                </div>
                <p className="text-[11px] font-mono text-neutral-400 mt-1">
                  Target: {preset.surface.replace("_", " ")}
                </p>
              </button>
            ))}
          </div>
        )}

        {tab === "text" && (
          <div className="space-y-3">
            <p className="text-[11px] font-mono uppercase text-neutral-400">Add Typography</p>
            <textarea
              rows={2}
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              className="w-full px-3 py-2 rounded bg-[#0A0A0A] border border-white/15 text-sm text-white focus:border-amber-400 outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={textFont}
                onChange={(e) => setTextFont(e.target.value)}
                className="px-2.5 py-2 rounded bg-[#0A0A0A] border border-white/15 text-xs text-white"
              >
                {STUDIO_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <input
                type="color"
                aria-label="Text color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="w-full h-9 rounded bg-[#0A0A0A] border border-white/15 px-1 cursor-pointer"
              />
            </div>
            <Button
              type="button"
              className="w-full"
              onClick={() =>
                onAddText({
                  text: textDraft.trim() || "DISTRICT19",
                  fontFamily: textFont,
                  fill: textColor,
                  fontSize: 34,
                })
              }
            >
              Add Text Layer
            </Button>
          </div>
        )}

        {tab === "uploads" && (
          <div className="space-y-3">
            <p className="text-[11px] font-mono uppercase text-neutral-400">
              Upload Artwork (PNG / JPG / SVG)
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
              className="hidden"
              onChange={handleFileUpload}
            />
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus className="w-4 h-4" />
              {uploading ? "Validating & Uploading..." : "Choose File (Max 10 MB)"}
            </Button>
            <p className="text-[11px] text-neutral-400">
              300 DPI transparent PNGs recommended. SVGs are sanitized automatically on upload.
            </p>

            {assetRefs.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <p className="text-[11px] font-mono uppercase text-neutral-400">Recent Uploads</p>
                <div className="grid grid-cols-2 gap-2">
                  {assetRefs.map((asset) => (
                    <button
                      key={asset.path}
                      type="button"
                      onClick={() =>
                        onAddImage(asset.url, {
                          name: asset.originalName,
                          naturalWidth: asset.width,
                          naturalHeight: asset.height,
                        })
                      }
                      className="p-2 rounded border border-white/10 bg-[#181818] hover:border-amber-400/60 text-left"
                    >
                      <img
                        src={asset.url}
                        alt={asset.originalName}
                        className="w-full h-16 object-contain rounded bg-black/50 mb-1.5"
                      />
                      <span className="block text-[10px] font-mono text-neutral-300 truncate">
                        {asset.originalName}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "graphics" && (
          <div className="space-y-2.5">
            <p className="text-[11px] font-mono uppercase text-neutral-400">Studio Vector Marks</p>
            <div className="grid grid-cols-2 gap-2.5">
              {STUDIO_GRAPHICS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onAddSvg(g.svg, g.name)}
                  className="p-3 rounded-lg border border-white/10 bg-[#181818] hover:border-amber-400/60 flex flex-col items-center gap-2"
                >
                  <div
                    className="w-12 h-12 flex items-center justify-center"
                    dangerouslySetInnerHTML={{ __html: g.svg }}
                  />
                  <span className="text-[11px] font-mono text-neutral-200">{g.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "layers" && (
          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase text-neutral-400">
              Active Surface Stack ({layers.length})
            </p>
            {layers.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4">No artwork placed on this view yet.</p>
            ) : (
              layers.map((layer) => {
                const selected = selectedLayerId === layer.id;
                return (
                  <div
                    key={layer.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                      selected
                        ? "border-amber-400 bg-amber-400/10"
                        : "border-white/10 bg-[#181818]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLayer(layer.id)}
                      className="text-left flex-1 min-w-0"
                    >
                      <span className="block text-xs font-bold text-white truncate">
                        {layer.name}
                      </span>
                      <span className="block text-[10px] font-mono text-neutral-400 uppercase">
                        {layer.type}
                      </span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={layer.visible ? "Hide layer" : "Show layer"}
                        onClick={() => onActOnLayer(layer.id, "hide")}
                        className="p-1 text-neutral-400 hover:text-white"
                      >
                        {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label={layer.locked ? "Unlock layer" : "Lock layer"}
                        onClick={() => onActOnLayer(layer.id, "lock")}
                        className="p-1 text-neutral-400 hover:text-white"
                      >
                        {layer.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label="Duplicate layer"
                        onClick={() => onActOnLayer(layer.id, "duplicate")}
                        className="p-1 text-neutral-400 hover:text-white"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete layer"
                        onClick={() => onActOnLayer(layer.id, "delete")}
                        className="p-1 text-neutral-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "colours" && (
          <div className="space-y-5">
            <div>
              <p className="text-[11px] font-mono uppercase text-neutral-400 mb-2">
                Garment Colour: <span className="text-white">{garmentColor}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setGarmentColor(c.name)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${
                      garmentColor === c.name
                        ? "border-amber-400 text-amber-400 bg-amber-400/10"
                        : "border-white/15 text-neutral-300"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-mono uppercase text-neutral-400 mb-2">
                Garment Size (XXS – 5XL)
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {PRODUCT_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setGarmentSize(sz)}
                    className={`py-1.5 rounded text-xs font-mono border ${
                      garmentSize === sz
                        ? "border-amber-400 bg-amber-400 text-black font-bold"
                        : "border-white/15 bg-[#181818] text-neutral-300 hover:border-white/35"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
