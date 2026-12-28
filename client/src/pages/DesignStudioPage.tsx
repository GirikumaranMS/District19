import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { catalogApi, designsApi } from "@/services/api";
import { useAuthStore } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";
import type { Product, ProductSize } from "@/types/domain";
import { StudioCanvas } from "@/editor/canvas/StudioCanvas";
import { LeftSidebar } from "@/editor/components/LeftSidebar";
import { RightPropertiesPanel } from "@/editor/components/RightPropertiesPanel";
import { TopToolbar } from "@/editor/components/TopToolbar";
import { useFabricStudio } from "@/editor/hooks/useFabricStudio";
import { useStudioStore } from "@/editor/stores/studio-store";
import type { PrintSurface } from "@/editor/types/studio.types";
import { PRINT_ZONES, resolveGarmentMockupUrl } from "@/editor/utils/print-area";

export default function DesignStudioPage() {
  const { productId = "oversized-custom-blank" } = useParams();
  const [searchParams] = useSearchParams();
  const designIdParam = searchParams.get("designId");
  const navigate = useNavigate();

  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);

  const user = useAuthStore((s) => s.user);
  const addCartItem = useCartStore((s) => s.addItem);

  const { data: catalogRes, isLoading } = useQuery({
    queryKey: ["studio-custom-products"],
    queryFn: () => catalogApi.listProducts({ productType: "CUSTOMIZABLE", limit: 20 }),
  });

  const { data: productRes } = useQuery({
    queryKey: ["studio-product", productId],
    queryFn: () => catalogApi.getProduct(productId),
    enabled: Boolean(productId),
  });

  const { data: savedDesignRes } = useQuery({
    queryKey: ["studio-design", designIdParam],
    queryFn: () => designsApi.getDesign(designIdParam!),
    enabled: Boolean(designIdParam && user),
  });

  const customProducts: Product[] = useMemo(() => {
    const list = catalogRes?.data ?? [];
    if (productRes?.data.product && !list.some((p) => p.id === productRes.data.product.id)) {
      return [productRes.data.product, ...list];
    }
    return list;
  }, [catalogRes?.data, productRes?.data.product]);

  const activeProduct: Product | undefined = useMemo(() => {
    return (
      productRes?.data.product ??
      customProducts.find((p) => p.id === productId || p.slug === productId) ??
      customProducts[0]
    );
  }, [customProducts, productId, productRes?.data.product]);

  const initStudio = useStudioStore((s) => s.initStudio);
  const title = useStudioStore((s) => s.title);
  const garmentColor = useStudioStore((s) => s.garmentColor);
  const garmentSize = useStudioStore((s) => s.garmentSize);
  const activeSurface = useStudioStore((s) => s.activeSurface);
  const surfaceJsons = useStudioStore((s) => s.surfaceJsons);
  const assetRefs = useStudioStore((s) => s.assetRefs);
  const dpiWarnings = useStudioStore((s) => s.dpiWarnings);
  const savedDesignId = useStudioStore((s) => s.savedDesignId);
  const setSavedMetadata = useStudioStore((s) => s.setSavedMetadata);

  const studio = useFabricStudio(canvasElRef);

  // Hydrate studio once product or saved draft loads
  useEffect(() => {
    if (!activeProduct) return;
    const saved = savedDesignRes?.data.design;
    const ver = saved?.currentVersion;

    const initialColor =
      saved?.garmentColor ??
      searchParams.get("colour") ??
      activeProduct.variants[0]?.colorName ??
      "Obsidian Black";
    const initialSize =
      (saved?.garmentSize as ProductSize | undefined) ??
      (activeProduct.variants[0]?.size as ProductSize | undefined) ??
      "L";

    initStudio({
      productId: activeProduct.id,
      garmentColor: initialColor,
      garmentSize: initialSize,
      designId: saved?.id ?? null,
      versionNumber: ver?.versionNumber ?? null,
      title: saved?.title ?? `${activeProduct.name} Custom`,
      surfaceJsons: (ver?.canvasJson as Partial<Record<PrintSurface, Record<string, unknown>>>) ?? undefined,
      assetRefs: ver?.assetRefs ?? [],
      dpiWarnings: (ver?.dpiWarnings as typeof dpiWarnings) ?? [],
    });
  }, [activeProduct?.id, savedDesignRes?.data.design?.id]);

  // Calculate display price (base garment + extra print zones with non-empty objects)
  const unitPriceInr = useMemo(() => {
    if (!activeProduct) return 0;
    const matchedVariant = activeProduct.variants.find(
      (v) => v.colorName === garmentColor && v.size === garmentSize
    );
    const base = matchedVariant?.priceOverrideInr ?? activeProduct.basePriceInr;

    const extra = (Object.keys(PRINT_ZONES) as PrintSurface[]).reduce((sum, key) => {
      const objs = Array.isArray(surfaceJsons[key]?.objects) ? surfaceJsons[key].objects : [];
      return objs.length > 0 ? sum + PRINT_ZONES[key].surchargeInr : sum;
    }, 0);

    return base + extra;
  }, [activeProduct, garmentColor, garmentSize, surfaceJsons]);

  async function saveDesignAndExport(runExport: boolean): Promise<{
    designId: string;
    versionId: string;
    previewUrl: string | undefined;
  } | null> {
    if (!activeProduct) return null;
    if (!user) {
      toast.error("Please sign in to save versions & export print files.");
      navigate("/login");
      return null;
    }

    setIsSaving(true);
    try {
      const { mergedCanvasJson, surfaces } = await studio.exportAllProductionSurfaces();
      const previewDataUrl = studio.exportPreviewDataUrl();

      const viewConfigs = (Object.keys(PRINT_ZONES) as PrintSurface[]).reduce(
        (acc, key) => ({
          ...acc,
          [key]: {
            enabled: Array.isArray(mergedCanvasJson[key]?.objects) &&
              (mergedCanvasJson[key].objects as unknown[]).length > 0,
            widthCm: PRINT_ZONES[key].widthCm,
            heightCm: PRINT_ZONES[key].heightCm,
          },
        }),
        {} as Record<string, unknown>
      );

      let designId = savedDesignId;
      let versionId: string;
      let versionNum: number;
      let savedPreview: string | undefined;

      if (!designId) {
        const res = await designsApi.createDesign({
          productId: activeProduct.id,
          title,
          garmentColor,
          garmentSize,
          canvasJson: mergedCanvasJson,
          viewConfigs,
          assetRefs,
          dpiWarnings,
          previewDataUrl,
        });
        designId = res.data.design.id;
        versionId = res.data.version.id;
        versionNum = res.data.version.versionNumber;
        savedPreview = res.data.design.previewUrl ?? undefined;
      } else {
        const res = await designsApi.saveVersion(designId, {
          schemaVersion: 1,
          canvasJson: mergedCanvasJson,
          viewConfigs,
          assetRefs,
          dpiWarnings,
          previewDataUrl,
        });
        versionId = res.data.version.id;
        versionNum = res.data.version.versionNumber;
        savedPreview = res.data.design.previewUrl ?? undefined;
      }

      setSavedMetadata(designId, versionNum);

      if (runExport && surfaces.length > 0) {
        await designsApi.exportProduction(designId, {
          versionId,
          surfaces,
        });
      }

      return { designId, versionId, previewUrl: savedPreview ?? previewDataUrl };
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save design draft.");
      return null;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveDraft() {
    const saved = await saveDesignAndExport(false);
    if (saved) {
      toast.success("Design version saved to your account.");
    }
  }

  async function handleAddToCart() {
    if (!activeProduct) return;

    const variant =
      activeProduct.variants.find((v) => v.colorName === garmentColor && v.size === garmentSize) ??
      activeProduct.variants[0];

    if (!variant) {
      toast.error("No matching garment variant is available.");
      return;
    }

    const saved = await saveDesignAndExport(true);
    if (!saved && user) return;

    const preview = saved?.previewUrl ?? studio.exportPreviewDataUrl();

    addCartItem({
      productId: activeProduct.id,
      variantId: variant.id,
      slug: activeProduct.slug,
      name: `${activeProduct.name} (${title})`,
      itemType: "CUSTOM",
      colorName: variant.colorName,
      colorHex: variant.colorHex,
      size: variant.size,
      quantity: 1,
      unitPriceInr,
      imageUrl: resolveGarmentMockupUrl(variant.colorName, "front"),
      designId: saved?.designId,
      designVersionId: saved?.versionId,
      designPreviewUrl: preview,
    });

    toast.success("Custom garment & production print files added to bag.");
  }

  if (isLoading || !activeProduct) {
    return (
      <div className="d19-container py-20 text-center font-mono text-xs text-neutral-400">
        Loading District19 Design Studio...
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-[#0A0A0A]">
      <TopToolbar
        products={customProducts}
        activeProductId={activeProduct.id}
        onSelectProduct={(nextId) => navigate(`/design/${nextId}`)}
        onSwitchSurface={studio.switchSurface}
        onUndo={studio.handleUndo}
        onRedo={studio.handleRedo}
        onSaveDraft={handleSaveDraft}
        onPreview={() => {
          setPreviewImageUrl(studio.exportPreviewDataUrl());
          setPreviewOpen(true);
        }}
        onAddToCart={handleAddToCart}
        isSaving={isSaving}
        unitPriceInr={unitPriceInr}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <LeftSidebar
          product={activeProduct}
          onAddText={studio.addTextLayer}
          onAddImage={studio.addImageUrl}
          onAddSvg={studio.addSvgMarkup}
          onApplyTemplate={studio.applyTemplatePreset}
          onSelectLayer={studio.selectLayerById}
          onActOnLayer={studio.actOnLayer}
        />

        <StudioCanvas canvasElRef={canvasElRef} />

        <RightPropertiesPanel
          onUpdateObject={studio.updateSelectedObject}
          onAlign={studio.alignSelected}
          onActOnLayer={studio.actOnLayer}
        />
      </div>

      {/* Preview Modal */}
      <Dialog.Root open={previewOpen} onOpenChange={setPreviewOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-lg rounded-xl border border-white/15 bg-[#111111] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <Dialog.Title className="text-sm font-black uppercase text-white">
                {title} · {PRINT_ZONES[activeSurface].label}
              </Dialog.Title>
              <Dialog.Close className="p-1 text-neutral-400 hover:text-white">
                <X className="w-4 h-4" />
              </Dialog.Close>
            </div>
            <div className="relative rounded-lg bg-[#181818] border border-white/10 aspect-[5/6] overflow-hidden flex items-center justify-center">
              <img
                src={resolveGarmentMockupUrl(garmentColor, activeSurface)}
                alt="Garment preview"
                className="w-full h-full object-contain p-4"
              />
              {previewImageUrl && (
                <img
                  src={previewImageUrl}
                  alt="Artwork overlay"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setPreviewOpen(false)}>
                Keep Editing
              </Button>
              <Button size="sm" onClick={handleAddToCart}>
                Add to Bag · ₹{unitPriceInr.toLocaleString("en-IN")}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
