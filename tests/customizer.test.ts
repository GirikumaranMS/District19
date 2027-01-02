import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  PRINT_REGIONS,
  clampPrint,
  fitArtworkToBox,
  garmentKindFromSlug,
  getPlacementPreset,
  formatPlacementDisplayLabel,
  resolveDeepLinkPlacements,
  effectiveDpi,
  dpiQuality,
  rotatedExtent,
  type GarmentKind,
} from "@/lib/customizer/config";
import { placementReducer } from "@/lib/customizer/placements-reducer";
import {
  MOCKUPS_CONFIG,
  getGarmentCutoutThumbnail,
  getMockupViewConfig,
  mockupPixelsPerCm,
  printAreaToContainerPct,
  resolveRealPhotoUrl,
} from "@/lib/customizer/mockups";
import {
  computeCustomUnitPrice,
  getPlacementPrice,
  normalizePlacementKeys,
  DEFAULT_PRINT_PRICING,
  getGarmentBasePrice,
  type PrintPricingEntry,
} from "@/lib/customizer/pricing";
import {
  GARMENT_LIST,
  GARMENTS_REGISTRY,
  getGarmentConfig,
  getWeightDashCount,
  getWeightTierLabel,
  isWeightAvailableForColor,
  validateGarmentsConfig,
} from "@/config/garments";
import {
  formatCustomColorName,
  isValidHexColor,
  nearestColorName,
} from "@/lib/customizer/colors";
import { customDesignSchema, hasDuplicatePlacements, describePrintsForProduction } from "@/lib/customizer/design-schema";
import { verifyAndPriceLineItem } from "@/lib/db/pricing-server";
import prisma from "@/lib/db/prisma";

const KINDS: GarmentKind[] = ["tee", "sweatshirt", "hoodie"];

describe("photorealistic mockups config & cm-to-pixel calibration", () => {
  for (const kind of KINDS) {
    it(`defines processed WebP assets and valid normalized bounds for ${kind}`, () => {
      for (const view of ["front", "back", "side"] as const) {
        const cfg = getMockupViewConfig(kind, view);
        expect(cfg.cutout).toMatch(/\.webp$/);
        expect(cfg.mask).toMatch(/\.webp$/);
        expect(cfg.shade).toMatch(/\.webp$/);
        expect(cfg.garmentBounds.x).toBeGreaterThanOrEqual(0);
        expect(cfg.garmentBounds.y).toBeGreaterThanOrEqual(0);
        expect(cfg.garmentBounds.x + cfg.garmentBounds.w).toBeLessThanOrEqual(1);
        expect(cfg.garmentBounds.y + cfg.garmentBounds.h).toBeLessThanOrEqual(1);
      }
    });

    it(`keeps ${kind} front/back printArea aligned to garmentBounds and true-to-scale cm aspect`, () => {
      for (const side of ["front", "back"] as const) {
        const cfg = getMockupViewConfig(kind, side);
        expect(cfg.printArea).not.toBeNull();
        expect(cfg.printSizeCm).not.toBeNull();
        const pa = cfg.printArea!;
        const sc = cfg.printSizeCm!;
        expect(pa.x).toBeGreaterThan(cfg.garmentBounds.x);
        expect(pa.x + pa.w).toBeLessThan(cfg.garmentBounds.x + cfg.garmentBounds.w);
        expect(pa.y).toBeGreaterThan(cfg.garmentBounds.y);
        expect(pa.y + pa.h).toBeLessThan(cfg.garmentBounds.y + cfg.garmentBounds.h);
        // Normalized 1:1 printArea aspect ratio matches physical cm aspect ratio
        expect(pa.w / pa.h).toBeCloseTo(sc.widthCm / sc.heightCm, 2);
        expect(mockupPixelsPerCm(kind, side)).toBeGreaterThan(10);
      }
    });
  }

  it("maps 1:1 normalized printArea into 4:5 container percentages cleanly", () => {
    const rect = printAreaToContainerPct("tee", "front", 4 / 5);
    expect(rect.left).toBeGreaterThan(0);
    expect(rect.left + rect.width).toBeLessThan(100);
    expect(rect.left + rect.width / 2).toBeCloseTo(50, 2);
    expect(rect.top).toBeGreaterThan(0);
    expect(rect.top + rect.height).toBeLessThan(100);
  });

  it("resolves real photo cutout directly for white and returns null for tinted colors", () => {
    expect(resolveRealPhotoUrl("tee", "front", "#F8F9FA", "White")).toBe(
      "/mockups/processed/tee-front-cutout.webp"
    );
    expect(resolveRealPhotoUrl("tee", "front", "#111111", "Black")).toBeNull();
    expect(getGarmentCutoutThumbnail("oversized-hoodie")).toBe(
      "/mockups/processed/hoodie-front-cutout.webp"
    );
  });

  it("places sleeve zone 06 on the side view and keeps all 6 placement zones valid", () => {
    expect(MOCKUPS_CONFIG.placementZones).toHaveLength(6);
    const sleeve = MOCKUPS_CONFIG.placementZones.find((z) => z.id === "sleeve-hit");
    expect(sleeve?.number).toBe("06");
    expect(sleeve?.view).toBe("side");
  });
});

describe("print placement maths", () => {
  it("maps slugs to garment kinds", () => {
    expect(garmentKindFromSlug("oversized-tee")).toBe("tee");
    expect(garmentKindFromSlug("oversized-hoodie")).toBe("hoodie");
    expect(garmentKindFromSlug("oversized-sweatshirt")).toBe("sweatshirt");
    expect(garmentKindFromSlug(undefined)).toBe("tee");
  });

  it("keeps prints inside the region and within placement limits", () => {
    const preset = getPlacementPreset("front_custom", "tee");
    const region = PRINT_REGIONS.tee.front;
    const g = clampPrint({ xCm: -10, yCm: 100, widthCm: 80, heightCm: 40, rotation: 0 }, preset, region);
    expect(g.widthCm).toBeLessThanOrEqual(region.widthCm + 1e-9);
    expect(g.heightCm / g.widthCm).toBeCloseTo(0.5, 5); // aspect preserved
    expect(g.xCm - g.widthCm / 2).toBeGreaterThanOrEqual(-1e-9);
    expect(g.yCm + g.heightCm / 2).toBeLessThanOrEqual(region.heightCm + 1e-9);
  });

  it("accounts for rotation when clamping", () => {
    const preset = getPlacementPreset("back", "tee");
    const region = PRINT_REGIONS.tee.back;
    const g = clampPrint({ xCm: 16, yCm: 20, widthCm: 32, heightCm: 10, rotation: 90 }, preset, region);
    const ext = rotatedExtent(g.widthCm, g.heightCm, g.rotation);
    expect(ext.w).toBeLessThanOrEqual(region.widthCm + 1e-9);
    expect(ext.h).toBeLessThanOrEqual(region.heightCm + 1e-9);
    expect(g.rotation).toBe(90);
    const wrapped = clampPrint({ ...g, rotation: 270 }, preset, region);
    expect(wrapped.rotation).toBe(-90);
  });

  it("enforces the 9 × 9 cm brand-logo and 25 × 10 cm chest limits", () => {
    const logo = getPlacementPreset("brand_logo", "tee");
    const g = clampPrint({ xCm: 20, yCm: 6, widthCm: 20, heightCm: 20, rotation: 0 }, logo, PRINT_REGIONS.tee.front);
    expect(g.widthCm).toBeCloseTo(9, 5);
    const chest = getPlacementPreset("chest", "tee");
    const c = clampPrint({ xCm: 16, yCm: 6, widthCm: 30, heightCm: 30, rotation: 0 }, chest, PRINT_REGIONS.tee.front);
    expect(c.heightCm).toBeCloseTo(10, 5);
  });

  it("fits artwork into an existing box keeping its centre", () => {
    const g = fitArtworkToBox({ xCm: 10, yCm: 12, widthCm: 20, heightCm: 20, rotation: 0 }, 1000, 500);
    expect(g).toMatchObject({ xCm: 10, yCm: 12, widthCm: 20, heightCm: 10 });
  });

  it("rates print resolution", () => {
    expect(effectiveDpi(2480, 21)).toBe(300); // A4 width at 300 dpi
    expect(dpiQuality(300)).toBe("great");
    expect(dpiQuality(150)).toBe("ok");
    expect(dpiQuality(72)).toBe("low");
  });
});

describe("custom pricing", () => {
  it("includes all standard placements (front, chest, back, sleeves) with no surcharge", () => {
    const price = computeCustomUnitPrice(799, ["front_custom", "chest", "back"], DEFAULT_PRINT_PRICING);
    expect(price.unitPrice).toBe(799);
    expect(price.addOns).toEqual([]);
  });

  it("prefers configured DB pricing and falls back per key", () => {
    const db = [{ placementKey: "back", placementName: "Back", price: 199, isIncluded: false }];
    expect(getPlacementPrice("back", db)).toBe(199);
    expect(getPlacementPrice("chest", db)).toBe(0);
  });

  it("normalises placement keys from arrays and legacy strings", () => {
    expect(normalizePlacementKeys(["back", "back", "nope", "chest"])).toEqual(["back", "chest"]);
    expect(normalizePlacementKeys("front_custom, back")).toEqual(["front_custom", "back"]);
    expect(normalizePlacementKeys(42)).toEqual([]);
  });

  it("knows garment base prices", () => {
    expect(getGarmentBasePrice("oversized-tee")).toBe(799);
    expect(getGarmentBasePrice("regular-tee")).toBe(599);
    expect(getGarmentBasePrice("oversized-hoodie")).toBe(600);
    expect(getGarmentBasePrice("unknown", 599)).toBe(599);
  });
});

describe("custom design order payload", () => {
  const imagePrint = {
    placementKey: "front_custom",
    side: "front",
    type: "image",
    artworkUrl: "/api/artwork/3f1c2b9e-1111-4a4a-9c9c-abcdefabcdef.png",
    xCm: 16,
    yCm: 17,
    widthCm: 21,
    heightCm: 29.7,
    rotation: 0,
  };

  it("accepts a structured design", () => {
    const parsed = customDesignSchema.safeParse({
      garmentSlug: "oversized-tee",
      gsm: 240,
      colorHex: "#111111",
      prints: [imagePrint, { ...imagePrint, placementKey: "back", side: "back", type: "text", artworkUrl: undefined, text: "DISTRICT", font: "grotesk", color: "#FFFFFF" }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(hasDuplicatePlacements(parsed.data.prints!)).toBe(false);
      const note = describePrintsForProduction(parsed.data.prints!);
      expect(note).toContain("Front custom size");
      expect(note).toContain('text "DISTRICT"');
    }
  });

  it("rejects data: URLs, foreign hosts and image prints without artwork", () => {
    for (const artworkUrl of ["data:image/png;base64,AAAA", "https://evil.example.com/a.png", "/api/artwork/../../etc.png"]) {
      expect(customDesignSchema.safeParse({ prints: [{ ...imagePrint, artworkUrl }] }).success).toBe(false);
    }
    expect(customDesignSchema.safeParse({ prints: [{ ...imagePrint, artworkUrl: undefined }] }).success).toBe(false);
  });

  it("detects duplicate placements", () => {
    const parsed = customDesignSchema.parse({ prints: [imagePrint, imagePrint] });
    expect(hasDuplicatePlacements(parsed.prints!)).toBe(true);
  });
});

describe("garment asset integrity & server custom pricing security", () => {
  it("resolves primary garment silhouettes to distinct assets and ensures regular-tee reuses tee placeholders", () => {
    const primarySilhouettes = GARMENT_LIST.filter((g) => g.slug !== "regular-tee");
    const thumbs = primarySilhouettes.map((g) => g.thumbnail);
    expect(new Set(thumbs).size).toBe(primarySilhouettes.length);

    const fronts = primarySilhouettes.map((g) => g.views.front.cutout);
    const backs = primarySilhouettes.map((g) => g.views.back.cutout);
    const sides = primarySilhouettes.map((g) => g.views.side.cutout);
    expect(new Set(fronts).size).toBe(primarySilhouettes.length);
    expect(new Set(backs).size).toBe(primarySilhouettes.length);
    expect(new Set(sides).size).toBe(primarySilhouettes.length);

    const regularTee = getGarmentConfig("regular-tee");
    expect(regularTee.basePrice).toBe(599);
    expect(regularTee.views.front.cutout).toBe(getGarmentConfig("oversized-tee").views.front.cutout);

    const sweat = getGarmentConfig("oversized-sweatshirt");
    expect(JSON.stringify(sweat)).not.toMatch(/hoodie/i);
  });

  it("verifies every asset path referenced in config/garments.ts exists in /public and is non-empty", () => {
    const publicDir = path.join(process.cwd(), "public");
    for (const g of GARMENT_LIST) {
      const paths = [g.thumbnail];
      for (const viewKey of ["front", "back", "side"] as const) {
        const v = g.views[viewKey];
        paths.push(v.raw, v.cutout, v.mask, v.shade, ...Object.values(v.realPhotos));
      }
      for (const rel of paths) {
        const abs = path.join(publicDir, rel.replace(/^\//, ""));
        expect(fs.existsSync(abs), `Missing asset in /public: ${rel}`).toBe(true);
        expect(fs.statSync(abs).size, `Empty asset file: ${rel}`).toBeGreaterThan(0);
      }
    }
    const hoodieFrontPreset = getPlacementPreset("front_custom", "hoodie");
    expect(hoodieFrontPreset.defaultWidthCm).toBeGreaterThanOrEqual(18);
  });

  it("derives weight tiers & nearest custom colour names accurately", () => {
    expect(getWeightTierLabel(180)).toBe("Light");
    expect(getWeightTierLabel(210)).toBe("Regular");
    expect(getWeightTierLabel(240)).toBe("Heavy");
    expect(getWeightTierLabel(320)).toBe("Extra heavy");

    expect(isValidHexColor("#3A5F4B")).toBe(true);
    expect(isValidHexColor("#FFF")).toBe(false);
    expect(nearestColorName("#3A5F4B")).toBe("Forest Green");
    expect(formatCustomColorName("#3A5F4B")).toBe("Custom - #3A5F4B (Forest Green)");
  });

  it("recalculates price server-side, snapshots breakdown, and rejects invalid hex or tampered totals", async () => {
    // Reject invalid hex code
    const badHex = await verifyAndPriceLineItem(
      {
        isCustom: true,
        size: "L",
        color: "Custom",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 240,
          colorHex: "not-a-hex",
          isCustomColor: true,
          prints: [
            {
              placementKey: "front_custom",
              side: "front",
              type: "text",
              text: "D19",
              font: "grotesk",
              color: "#FFFFFF",
              xCm: 16,
              yCm: 12,
              widthCm: 18,
              heightCm: 8,
              rotation: 0,
            },
          ],
        },
      },
      DEFAULT_PRINT_PRICING
    );
    expect(badHex.error).toMatch(/hex/i);

    // Tampered client price (1 INR) is ignored; server computes 799 + 0 (back included) = 799 per unit
    const verified = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "L",
        color: "Custom",
        price: 1,
        total: 2,
        quantity: 2,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 240,
          colorHex: "#3A5F4B",
          isCustomColor: true,
          prints: [
            {
              placementKey: "front_custom",
              side: "front",
              type: "text",
              text: "D19",
              font: "grotesk",
              color: "#FFFFFF",
              xCm: 16,
              yCm: 12,
              widthCm: 18,
              heightCm: 8,
              rotation: 0,
            },
            {
              placementKey: "back",
              side: "back",
              type: "text",
              text: "BACK",
              font: "grotesk",
              color: "#FFFFFF",
              xCm: 16,
              yCm: 15,
              widthCm: 20,
              heightCm: 10,
              rotation: 0,
            },
          ],
        },
      },
      DEFAULT_PRINT_PRICING
    );
    expect(verified.error).toBeUndefined();
    expect(verified.item?.price).toBe(799);
    expect(verified.item?.total).toBe(1598);
    expect(verified.item?.color).toBe("Custom - #3A5F4B (Forest Green)");
    const snap = JSON.parse(verified.item!.priceSnapshotJson!);
    expect(snap.gsm).toBe(240);
    expect(snap.weightLabel).toBe("Heavy");
    expect(snap.colorHex).toBe("#3A5F4B");
    expect(snap.unitPrice).toBe(799);

    // Regular T-shirt verifies server-side at 599 all-included
    const regularTee = await verifyAndPriceLineItem(
      {
        productId: "custom-regular-tee",
        isCustom: true,
        size: "M",
        color: "Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "regular-tee",
          gsm: 240,
          colorHex: "#111111",
          colorName: "Black",
          prints: [
            {
              placementKey: "front_custom",
              side: "front",
              type: "text",
              text: "D19",
              font: "grotesk",
              color: "#FFFFFF",
              xCm: 16,
              yCm: 12,
              widthCm: 18,
              heightCm: 8,
              rotation: 0,
            },
            {
              placementKey: "back",
              side: "back",
              type: "text",
              text: "BACK",
              font: "grotesk",
              color: "#FFFFFF",
              xCm: 16,
              yCm: 15,
              widthCm: 20,
              heightCm: 10,
              rotation: 0,
            },
          ],
        },
      },
      DEFAULT_PRINT_PRICING
    );
    expect(regularTee.error).toBeUndefined();
    expect(regularTee.item?.price).toBe(599);
    expect(regularTee.item?.garmentSlug).toBe("regular-tee");

    // Non-zero DB weight surcharge, custom colour surcharge, and paid chest/logo/back placements
    const spy = vi.spyOn(prisma.storeSetting, "findMany").mockResolvedValueOnce([
      {
        id: "w1",
        key: "customizer_weights_pricing",
        value: JSON.stringify({
          "oversized-hoodie": [
            { gsm: 240, label: "Heavy", description: "Base", priceDiff: 0, available: true },
            { gsm: 320, label: "Extra heavy", description: "Fleece", priceDiff: 180, available: true },
          ],
        }),
        description: null,
        updatedAt: new Date(),
      },
      {
        id: "c1",
        key: "customizer_color_surcharge",
        value: "75",
        description: null,
        updatedAt: new Date(),
      },
    ]);

    const paidPricing = [
      { placementKey: "front_custom", placementName: "Front Custom", price: 0, isIncluded: true },
      { placementKey: "chest", placementName: "Chest", price: 90, isIncluded: false },
      { placementKey: "brand_logo", placementName: "Logo", price: 60, isIncluded: false },
      { placementKey: "back", placementName: "Back", price: 150, isIncluded: false },
    ];

    const hoodieOrder = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-hoodie",
        isCustom: true,
        size: "XL",
        color: "Custom",
        price: 10,
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-hoodie",
          gsm: 320,
          colorHex: "#D97706",
          isCustomColor: true,
          prints: [
            {
              placementKey: "chest",
              side: "front",
              type: "text",
              text: "CHEST",
              font: "grotesk",
              color: "#FFFFFF",
              xCm: 14,
              yCm: 8,
              widthCm: 20,
              heightCm: 8,
              rotation: 0,
            },
            {
              placementKey: "brand_logo",
              side: "front",
              type: "text",
              text: "LOGO",
              font: "grotesk",
              color: "#FFFFFF",
              xCm: 20,
              yCm: 5,
              widthCm: 8,
              heightCm: 8,
              rotation: 0,
            },
            {
              placementKey: "back",
              side: "back",
              type: "text",
              text: "BACK",
              font: "grotesk",
              color: "#FFFFFF",
              xCm: 16,
              yCm: 15,
              widthCm: 20,
              heightCm: 12,
              rotation: 0,
            },
          ],
        },
      },
      paidPricing
    );
    spy.mockRestore();

    expect(hoodieOrder.error).toBeUndefined();
    // Hoodie 600 + 320 GSM (180) + Custom Colour (75) + Chest (90) + Logo (60) + Back (150) = 1155
    expect(hoodieOrder.item?.price).toBe(1155);
    const hoodieSnap = JSON.parse(hoodieOrder.item!.priceSnapshotJson!);
    expect(hoodieSnap.weightLabel).toBe("Heavy");
    expect(hoodieSnap.weightSurcharge).toBe(180);
    expect(hoodieSnap.customColorSurcharge).toBe(75);
    expect(hoodieSnap.unitPrice).toBe(1155);
  });

  it("validates garments config at startup (positive unique GSMs, single default per garment)", () => {
    const res = validateGarmentsConfig(GARMENTS_REGISTRY);
    expect(res.valid, res.errors.join("; ")).toBe(true);

    // Reject duplicate GSM and multiple defaults
    const badDup = structuredClone(GARMENTS_REGISTRY);
    badDup["oversized-tee"].fabricWeights.push({
      gsm: 240,
      enabled: true,
      priceDelta: 0,
      description: "Duplicate",
      isDefault: true,
    });
    const dupRes = validateGarmentsConfig(badDup);
    expect(dupRes.valid).toBe(false);
    expect(dupRes.errors.some((e) => /duplicate GSM/i.test(e))).toBe(true);
    expect(dupRes.errors.some((e) => /expected exactly 1 default/i.test(e))).toBe(true);

    // Reject non-positive GSM and non-zero default delta
    const badGsm = structuredClone(GARMENTS_REGISTRY);
    badGsm["oversized-hoodie"].fabricWeights[0].gsm = 0;
    const defHoodie = badGsm["oversized-hoodie"].fabricWeights.find((w) => w.isDefault)!;
    defHoodie.priceDelta = 50;
    const gsmRes = validateGarmentsConfig(badGsm);
    expect(gsmRes.valid).toBe(false);
    expect(gsmRes.errors.some((e) => /positive integer/i.test(e))).toBe(true);
    expect(gsmRes.errors.some((e) => /priceDelta === 0/i.test(e))).toBe(true);
  });

  it("derives garment-aware weight tier labels and dash counts at all boundaries", () => {
    // Tee boundaries: <200 Light, 200-239 Regular, 240-269 Heavy, 270+ Extra heavy
    expect(getWeightTierLabel(180, "oversized-tee")).toBe("Light");
    expect(getWeightTierLabel(199, "oversized-tee")).toBe("Light");
    expect(getWeightTierLabel(200, "oversized-tee")).toBe("Regular");
    expect(getWeightTierLabel(220, "oversized-tee")).toBe("Regular");
    expect(getWeightTierLabel(239, "oversized-tee")).toBe("Regular");
    expect(getWeightTierLabel(240, "oversized-tee")).toBe("Heavy");
    expect(getWeightTierLabel(269, "oversized-tee")).toBe("Heavy");
    expect(getWeightTierLabel(270, "oversized-tee")).toBe("Extra heavy");
    expect(getWeightTierLabel(280, "oversized-tee")).toBe("Extra heavy");

    // Hoodie & Sweatshirt boundaries: <300 Regular, 300-349 Heavy, 350+ Extra heavy
    expect(getWeightTierLabel(280, "oversized-hoodie")).toBe("Regular");
    expect(getWeightTierLabel(299, "oversized-hoodie")).toBe("Regular");
    expect(getWeightTierLabel(300, "oversized-sweatshirt")).toBe("Heavy");
    expect(getWeightTierLabel(320, "oversized-hoodie")).toBe("Heavy");
    expect(getWeightTierLabel(349, "oversized-sweatshirt")).toBe("Heavy");
    expect(getWeightTierLabel(350, "oversized-hoodie")).toBe("Extra heavy");
    expect(getWeightTierLabel(360, "oversized-sweatshirt")).toBe("Extra heavy");
    expect(getWeightTierLabel(400, "oversized-hoodie")).toBe("Extra heavy");

    // Dash counts proportional within garment range
    expect(getWeightDashCount(180, "oversized-tee")).toBe(2);
    expect(getWeightDashCount(280, "oversized-tee")).toBe(5);
    expect(getWeightDashCount(280, "oversized-hoodie")).toBe(2);
    expect(getWeightDashCount(400, "oversized-hoodie")).toBe(5);
  });

  it("prices each garment weight server-side (including negative deltas), rejects disabled/restricted/tampered", async () => {
    const mockWeights = {
      "oversized-tee": [
        { gsm: 180, enabled: true, priceDelta: -40, description: "Light", isDefault: false },
        { gsm: 220, enabled: false, priceDelta: -15, description: "Disabled", isDefault: false },
        { gsm: 240, enabled: true, priceDelta: 0, description: "Default", isDefault: true },
        { gsm: 280, enabled: true, priceDelta: 75, description: "Extra", isDefault: false },
      ],
      "oversized-hoodie": [
        { gsm: 280, enabled: true, priceDelta: -50, description: "Lighter", isDefault: false },
        { gsm: 320, enabled: true, priceDelta: 0, description: "Default", isDefault: true },
        { gsm: 350, enabled: true, priceDelta: 80, description: "Thick", isDefault: false },
        { gsm: 400, enabled: true, priceDelta: 150, description: "Dense", isDefault: false },
      ],
    };

    const spy = vi.spyOn(prisma.storeSetting, "findMany").mockResolvedValue([
      {
        id: "w-multi",
        key: "customizer_weights_pricing",
        value: JSON.stringify(mockWeights),
        description: null,
        updatedAt: new Date(),
      },
    ]);

    const basePrint = [
      {
        placementKey: "front_custom" as const,
        side: "front" as const,
        type: "text" as const,
        text: "D19",
        font: "grotesk" as const,
        color: "#FFFFFF",
        xCm: 16,
        yCm: 12,
        widthCm: 18,
        heightCm: 8,
        rotation: 0,
      },
    ];

    // 1. Negative delta on 180 GSM Tee: 799 - 40 = 759
    const lightTee = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "L",
        color: "Obsidian Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 180,
          colorHex: "#111111",
          colorName: "Obsidian Black",
          prints: basePrint,
        },
      },
      DEFAULT_PRINT_PRICING
    );
    expect(lightTee.error).toBeUndefined();
    expect(lightTee.item?.price).toBe(759);
    expect(lightTee.item?.weightLabel).toBe("Light");
    expect(lightTee.item?.weightDelta).toBe(-40);

    // 2. Positive delta on 400 GSM Hoodie: 600 + 150 = 750
    const heavyHoodie = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-hoodie",
        isCustom: true,
        size: "XL",
        color: "Obsidian Black",
        quantity: 2,
        customDesign: {
          garmentSlug: "oversized-hoodie",
          gsm: 400,
          colorHex: "#111111",
          colorName: "Obsidian Black",
          prints: basePrint,
        },
      },
      DEFAULT_PRINT_PRICING
    );
    expect(heavyHoodie.error).toBeUndefined();
    expect(heavyHoodie.item?.price).toBe(750);
    expect(heavyHoodie.item?.total).toBe(1500);
    expect(heavyHoodie.item?.weightLabel).toBe("Extra heavy");
    expect(heavyHoodie.item?.weightDelta).toBe(150);

    // 3. Disabled weight (220 GSM) rejected
    const disabledRes = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "M",
        color: "Obsidian Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 220,
          colorHex: "#111111",
          colorName: "Obsidian Black",
          prints: basePrint,
        },
      },
      DEFAULT_PRINT_PRICING
    );
    expect(disabledRes.error).toMatch(/unavailable/i);

    // 4. Unknown weight (299 GSM) rejected
    const unknownRes = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "M",
        color: "Obsidian Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 299,
          colorHex: "#111111",
          colorName: "Obsidian Black",
          prints: basePrint,
        },
      },
      DEFAULT_PRINT_PRICING
    );
    expect(unknownRes.error).toMatch(/unavailable/i);

    // 5. Colour-restricted weight helper & server check
    expect(isWeightAvailableForColor("oversized-tee", 280, "Maroon", { maroon: [280] })).toBe(false);
    expect(isWeightAvailableForColor("oversized-tee", 240, "Maroon", { maroon: [280] })).toBe(true);
    GARMENTS_REGISTRY["oversized-tee"].unavailableWeightsByColor = { maroon: [280] };
    const colorRestricted = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "M",
        color: "Maroon",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 280,
          colorHex: "#551122",
          colorName: "Maroon",
          prints: basePrint,
        },
      },
      DEFAULT_PRINT_PRICING
    );
    GARMENTS_REGISTRY["oversized-tee"].unavailableWeightsByColor = {};
    expect(colorRestricted.error).toMatch(/unavailable in Maroon/i);

    // 6. Tampered clientTotal rejected
    const tampered = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "L",
        color: "Obsidian Black",
        quantity: 2,
        clientTotal: 100,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 280,
          colorHex: "#111111",
          colorName: "Obsidian Black",
          prints: basePrint,
        },
      },
      DEFAULT_PRINT_PRICING
    );
    expect(tampered.error).toMatch(/does not match server-calculated total/i);

    // 7. Snapshot persists after config change
    const savedSnapshotJson = heavyHoodie.item!.priceSnapshotJson!;
    // Mutate mock pricing after order line snapshot is captured
    spy.mockResolvedValue([
      {
        id: "w-multi-v2",
        key: "customizer_weights_pricing",
        value: JSON.stringify({
          "oversized-hoodie": [
            { gsm: 400, enabled: true, priceDelta: 999, description: "Changed", isDefault: false },
          ],
        }),
        description: null,
        updatedAt: new Date(),
      },
    ]);
    const parsedSnapshot = JSON.parse(savedSnapshotJson);
    expect(parsedSnapshot.garmentSlug).toBe("oversized-hoodie");
    expect(parsedSnapshot.gsm).toBe(400);
    expect(parsedSnapshot.weightDelta).toBe(150);
    expect(parsedSnapshot.unitPrice).toBe(750);
    expect(parsedSnapshot.total).toBe(1500);

    spy.mockRestore();
  });
});

describe("04 PRINTS placement reducer (uncheck last placement + confirm/undo)", () => {
  it("allows unchecking every placement including the last one down to empty selection and never auto-reselects", () => {
    let state = {
      activePlacements: ["back"] as const,
      selectedPrintKey: "back" as const,
      pendingRemoveKey: null,
    };

    const next = placementReducer(
      {
        activePlacements: [...state.activePlacements],
        selectedPrintKey: state.selectedPrintKey,
        pendingRemoveKey: state.pendingRemoveKey,
      },
      { type: "TOGGLE", key: "back", hasEditedOrArtwork: false }
    );
    expect(next.activePlacements).toEqual([]);
    expect(next.pendingRemoveKey).toBeNull();
  });

  it("prompts confirm with Undo when removing a placement with artwork or edited design, and clears only on confirm", () => {
    const start = {
      activePlacements: ["front_custom" as const, "back" as const],
      selectedPrintKey: "back" as const,
      pendingRemoveKey: null,
    };

    // Click toggle on Back with artwork -> sets pendingRemoveKey instead of immediate deletion
    const prompted = placementReducer(start, {
      type: "TOGGLE",
      key: "back",
      hasEditedOrArtwork: true,
    });
    expect(prompted.pendingRemoveKey).toBe("back");
    expect(prompted.activePlacements).toEqual(["front_custom", "back"]);

    // Undo restores without removing
    const undone = placementReducer(prompted, { type: "UNDO_REMOVE" });
    expect(undone.pendingRemoveKey).toBeNull();
    expect(undone.activePlacements).toEqual(["front_custom", "back"]);

    // Confirm removes Back and picks remaining active placement
    const confirmed = placementReducer(prompted, { type: "CONFIRM_REMOVE", key: "back" });
    expect(confirmed.pendingRemoveKey).toBeNull();
    expect(confirmed.activePlacements).toEqual(["front_custom"]);
    expect(confirmed.selectedPrintKey).toBe("front_custom");
  });

  it("drops sleeve placements on SWITCH_GARMENT when target garment has sleeves disabled", () => {
    const start = {
      activePlacements: ["front_custom" as const, "left_sleeve" as const, "right_sleeve" as const],
      selectedPrintKey: "left_sleeve" as const,
      pendingRemoveKey: null,
    };
    const next = placementReducer(start, {
      type: "SWITCH_GARMENT",
      kind: "tee",
      sleevesEnabled: false,
    });
    expect(next.activePlacements).toEqual(["front_custom"]);
    expect(next.selectedPrintKey).toBe("front_custom");
  });
});

describe("SIDE placements, deep links, legacy mapping & server pricing", () => {
  it("resolves deep-link placements including outer-sleeve legacy mapping and rejects unknown IDs", () => {
    expect(resolveDeepLinkPlacements("left-sleeve")).toEqual(["left_sleeve"]);
    expect(resolveDeepLinkPlacements("right-sleeve")).toEqual(["right_sleeve"]);
    expect(resolveDeepLinkPlacements("left-sleeve,right-sleeve")).toEqual([
      "left_sleeve",
      "right_sleeve",
    ]);
    expect(resolveDeepLinkPlacements("both")).toEqual(["left_sleeve", "right_sleeve"]);
    expect(resolveDeepLinkPlacements("outer-sleeve")).toEqual(["left_sleeve"]);
    expect(resolveDeepLinkPlacements("invalid-placement,back")).toEqual(["back"]);
    expect(resolveDeepLinkPlacements("unknown-zone")).toEqual([]);
  });

  it("maps legacy outer-sleeve label cleanly for orders & invoice displays", () => {
    expect(formatPlacementDisplayLabel("outer-sleeve")).toBe("Left sleeve (legacy)");
    expect(formatPlacementDisplayLabel("left_sleeve")).toBe("Left sleeve print");
    expect(formatPlacementDisplayLabel("right_sleeve")).toBe("Right sleeve print");
  });

  it("validates left-only, right-only, both sleeves, invalid/disabled IDs, and tampered totals on server pricing", async () => {
    const spy = vi.spyOn(prisma.storeSetting, "findMany").mockResolvedValue([]);

    const makeSleevePrint = (placementKey: "left_sleeve" | "right_sleeve") => ({
      placementKey,
      side: "side" as const,
      type: "text" as const,
      text: "D19",
      font: "grotesk" as const,
      color: "#FFFFFF",
      xCm: 3.5,
      yCm: 3.5,
      widthCm: 5,
      heightCm: 2.5,
      rotation: 0,
    });

    const pricingMatrix: PrintPricingEntry[] = [
      ...DEFAULT_PRINT_PRICING.filter(
        (p) => p.placementKey !== "left_sleeve" && p.placementKey !== "right_sleeve"
      ),
      {
        placementKey: "left_sleeve",
        placementName: "Left sleeve print",
        price: 149,
        isIncluded: false,
        isActive: true,
      },
      {
        placementKey: "right_sleeve",
        placementName: "Right sleeve print",
        price: 149,
        isIncluded: false,
        isActive: true,
      },
    ];

    // Left sleeve only (base 799 + 149 = 948)
    const leftOnly = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "L",
        color: "Obsidian Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 240,
          prints: [makeSleevePrint("left_sleeve")],
        },
      },
      pricingMatrix
    );
    expect(leftOnly.error).toBeUndefined();
    expect(leftOnly.item!.price).toBe(799 + 149);
    const leftBreakdown = JSON.parse(leftOnly.item!.placementBreakdownJson!);
    expect(leftBreakdown).toHaveLength(1);
    expect(leftBreakdown[0].label).toBe("Left sleeve print");
    expect(leftBreakdown[0].amount).toBe(149);

    // Right sleeve only
    const rightOnly = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "L",
        color: "Obsidian Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 240,
          prints: [makeSleevePrint("right_sleeve")],
        },
      },
      pricingMatrix
    );
    expect(rightOnly.error).toBeUndefined();
    expect(rightOnly.item!.price).toBe(799 + 149);

    // Both sleeves
    const both = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "L",
        color: "Obsidian Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 240,
          prints: [makeSleevePrint("left_sleeve"), makeSleevePrint("right_sleeve")],
        },
      },
      pricingMatrix
    );
    expect(both.error).toBeUndefined();
    expect(both.item!.price).toBe(799 + 149 + 149);

    // Disabled placement rejected
    const disabledPricing: PrintPricingEntry[] = pricingMatrix.map((p) =>
      p.placementKey === "right_sleeve" ? { ...p, isActive: false } : p
    );
    const disabledRes = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "L",
        color: "Obsidian Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 240,
          prints: [makeSleevePrint("right_sleeve")],
        },
      },
      disabledPricing
    );
    expect(disabledRes.error).toMatch(/disabled/i);

    // Unknown placement rejected by customizer validation
    const invalidRes = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "L",
        color: "Obsidian Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 240,
          prints: [
            {
              placementKey: "invalid_spot",
              side: "front",
              type: "text",
              text: "HI",
              xCm: 5,
              yCm: 5,
              widthCm: 5,
              heightCm: 5,
              rotation: 0,
            },
          ],
        },
      },
      pricingMatrix
    );
    expect(invalidRes.error).toBeDefined();

    // Tampered clientTotal rejected
    const tampered = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "L",
        color: "Obsidian Black",
        quantity: 1,
        clientTotal: 799,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 240,
          prints: [makeSleevePrint("left_sleeve")],
        },
      },
      pricingMatrix
    );
    expect(tampered.error).toMatch(/does not match server-calculated total/i);

    // Plain garment (0 print placements selected) is accepted and priced at base + weight delta
    const plainTee = await verifyAndPriceLineItem(
      {
        productId: "custom-oversized-tee",
        isCustom: true,
        size: "M",
        color: "Obsidian Black",
        quantity: 1,
        customDesign: {
          garmentSlug: "oversized-tee",
          gsm: 240,
          prints: [],
        },
      },
      pricingMatrix
    );
    expect(plainTee.error).toBeUndefined();
    expect(plainTee.item?.price).toBe(799);
    expect(plainTee.item?.productName).toBe("Plain Oversized Tee");
    expect(plainTee.item?.sku).toBe("D19-PLAIN-OVERSIZED-TEE-240-M");
    expect(plainTee.item?.customNotes).toBe("Plain garment — no customization selected");
    expect(JSON.parse(plainTee.item!.placementBreakdownJson!)).toEqual([]);

    spy.mockRestore();
  });
});
