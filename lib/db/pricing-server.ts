import prisma from "@/lib/db/prisma";
import { siteConfig } from "@/config/site";
import {
  DEFAULT_PRINT_PRICING,
  GARMENT_BASE_PRICES,
  buildCustomPriceSnapshot,
  computeCustomUnitPrice,
  isPlacementEnabled,
  normalizePlacementKeys,
  type PrintPricingEntry,
} from "@/lib/customizer/pricing";
import {
  CUSTOM_COLOR_CONFIG,
  getGarmentConfig,
  getWeightOption,
  getWeightTierLabel,
  isWeightAvailableForColor,
  normalizeFabricWeightOption,
  type FabricWeightOption,
} from "@/config/garments";
import { isPlacementKey, isSleevePlacement, type PlacementKey } from "@/lib/customizer/config";
import { isProductSize } from "@/config/sizes";
import { formatCustomColorName, isValidHexColor, normalizeHexColor } from "@/lib/customizer/colors";
import {
  customDesignSchema,
  describePrintsForProduction,
  hasDuplicatePlacements,
  isAllowedArtworkUrl,
} from "@/lib/customizer/design-schema";

export async function loadCustomPricingOverrides(): Promise<{
  weightOverrides: Record<string, FabricWeightOption[]>;
  customColorSurcharge: number;
}> {
  let weightOverrides: Record<string, FabricWeightOption[]> = {};
  let customColorSurcharge = CUSTOM_COLOR_CONFIG.surcharge;
  try {
    const settings = await prisma.storeSetting.findMany({
      where: { key: { in: ["customizer_weights_pricing", "customizer_color_surcharge"] } },
    });
    for (const s of settings) {
      if (s.key === "customizer_weights_pricing" && s.value) {
        const parsed = JSON.parse(s.value);
        if (parsed && typeof parsed === "object") {
          const normalized: Record<string, FabricWeightOption[]> = {};
          for (const [k, v] of Object.entries(parsed)) {
            if (Array.isArray(v)) {
              const items = v
                .map((item) => normalizeFabricWeightOption(item))
                .filter((item): item is FabricWeightOption => Boolean(item));
              if (items.length > 0) normalized[k] = items;
            }
          }
          weightOverrides = normalized;
        }
      } else if (s.key === "customizer_color_surcharge" && s.value) {
        const n = Number(s.value);
        if (Number.isFinite(n) && n >= 0) customColorSurcharge = n;
      }
    }
  } catch {
    /* use defaults */
  }
  return { weightOverrides, customColorSurcharge };
}

export async function resolveCustomGarmentBasePrice(slug: string): Promise<number | null> {
  if (!slug) return null;
  if (GARMENT_BASE_PRICES[slug] !== undefined) return GARMENT_BASE_PRICES[slug];
  const blank = await prisma.blankStock.findFirst({
    where: { garmentSlug: slug },
    select: { id: true },
  });
  return blank ? siteConfig.pricing.defaultMinCustomPrice || 350 : null;
}

export async function loadPrintPricing(includeInactive = false): Promise<PrintPricingEntry[]> {
  const records = await prisma.printPricing.findMany(
    includeInactive ? undefined : { where: { isActive: true } }
  );
  if (records.length === 0) return DEFAULT_PRINT_PRICING;
  const merged: PrintPricingEntry[] = records.map((r) => ({
    placementKey: r.placementKey,
    placementName: r.placementName,
    price: r.price,
    isIncluded: r.isIncluded,
    isActive: r.isActive,
  }));
  for (const def of DEFAULT_PRINT_PRICING) {
    if (!merged.some((m) => m.placementKey === def.placementKey)) {
      merged.push(def);
    }
  }
  return merged;
}

export interface VerifiedLineItem {
  productId: string | null;
  variantId: string | null;
  productName: string;
  garmentSlug: string | null;
  slug: string;
  color: string;
  size: string;
  gsm: number | null;
  weightLabel: string | null;
  weightDelta: number | null;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  quantity: number;
  stock: number;
  total: number;
  imageUrl: string | null;
  isCustom: boolean;
  customDesignId: string | null;
  customDesignJson: string | null;
  customArtworkUrl: string | null;
  customPlacements: string | null;
  customNotes: string | null;
  placementBreakdownJson: string | null;
  priceSnapshotJson: string | null;
}

export async function verifyAndPriceLineItem(
  rawItem: any,
  cachedPrintPricing?: PrintPricingEntry[]
): Promise<{ item?: VerifiedLineItem; error?: string; printPricing: PrintPricingEntry[] }> {
  const printPricing = cachedPrintPricing ?? (await loadPrintPricing(true));
  const requestedQty = Math.max(1, parseInt(rawItem?.quantity, 10) || 1);
  const sanitizedImageUrl =
    typeof rawItem?.imageUrl === "string" &&
    !rawItem.imageUrl.startsWith("data:") &&
    rawItem.imageUrl.length <= 1000
      ? rawItem.imageUrl
      : null;

  if (rawItem?.isCustom) {
    // Reject invalid hex early before Zod coercion if present
    const rawHex = rawItem.customDesign?.colorHex;
    if (rawHex !== undefined && rawHex !== null && !isValidHexColor(rawHex)) {
      return {
        error: "Invalid custom colour hex code. Expected format #RRGGBB.",
        printPricing,
      };
    }

    // Map legacy "outer-sleeve" inside customDesign.prints or placement before schema check
    if (Array.isArray(rawItem.customDesign?.prints)) {
      for (const p of rawItem.customDesign.prints) {
        if (p && (p.placementKey === "outer-sleeve" || p.placementKey === "outer_sleeve")) {
          p.placementKey = "left_sleeve";
          p.side = "side";
        }
      }
    }

    const parsed = customDesignSchema.safeParse(rawItem.customDesign ?? {});
    if (!parsed.success) {
      return {
        error: "Invalid custom design data. Please re-create the design in Custom Studio.",
        printPricing,
      };
    }
    const design = parsed.data;
    const prints = design.prints ?? [];
    if (hasDuplicatePlacements(prints)) {
      return {
        error: "Each print placement can only be used once.",
        printPricing,
      };
    }

    const slugFromProduct =
      typeof rawItem.productId === "string" && rawItem.productId.startsWith("custom-")
        ? rawItem.productId.slice("custom-".length)
        : "";
    const garmentSlug = design.garmentSlug || slugFromProduct || "oversized-tee";
    const basePrice = await resolveCustomGarmentBasePrice(garmentSlug);
    if (basePrice === null) {
      return {
        error: "This custom garment is no longer available.",
        printPricing,
      };
    }

    const { weightOverrides, customColorSurcharge: configuredColorSurcharge } =
      await loadCustomPricingOverrides();
    const garmentCfg = getGarmentConfig(garmentSlug);
    const gsm =
      design.gsm ??
      (rawItem.gsm !== undefined && rawItem.gsm !== null
        ? Number(rawItem.gsm)
        : garmentCfg.defaultWeightGsm);
    if (!Number.isInteger(gsm) || gsm <= 0) {
      return {
        error: `Invalid fabric weight (${String(gsm)} GSM) for ${garmentCfg.name}.`,
        printPricing,
      };
    }

    const weightOpt = getWeightOption(garmentSlug, gsm, weightOverrides);
    if (!weightOpt || !weightOpt.enabled) {
      return {
        error: `Selected fabric weight (${gsm} GSM) is unavailable for ${garmentCfg.name}.`,
        printPricing,
      };
    }

    const isCustomColor = Boolean(design.isCustomColor);
    const rawColorForCheck = isCustomColor ? null : String(design.colorName || rawItem.color || "");
    if (
      rawColorForCheck &&
      !isWeightAvailableForColor(garmentSlug, gsm, rawColorForCheck, garmentCfg.unavailableWeightsByColor)
    ) {
      return {
        error: `Selected fabric weight (${gsm} GSM) is unavailable in ${rawColorForCheck} for ${garmentCfg.name}.`,
        printPricing,
      };
    }
    const weightDiff = weightOpt.priceDelta;
    const weightLabel = getWeightTierLabel(gsm, garmentSlug);

    const resolvedHex = (design.colorHex && normalizeHexColor(design.colorHex)) || "#111111";
    const color = isCustomColor
      ? formatCustomColorName(resolvedHex)
      : String(design.colorName || rawItem.color || "Black").slice(0, 60);
    const appliedColorSurcharge = isCustomColor ? configuredColorSurcharge : 0;

    // Validate raw placement keys if provided explicitly (reject unknown or disabled placements)
    const rawPlacementList: string[] =
      prints.length > 0
        ? prints.map((p) => p.placementKey)
        : typeof design.placement === "string" && design.placement.trim()
          ? design.placement.split(",").map((s) => s.trim()).filter(Boolean)
          : [];

    const placements: PlacementKey[] = [];
    for (const rawKey of rawPlacementList) {
      const normalized =
        rawKey === "outer-sleeve" || rawKey === "outer_sleeve" ? "left_sleeve" : rawKey;
      if (!isPlacementKey(normalized)) {
        return {
          error: `Unknown print placement "${rawKey}".`,
          printPricing,
        };
      }
      if (!isPlacementEnabled(normalized, printPricing)) {
        return {
          error: `Print placement "${normalized}" is currently disabled.`,
          printPricing,
        };
      }
      if (isSleevePlacement(normalized) && !garmentCfg.sleevePrints.enabled) {
        return {
          error: `Sleeve printing is not available for ${garmentCfg.name}.`,
          printPricing,
        };
      }
      if (!placements.includes(normalized)) placements.push(normalized);
    }

    const isPlainGarment = placements.length === 0 && prints.length === 0;

    const breakdown = computeCustomUnitPrice(basePrice, placements, printPricing, {
      weightDiff,
      customColorSurcharge: appliedColorSurcharge,
      sleeveBundlePrice: garmentCfg.sleevePrints.bundlePrice,
    });
    const placementItemsWithArt = breakdown.placementItems.map((pl) => {
      const matchedPrint = prints.find((p) => p.placementKey === pl.key);
      return {
        ...pl,
        artworkUrl: matchedPrint?.type === "image" ? matchedPrint.artworkUrl ?? null : null,
      };
    });
    const unitPrice = breakdown.unitPrice;
    const rawSize =
      rawItem.size !== undefined && rawItem.size !== null && String(rawItem.size).trim() !== ""
        ? String(rawItem.size).trim().toUpperCase()
        : "M";
    if (!isProductSize(rawSize)) {
      return {
        error: `Unsupported garment size "${rawSize}". Select a valid size between XXS and 5XL.`,
        printPricing,
      };
    }
    const size = rawSize;
    const rawBaseName = String(design.garmentName || rawItem.name || garmentCfg.name)
      .replace(/^(Custom|Plain)\s+/i, "")
      .slice(0, 100);
    const productName = isPlainGarment ? `Plain ${rawBaseName}` : `Custom ${rawBaseName}`;
    const sku = `D19-${isPlainGarment ? "PLAIN" : "CUSTOM"}-${garmentSlug}-${gsm}-${size}`.toUpperCase();

    const clampedQty = Math.min(50, requestedQty);
    const verifiedLineTotal = unitPrice * clampedQty;
    if (
      rawItem.expectedUnitPrice !== undefined &&
      Number(rawItem.expectedUnitPrice) !== unitPrice
    ) {
      return {
        error: "Submitted item price does not match server-calculated price.",
        printPricing,
      };
    }
    if (
      (rawItem.clientTotal !== undefined || rawItem.expectedTotal !== undefined) &&
      Number(rawItem.clientTotal ?? rawItem.expectedTotal) !== verifiedLineTotal
    ) {
      return {
        error: "Submitted item total does not match server-calculated total.",
        printPricing,
      };
    }

    const artworkUrls = prints
      .filter((p) => p.type === "image" && p.artworkUrl)
      .map((p) => p.artworkUrl as string);
    if (artworkUrls.length === 0 && isAllowedArtworkUrl(design.logoUrl)) {
      artworkUrls.push(design.logoUrl);
    }
    const customArtworkUrl = artworkUrls.length > 0 ? artworkUrls.join("\n") : null;
    const customPlacements = JSON.stringify({
      version: 2,
      garmentSlug,
      colorHex: resolvedHex,
      isCustomColor,
      gsm,
      weightLabel,
      weightDelta: weightDiff,
      placements,
      prints,
    });
    const customNotes =
      prints.length > 0
        ? describePrintsForProduction(prints)
        : isPlainGarment
          ? "Plain garment — no customization selected"
          : [
              `Legacy design — placements: ${placements.join(", ")}`,
              design.customText
                ? `Text: "${design.customText}" (${design.fontFamily ?? "default font"}, ${design.textColor ?? ""})`
                : null,
            ]
              .filter(Boolean)
              .join("\n");

    const customDesignId =
      typeof rawItem.customDesign?.designId === "string" && rawItem.customDesign.designId
        ? rawItem.customDesign.designId.slice(0, 80)
        : `custom-${garmentSlug}-${gsm}-${size}-${resolvedHex}-${Buffer.from(customPlacements)
            .toString("base64url")
            .slice(0, 24)}`;

    const snapshot = buildCustomPriceSnapshot({
      garmentSlug,
      garmentName: garmentCfg.name,
      colorName: color,
      colorHex: resolvedHex,
      isCustomColor,
      customColorSurcharge: appliedColorSurcharge,
      gsm,
      weightSurcharge: weightDiff,
      basePrice,
      placements: placementItemsWithArt,
      unitPrice,
      quantity: clampedQty,
    });

    return {
      printPricing,
      item: {
        productId: null,
        variantId: null,
        productName,
        garmentSlug,
        slug: "customize",
        color,
        size,
        gsm,
        weightLabel,
        weightDelta: weightDiff,
        sku,
        price: unitPrice,
        compareAtPrice: null,
        quantity: clampedQty,
        stock: 50,
        total: verifiedLineTotal,
        imageUrl: sanitizedImageUrl,
        isCustom: true,
        customDesignId,
        customDesignJson: JSON.stringify({
          ...design,
          gsm,
          weightLabel,
          weightDelta: weightDiff,
          colorName: color,
          colorHex: resolvedHex,
          isCustomColor,
          designId: customDesignId,
          priceBreakdown: { ...breakdown, placementItems: placementItemsWithArt },
        }),
        customArtworkUrl,
        customPlacements,
        customNotes,
        placementBreakdownJson: JSON.stringify(placementItemsWithArt),
        priceSnapshotJson: JSON.stringify(snapshot),
      },
    };
  }

  if (rawItem?.variantId) {
    const variant = await prisma.productVariant.findUnique({
      where: { id: String(rawItem.variantId) },
      include: {
        product: {
          include: {
            images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          },
        },
      },
    });
    if (!variant || !variant.isActive || !variant.product.isPublished) {
      return { error: "Selected variant is unavailable.", printPricing };
    }
    if (variant.stock <= 0) {
      return { error: `${variant.product.name} (${variant.size}) is out of stock.`, printPricing };
    }
    const unitPrice = variant.price || variant.product.price;
    const clampedQty = Math.min(variant.stock, requestedQty);
    const variantGsm = variant.gsm ?? null;
    return {
      printPricing,
      item: {
        productId: variant.productId,
        variantId: variant.id,
        productName: variant.product.name,
        garmentSlug: null,
        slug: variant.product.slug,
        color: variant.colorName || rawItem.color || "Black",
        size: variant.size || rawItem.size || "M",
        gsm: variantGsm,
        weightLabel: variantGsm ? getWeightTierLabel(variantGsm) : null,
        weightDelta: 0,
        sku: variant.sku,
        price: unitPrice,
        compareAtPrice: variant.compareAtPrice ?? variant.product.compareAtPrice ?? null,
        quantity: clampedQty,
        stock: variant.stock,
        total: unitPrice * clampedQty,
        imageUrl: sanitizedImageUrl || variant.product.images[0]?.url || null,
        isCustom: false,
        customDesignId: null,
        customDesignJson: null,
        customArtworkUrl: null,
        customPlacements: null,
        customNotes: null,
        placementBreakdownJson: null,
        priceSnapshotJson: null,
      },
    };
  }

  if (rawItem?.productId) {
    const product = await prisma.product.findUnique({
      where: { id: String(rawItem.productId) },
      include: {
        variants: { where: { isActive: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
      },
    });
    if (!product || !product.isPublished) {
      return { error: "Product is unavailable.", printPricing };
    }

    const reqColor = String(rawItem.color || "").toLowerCase();
    const reqSize = String(rawItem.size || "").toLowerCase();
    const matchedVariant =
      product.variants.find(
        (v) =>
          v.size.toLowerCase() === reqSize &&
          (!reqColor || v.colorName.toLowerCase() === reqColor)
      ) || product.variants[0];

    const stock = matchedVariant ? matchedVariant.stock : 50;
    if (matchedVariant && stock <= 0) {
      return { error: `${product.name} is out of stock.`, printPricing };
    }
    const unitPrice = matchedVariant?.price || product.price;
    const clampedQty = Math.min(stock, requestedQty);
    const matchedGsm = matchedVariant?.gsm ?? null;
    return {
      printPricing,
      item: {
        productId: product.id,
        variantId: matchedVariant?.id ?? null,
        productName: product.name,
        garmentSlug: null,
        slug: product.slug,
        color: matchedVariant?.colorName || rawItem.color || "Black",
        size: matchedVariant?.size || rawItem.size || "M",
        gsm: matchedGsm,
        weightLabel: matchedGsm ? getWeightTierLabel(matchedGsm) : null,
        weightDelta: 0,
        sku: matchedVariant?.sku || product.sku,
        price: unitPrice,
        compareAtPrice: matchedVariant?.compareAtPrice ?? product.compareAtPrice ?? null,
        quantity: clampedQty,
        stock,
        total: unitPrice * clampedQty,
        imageUrl: sanitizedImageUrl || product.images[0]?.url || null,
        isCustom: false,
        customDesignId: null,
        customDesignJson: null,
        customArtworkUrl: null,
        customPlacements: null,
        customNotes: null,
        placementBreakdownJson: null,
        priceSnapshotJson: null,
      },
    };
  }

  return { error: "Product reference is missing or invalid.", printPricing };
}
