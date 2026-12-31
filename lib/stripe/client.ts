import Stripe from "stripe";

let stripeSingleton: Stripe | null = null;

export function isStripeConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY;
  return Boolean(key && key.startsWith("sk_"));
}

export function getStripeClient(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured in environment variables.");
  }
  if (!stripeSingleton) {
    stripeSingleton = new Stripe(secretKey, {
      typescript: true,
    });
  }
  return stripeSingleton;
}

/**
 * Stripe expects zero/smallest-unit integer amounts (INR paise: ₹1 = 100 paise).
 */
export function toStripePaise(amountInr: number): number {
  return Math.max(0, Math.round((amountInr + Number.EPSILON) * 100));
}

export function fromStripePaise(amountPaise: number): number {
  return Math.round(amountPaise) / 100;
}
