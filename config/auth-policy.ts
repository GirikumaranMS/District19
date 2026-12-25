/**
 * Central customer authentication & shipping policy configuration.
 * Single source of truth for AUTH_POLICY, GUEST_CHECKOUT, and FREE_SHIPPING_THRESHOLD.
 */

export type AuthPolicyMode = "hybrid" | "strict";

export interface AuthPolicyConfig {
  AUTH_POLICY: AuthPolicyMode;
  GUEST_CHECKOUT: boolean;
  FREE_SHIPPING_THRESHOLD: number;
}

const DEFAULT_AUTH_POLICY: AuthPolicyMode =
  process.env.NEXT_PUBLIC_AUTH_POLICY === "strict" ? "strict" : "hybrid";

const DEFAULT_GUEST_CHECKOUT: boolean =
  process.env.NEXT_PUBLIC_GUEST_CHECKOUT === "true";

export const AUTH_POLICY: AuthPolicyMode = DEFAULT_AUTH_POLICY;
export const GUEST_CHECKOUT: boolean = DEFAULT_GUEST_CHECKOUT;
export const FREE_SHIPPING_THRESHOLD = 500;

export const DEFAULT_CUSTOMER_ACCESS_POLICY: AuthPolicyConfig = {
  AUTH_POLICY,
  GUEST_CHECKOUT,
  FREE_SHIPPING_THRESHOLD,
};

export type ProtectedAction =
  | "add_to_cart"
  | "wishlist"
  | "open_cart"
  | "checkout"
  | "custom_studio_save"
  | "account";

/**
 * Returns true if the given action requires authentication under the provided policy.
 */
export function isAuthRequiredForAction(
  action: ProtectedAction,
  policy: Pick<AuthPolicyConfig, "AUTH_POLICY" | "GUEST_CHECKOUT"> = DEFAULT_CUSTOMER_ACCESS_POLICY
): boolean {
  if (action === "account" || action === "wishlist" || action === "custom_studio_save") {
    return true;
  }

  if (action === "checkout") {
    if (policy.AUTH_POLICY === "strict") return true;
    return !policy.GUEST_CHECKOUT;
  }

  if (action === "add_to_cart" || action === "open_cart") {
    return policy.AUTH_POLICY === "strict";
  }

  return true;
}
