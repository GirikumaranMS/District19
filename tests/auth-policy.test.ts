import { describe, it, expect } from "vitest";
import {
  AUTH_POLICY,
  GUEST_CHECKOUT,
  FREE_SHIPPING_THRESHOLD,
  isAuthRequiredForAction,
} from "../config/auth-policy";
import { buildCartMergeKey } from "../lib/db/cart-wishlist-serialize";
import { computeCustomUnitPrice, DEFAULT_PRINT_PRICING } from "../lib/customizer/pricing";

describe("Customer Access Policy Config & Helpers", () => {
  it("exports expected default policy constants", () => {
    expect(AUTH_POLICY).toBe("hybrid");
    expect(GUEST_CHECKOUT).toBe(false);
    expect(FREE_SHIPPING_THRESHOLD).toBe(500);
  });

  it("enforces hybrid mode rules correctly", () => {
    const hybrid = { AUTH_POLICY: "hybrid" as const, GUEST_CHECKOUT: false };
    expect(isAuthRequiredForAction("add_to_cart", hybrid)).toBe(false);
    expect(isAuthRequiredForAction("open_cart", hybrid)).toBe(false);
    expect(isAuthRequiredForAction("wishlist", hybrid)).toBe(true);
    expect(isAuthRequiredForAction("checkout", hybrid)).toBe(true);

    const hybridWithGuestCheckout = { AUTH_POLICY: "hybrid" as const, GUEST_CHECKOUT: true };
    expect(isAuthRequiredForAction("checkout", hybridWithGuestCheckout)).toBe(false);
  });

  it("enforces strict mode rules correctly", () => {
    const strict = { AUTH_POLICY: "strict" as const, GUEST_CHECKOUT: true };
    expect(isAuthRequiredForAction("add_to_cart", strict)).toBe(true);
    expect(isAuthRequiredForAction("open_cart", strict)).toBe(true);
    expect(isAuthRequiredForAction("wishlist", strict)).toBe(true);
    expect(isAuthRequiredForAction("checkout", strict)).toBe(true);
  });

  it("dedupes regular and custom cart merge keys by variant/design/size/color", () => {
    const k1 = buildCartMergeKey({ productId: "p1", variantId: "v1", size: "l", color: "Black" });
    const k2 = buildCartMergeKey({ productId: "p1", variantId: "v1", size: "L", color: "black" });
    expect(k1).toBe(k2);

    const c1 = buildCartMergeKey({
      isCustom: true,
      customDesignId: "design-abc",
      size: "L",
      color: "Green",
    });
    const c2 = buildCartMergeKey({
      isCustom: true,
      customDesignId: "design-abc",
      size: "XL",
      color: "Green",
    });
    expect(c1).not.toBe(c2);
  });

  it("calculates custom studio +₹150 back print surcharge deterministically", () => {
    const frontOnly = computeCustomUnitPrice(350, ["front_custom"], DEFAULT_PRINT_PRICING);
    expect(frontOnly.unitPrice).toBe(350);

    const frontAndBack = computeCustomUnitPrice(
      350,
      ["front_custom", "back"],
      DEFAULT_PRINT_PRICING
    );
    expect(frontAndBack.unitPrice).toBe(500);
  });
});
