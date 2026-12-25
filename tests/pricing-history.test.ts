import { describe, it, expect } from "vitest";
import {
  computePriorPrice,
  getDisplayPricing,
  getProductBadge,
  formatProductCardTitle,
} from "@/lib/pricing-history";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-18T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * DAY_MS);

describe("computePriorPrice & 30-day e-commerce discount rule", () => {
  it("returns null for a brand-new product with empty price history", () => {
    expect(computePriorPrice(999, [], NOW)).toBeNull();
    expect(computePriorPrice(999, undefined, NOW)).toBeNull();
  });

  it("returns null when history only has the current price (e.g. initial backfill)", () => {
    const prior = computePriorPrice(
      599,
      [{ price: 599, effectiveFrom: daysAgo(10) }],
      NOW
    );
    expect(prior).toBeNull();
  });

  it("computes the lowest price charged in the 30 days immediately before the price cut", () => {
    // 25 days ago: 1599 -> 18 days ago: 1299 -> 10 days ago: 1499 -> 2 days ago: cut to 999
    // Lowest price inside [cut - 30d, cut) is 1299, NOT 1499 or 1599.
    const prior = computePriorPrice(
      999,
      [
        { price: 1599, effectiveFrom: daysAgo(25) },
        { price: 1299, effectiveFrom: daysAgo(18) },
        { price: 1499, effectiveFrom: daysAgo(10) },
        { price: 999, effectiveFrom: daysAgo(2) },
      ],
      NOW
    );
    expect(prior).toBe(1299);
  });

  it("includes a carryover price set >30d ago that stayed in effect into the 30-day window (prevents fake hike before cut)", () => {
    // Was 999 from 60d ago until bumped to 1499 yesterday, then "cut" to 1199 today.
    // Because 999 was still actively charged at windowStart (30d before cut), 999 is the 30-day lowest!
    const prior = computePriorPrice(
      1199,
      [
        { price: 999, effectiveFrom: daysAgo(60) },
        { price: 1499, effectiveFrom: daysAgo(1) },
        { price: 1199, effectiveFrom: NOW },
      ],
      NOW
    );
    expect(prior).toBeNull();
  });

  it("returns null when price goes up instead of down", () => {
    const prior = computePriorPrice(
      1399,
      [
        { price: 999, effectiveFrom: daysAgo(12) },
        { price: 1399, effectiveFrom: daysAgo(1) },
      ],
      NOW
    );
    expect(prior).toBeNull();
  });

  it("ignores manually inflated compareAtPrice when there is no qualifying price history", () => {
    const res = getDisplayPricing({
      price: 599,
      compareAtPrice: 1299,
      priceHistory: [{ price: 599, effectiveFrom: daysAgo(5) }],
      now: NOW,
    });
    expect(res.hasDiscount).toBe(false);
    expect(res.priorPrice).toBeNull();
    expect(res.discountPercent).toBe(0);
  });

  it("uses computed priorPrice instead of inflated manual compareAtPrice during a genuine reduction", () => {
    const res = getDisplayPricing({
      price: 999,
      compareAtPrice: 1999, // inflated MRP
      priceHistory: [
        { price: 1299, effectiveFrom: daysAgo(14) },
        { price: 999, effectiveFrom: daysAgo(1) },
      ],
      now: NOW,
    });
    expect(res.hasDiscount).toBe(true);
    expect(res.priorPrice).toBe(1299);
    expect(res.discountPercent).toBe(23);
  });
});

describe("getProductBadge & formatProductCardTitle", () => {
  it("enforces priority: Sold out > Low stock > Discount > Limited > New (<=14d) > Bestseller", () => {
    expect(
      getProductBadge({
        totalStock: 0,
        hasDiscount: true,
        discountPercent: 30,
        isLimitedDrop: true,
        isNew: true,
        isBestSeller: true,
        now: NOW,
      })?.label
    ).toBe("Sold out");

    expect(
      getProductBadge({
        totalStock: 3,
        lowStockThreshold: 5,
        hasDiscount: true,
        discountPercent: 30,
        now: NOW,
      })?.label
    ).toBe("Only 3 left");

    expect(
      getProductBadge({
        totalStock: 20,
        hasDiscount: true,
        discountPercent: 25,
        isLimitedDrop: true,
        now: NOW,
      })
    ).toEqual({ label: "-25%", tone: "discount", kind: "discount" });

    expect(
      getProductBadge({
        totalStock: 20,
        hasDiscount: false,
        discountPercent: 0,
        isLimitedDrop: false,
        createdAt: daysAgo(5),
        isBestSeller: true,
        now: NOW,
      })?.label
    ).toBe("New");

    // Published > 14 days ago does NOT receive "New" badge even if isNew flag wasn't cleared
    expect(
      getProductBadge({
        totalStock: 20,
        hasDiscount: false,
        discountPercent: 0,
        isNew: true,
        createdAt: daysAgo(20),
        isBestSeller: true,
        now: NOW,
      })?.label
    ).toBe("Bestseller");
  });

  it("removes decorative emoji noise and normalizes uppercase product names to title case", () => {
    expect(formatProductCardTitle("[DEMO] Surya X Scene ⚡")).toBe("[DEMO] Surya X Scene");
    expect(formatProductCardTitle("HEAVYWEIGHT OVERSIZED TEE 🔥")).toBe(
      "Heavyweight Oversized Tee"
    );
  });
});
