import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import {
  CUSTOM_COLOR_CONFIG,
  GARMENT_LIST,
  getGarmentConfig,
  getGarmentWeights,
  type FabricWeightOption,
} from "@/config/garments";
import { PRESET_COLORS } from "@/lib/customizer/colors";
import {
  DEFAULT_PRINT_PRICING,
  GARMENT_BASE_PRICES,
  type PrintPricingEntry,
} from "@/lib/customizer/pricing";

export const dynamic = "force-dynamic";

const DEFAULT_SIZES = ["S", "M", "L", "XL", "XXL"].map((size) => ({
  size,
  available: 50,
  inStock: true,
}));

async function loadFabricWeightOverrides(): Promise<Record<string, FabricWeightOption[]>> {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { key: "customizer_weights_pricing" },
    });
    if (!setting?.value) return {};
    const parsed = JSON.parse(setting.value);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, FabricWeightOption[]>) : {};
  } catch {
    return {};
  }
}

async function loadCustomColorSurcharge(): Promise<number> {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { key: "customizer_color_surcharge" },
    });
    if (!setting?.value) return CUSTOM_COLOR_CONFIG.surcharge;
    const val = Number(setting.value);
    return Number.isFinite(val) && val >= 0 ? val : CUSTOM_COLOR_CONFIG.surcharge;
  } catch {
    return CUSTOM_COLOR_CONFIG.surcharge;
  }
}

function getDefaultCustomizerOptions(weightOverrides: Record<string, FabricWeightOption[]> = {}, colorSurcharge = CUSTOM_COLOR_CONFIG.surcharge) {
  const garments = GARMENT_LIST.map((g) => {
    const fabricWeights = getGarmentWeights(g.slug, weightOverrides);
    return {
      id: g.slug,
      name: g.name,
      slug: g.slug,
      basePrice: g.basePrice,
      thumbnail: g.thumbnail,
      views: g.views,
      exclusions: g.exclusions,
      defaultWeightGsm: g.defaultWeightGsm,
      unavailableWeightsByColor: g.unavailableWeightsByColor ?? {},
      sleevePrints: g.sleevePrints,
      colors: [...PRESET_COLORS],
      sizes: DEFAULT_SIZES,
      gsms: fabricWeights.filter((w) => w.enabled).map((w) => w.gsm),
      fabricWeights,
    };
  });

  return {
    success: true,
    fallback: true,
    garments,
    printPricing: DEFAULT_PRINT_PRICING,
    bulkTiers: [],
    printMethods: [],
    customColorConfig: {
      ...CUSTOM_COLOR_CONFIG,
      surcharge: colorSurcharge,
    },
  };
}

export async function GET() {
  const [weightOverrides, colorSurcharge] = await Promise.all([
    loadFabricWeightOverrides(),
    loadCustomColorSurcharge(),
  ]);

  try {
    const blanks = await prisma.blankStock.findMany({
      orderBy: [{ garmentName: "asc" }, { colorName: "asc" }, { size: "asc" }],
    });

    const garmentMap = new Map<
      string,
      {
        id: string;
        name: string;
        slug: string;
        basePrice: number;
        colors: Map<string, { name: string; hex: string }>;
        sizes: Map<string, { size: string; available: number; inStock: boolean }>;
        gsms: Set<number>;
      }
    >();

    for (const b of blanks) {
      if (!garmentMap.has(b.garmentSlug)) {
        const cfg = getGarmentConfig(b.garmentSlug);
        garmentMap.set(b.garmentSlug, {
          id: b.garmentSlug,
          name: b.garmentName,
          slug: b.garmentSlug,
          basePrice: GARMENT_BASE_PRICES[b.garmentSlug] ?? cfg.basePrice,
          colors: new Map(),
          sizes: new Map(),
          gsms: new Set(),
        });
      }

      const g = garmentMap.get(b.garmentSlug)!;
      g.colors.set(b.colorName, { name: b.colorName, hex: b.colorHex });

      const existingSize = g.sizes.get(b.size);
      const available = existingSize ? existingSize.available + b.available : b.available;
      g.sizes.set(b.size, {
        size: b.size,
        available,
        inStock: available > 0,
      });

      if (b.gsm) {
        g.gsms.add(b.gsm);
      }
    }

    const GARMENT_ORDER = GARMENT_LIST.map((g) => g.slug);
    const COLOR_ORDER = PRESET_COLORS.map((c) => c.name);

    const garments = Array.from(garmentMap.values())
      .map((g) => {
        const reg = getGarmentConfig(g.slug);
        const fabricWeights = getGarmentWeights(reg.slug, weightOverrides);
        return {
          id: g.id,
          name: g.name,
          slug: g.slug,
          basePrice: g.basePrice,
          thumbnail: reg.thumbnail,
          views: reg.views,
          exclusions: reg.exclusions,
          defaultWeightGsm: reg.defaultWeightGsm,
          unavailableWeightsByColor: reg.unavailableWeightsByColor ?? {},
          sleevePrints: reg.sleevePrints,
          colors: Array.from(g.colors.values()).sort((a, b) => {
            const ai = COLOR_ORDER.indexOf(a.name);
            const bi = COLOR_ORDER.indexOf(b.name);
            return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
          }),
          sizes: Array.from(g.sizes.values()),
          gsms:
            fabricWeights.length > 0
              ? fabricWeights.filter((w) => w.enabled).map((w) => w.gsm)
              : Array.from(g.gsms),
          fabricWeights,
        };
      })
      .sort((a, b) => {
        const ai = GARMENT_ORDER.indexOf(a.slug as (typeof GARMENT_ORDER)[number]);
        const bi = GARMENT_ORDER.indexOf(b.slug as (typeof GARMENT_ORDER)[number]);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      });

    if (garments.length === 0 && process.env.NODE_ENV !== "production") {
      return NextResponse.json(getDefaultCustomizerOptions(weightOverrides, colorSurcharge));
    }

    const printPricingRecords = await prisma.printPricing.findMany({
      orderBy: { price: "asc" },
    });

    const dbPricing: PrintPricingEntry[] = printPricingRecords.map((pp) => ({
      placementKey: pp.placementKey,
      placementName: pp.placementName,
      price: pp.price,
      isIncluded: pp.isIncluded,
      isActive: pp.isActive,
      printTechnique: pp.printTechnique || null,
    }));
    const printPricing: PrintPricingEntry[] = [...dbPricing];
    for (const def of DEFAULT_PRINT_PRICING) {
      if (!printPricing.some((p) => p.placementKey === def.placementKey)) {
        printPricing.push(def);
      }
    }

    const bulkTierRecords = await prisma.bulkDiscountTier.findMany({
      where: { isActive: true },
      orderBy: { minQuantity: "asc" },
    });

    const bulkTiers = bulkTierRecords.map((bt) => ({
      minQuantity: bt.minQuantity,
      discountPercent: bt.discountPercent,
    }));

    return NextResponse.json({
      success: true,
      garments,
      printPricing: printPricing.length > 0 ? printPricing : DEFAULT_PRINT_PRICING,
      bulkTiers,
      printMethods: [],
      customColorConfig: {
        ...CUSTOM_COLOR_CONFIG,
        surcharge: colorSurcharge,
      },
    });
  } catch (error) {
    console.error("Customizer options error (serving fallback catalog):", error);
    return NextResponse.json(getDefaultCustomizerOptions(weightOverrides, colorSurcharge));
  }
}
