import prisma from "@/lib/db/prisma";
import {
  DEFAULT_CUSTOMER_ACCESS_POLICY,
  type AuthPolicyConfig,
  type AuthPolicyMode,
} from "@/config/auth-policy";
import {
  CACHE_KEYS,
  CACHE_TTLS,
  cacheGetOrSet,
  invalidateSettingsCaches,
} from "@/lib/cache/redis";

const KEY_AUTH_POLICY = "customer_access_auth_policy";
const KEY_GUEST_CHECKOUT = "customer_access_guest_checkout";
const KEY_FREE_SHIPPING = "customer_access_free_shipping_threshold";

export async function getCustomerAccessPolicy(): Promise<AuthPolicyConfig> {
  try {
    const { value } = await cacheGetOrSet(
      CACHE_KEYS.policy(),
      CACHE_TTLS.SETTINGS,
      async () => {
        const rows = await prisma.storeSetting.findMany({
          where: {
            key: { in: [KEY_AUTH_POLICY, KEY_GUEST_CHECKOUT, KEY_FREE_SHIPPING] },
          },
        });
        const map = new Map(rows.map((r) => [r.key, r.value]));

        const rawPolicy = map.get(KEY_AUTH_POLICY);
        const AUTH_POLICY: AuthPolicyMode =
          rawPolicy === "strict" || rawPolicy === "hybrid"
            ? rawPolicy
            : DEFAULT_CUSTOMER_ACCESS_POLICY.AUTH_POLICY;

        const rawGuest = map.get(KEY_GUEST_CHECKOUT);
        const GUEST_CHECKOUT =
          rawGuest === "true"
            ? true
            : rawGuest === "false"
            ? false
            : DEFAULT_CUSTOMER_ACCESS_POLICY.GUEST_CHECKOUT;

        const rawThreshold = Number(map.get(KEY_FREE_SHIPPING));
        const FREE_SHIPPING_THRESHOLD =
          Number.isFinite(rawThreshold) && rawThreshold >= 0
            ? Math.round(rawThreshold)
            : DEFAULT_CUSTOMER_ACCESS_POLICY.FREE_SHIPPING_THRESHOLD;

        return {
          AUTH_POLICY,
          GUEST_CHECKOUT,
          FREE_SHIPPING_THRESHOLD,
        };
      }
    );
    return value;
  } catch {
    return { ...DEFAULT_CUSTOMER_ACCESS_POLICY };
  }
}

export async function updateCustomerAccessPolicy(
  partial: Partial<AuthPolicyConfig>
): Promise<AuthPolicyConfig> {
  const current = await getCustomerAccessPolicy();
  const next: AuthPolicyConfig = {
    AUTH_POLICY:
      partial.AUTH_POLICY === "strict" || partial.AUTH_POLICY === "hybrid"
        ? partial.AUTH_POLICY
        : current.AUTH_POLICY,
    GUEST_CHECKOUT:
      typeof partial.GUEST_CHECKOUT === "boolean"
        ? partial.GUEST_CHECKOUT
        : current.GUEST_CHECKOUT,
    FREE_SHIPPING_THRESHOLD:
      typeof partial.FREE_SHIPPING_THRESHOLD === "number" &&
      Number.isFinite(partial.FREE_SHIPPING_THRESHOLD) &&
      partial.FREE_SHIPPING_THRESHOLD >= 0
        ? Math.round(partial.FREE_SHIPPING_THRESHOLD)
        : current.FREE_SHIPPING_THRESHOLD,
  };

  await prisma.$transaction([
    prisma.storeSetting.upsert({
      where: { key: KEY_AUTH_POLICY },
      create: {
        key: KEY_AUTH_POLICY,
        value: next.AUTH_POLICY,
        description: "Customer storefront authentication mode (hybrid | strict)",
      },
      update: { value: next.AUTH_POLICY },
    }),
    prisma.storeSetting.upsert({
      where: { key: KEY_GUEST_CHECKOUT },
      create: {
        key: KEY_GUEST_CHECKOUT,
        value: String(next.GUEST_CHECKOUT),
        description: "Allow phone OTP guest checkout",
      },
      update: { value: String(next.GUEST_CHECKOUT) },
    }),
    prisma.storeSetting.upsert({
      where: { key: KEY_FREE_SHIPPING },
      create: {
        key: KEY_FREE_SHIPPING,
        value: String(next.FREE_SHIPPING_THRESHOLD),
        description: "Free shipping threshold in INR",
      },
      update: { value: String(next.FREE_SHIPPING_THRESHOLD) },
    }),
  ]);

  await invalidateSettingsCaches();

  return next;
}
