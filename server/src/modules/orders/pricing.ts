import { AppError } from "../../utils/api-response.js";
import type { CouponRecord } from "./orders.types.js";

export const PRINT_SURCHARGE_BY_SURFACE: Record<string, number> = {
  front: 0,
  back: 250,
  left_sleeve: 150,
  right_sleeve: 150,
};

export const FREE_SHIPPING_THRESHOLD_INR = 1999;
export const STANDARD_SHIPPING_INR = 99;
export const APPAREL_GST_RATE = 0.05;

export function roundInr(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeCustomizationSurcharge(viewConfigs: Record<string, unknown> | undefined): number {
  if (!viewConfigs) return 0;
  let extra = 0;
  for (const [surface, rawCfg] of Object.entries(viewConfigs)) {
    const cfg = rawCfg as { enabled?: boolean } | null;
    if (cfg?.enabled) {
      extra += PRINT_SURCHARGE_BY_SURFACE[surface] ?? 0;
    }
  }
  return roundInr(extra);
}

export function evaluateCouponDiscount(
  coupon: CouponRecord,
  subtotalInr: number,
  now = new Date()
): number {
  if (!coupon.isActive) {
    throw new AppError(400, "COUPON_INACTIVE", `Coupon ${coupon.code} is inactive.`);
  }
  if (new Date(coupon.validFrom) > now) {
    throw new AppError(400, "COUPON_NOT_STARTED", `Coupon ${coupon.code} is not active yet.`);
  }
  if (coupon.validUntil && new Date(coupon.validUntil) < now) {
    throw new AppError(400, "COUPON_EXPIRED", `Coupon ${coupon.code} has expired.`);
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    throw new AppError(400, "COUPON_EXHAUSTED", `Coupon ${coupon.code} usage limit reached.`);
  }
  if (subtotalInr < coupon.minOrderInr) {
    throw new AppError(
      400,
      "COUPON_MIN_ORDER",
      `Minimum order of ₹${coupon.minOrderInr} is required for coupon ${coupon.code}.`
    );
  }

  let discount =
    coupon.discountType === "PERCENTAGE"
      ? roundInr((subtotalInr * coupon.discountValue) / 100)
      : roundInr(coupon.discountValue);

  if (coupon.discountType === "PERCENTAGE" && coupon.maxDiscountInr !== null) {
    discount = Math.min(discount, coupon.maxDiscountInr);
  }

  return roundInr(Math.min(subtotalInr, Math.max(0, discount)));
}

export function calculateOrderTotals(subtotalInr: number, discountInr: number) {
  const safeSubtotal = roundInr(Math.max(0, subtotalInr));
  const safeDiscount = roundInr(Math.min(safeSubtotal, Math.max(0, discountInr)));
  const taxableInr = roundInr(safeSubtotal - safeDiscount);
  const taxInr = roundInr(taxableInr * APPAREL_GST_RATE);
  const shippingInr =
    taxableInr === 0 || taxableInr >= FREE_SHIPPING_THRESHOLD_INR ? 0 : STANDARD_SHIPPING_INR;
  const totalInr = roundInr(taxableInr + taxInr + shippingInr);

  return {
    subtotalInr: safeSubtotal,
    discountInr: safeDiscount,
    shippingInr,
    taxInr,
    totalInr,
  };
}
