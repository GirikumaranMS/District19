import { NextResponse } from "next/server";
import { requireManager, requireSuperAdmin } from "@/lib/auth/guards";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";
import { getCustomerAccessPolicy, updateCustomerAccessPolicy } from "@/lib/db/policy-service";
import {
  DEFAULT_STORE_SETTINGS,
  getStoreSettings,
  maskSecretSettings,
  saveStoreSettings,
  type StoreSettingsData,
} from "@/lib/db/settings-service";
import {
  CUSTOM_COLOR_CONFIG,
  GARMENT_LIST,
  getGarmentWeights,
  normalizeFabricWeightOption,
  type FabricWeightOption,
} from "@/config/garments";
import prisma from "@/lib/db/prisma";

export async function GET(req: Request) {
  const auth = await requireManager(req);
  if (auth.errorResponse) return auth.errorResponse;

  const [accessPolicy, dbStoreSettings] = await Promise.all([
    getCustomerAccessPolicy(),
    getStoreSettings(),
  ]);

  let customizerWeights: Record<string, any> = Object.fromEntries(
    GARMENT_LIST.map((g) => [g.slug, g.fabricWeights])
  );
  let customColorSurcharge = CUSTOM_COLOR_CONFIG.surcharge;

  try {
    const dbSettings = await prisma.storeSetting.findMany({
      where: { key: { in: ["customizer_weights_pricing", "customizer_color_surcharge"] } },
    });
    for (const row of dbSettings) {
      if (row.key === "customizer_weights_pricing" && row.value) {
        const parsed = JSON.parse(row.value);
        if (parsed && typeof parsed === "object") {
          for (const g of GARMENT_LIST) {
            if (Array.isArray(parsed[g.slug])) {
              customizerWeights[g.slug] = getGarmentWeights(g.slug, parsed);
            }
          }
        }
      } else if (row.key === "customizer_color_surcharge" && row.value) {
        customColorSurcharge = Number(row.value) || 0;
      }
    }
  } catch {}

  const masked = maskSecretSettings(dbStoreSettings);

  return NextResponse.json({
    success: true,
    settings: {
      ...masked,
      authPolicy: accessPolicy.AUTH_POLICY,
      guestCheckout: accessPolicy.GUEST_CHECKOUT,
      freeShippingThreshold: accessPolicy.FREE_SHIPPING_THRESHOLD,
      customizerWeights,
      customColorSurcharge,
    },
  });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  // Store settings modification is strictly SUPER_ADMIN only
  const auth = await requireSuperAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const previous = await getStoreSettings();

    const updatedPolicy = await updateCustomerAccessPolicy({
      AUTH_POLICY: body.authPolicy,
      GUEST_CHECKOUT: body.guestCheckout,
      FREE_SHIPPING_THRESHOLD:
        typeof body.freeShippingThreshold === "number"
          ? body.freeShippingThreshold
          : Number(body.freeShippingThreshold),
    });

    if (body.customizerWeights && typeof body.customizerWeights === "object") {
      const sanitizedWeights: Record<string, FabricWeightOption[]> = {};
      for (const [slug, rawList] of Object.entries(body.customizerWeights)) {
        if (!Array.isArray(rawList)) continue;
        const normalized = rawList
          .map((item) => normalizeFabricWeightOption(item))
          .filter((item): item is FabricWeightOption => Boolean(item))
          .map((w) => (w.isDefault ? { ...w, enabled: true, priceDelta: 0 } : w));
        if (normalized.length > 0) sanitizedWeights[slug] = normalized;
      }
      await prisma.storeSetting.upsert({
        where: { key: "customizer_weights_pricing" },
        update: { value: JSON.stringify(sanitizedWeights) },
        create: {
          key: "customizer_weights_pricing",
          value: JSON.stringify(sanitizedWeights),
          description: "Per-garment Custom Studio fabric weight (GSM) options & price deltas",
        },
      });
    }

    if (body.customColorSurcharge !== undefined) {
      const surchargeVal = Math.max(0, Number(body.customColorSurcharge) || 0);
      await prisma.storeSetting.upsert({
        where: { key: "customizer_color_surcharge" },
        update: { value: String(surchargeVal) },
        create: {
          key: "customizer_color_surcharge",
          value: String(surchargeVal),
          description: "Custom hex colour surcharge in INR (0 = none)",
        },
      });
    }

    const storePatch: Partial<StoreSettingsData> = {};
    for (const key of Object.keys(DEFAULT_STORE_SETTINGS) as Array<keyof StoreSettingsData>) {
      if (body[key] !== undefined) {
        (storePatch as any)[key] = body[key];
      }
    }
    storePatch.freeShippingThreshold = updatedPolicy.FREE_SHIPPING_THRESHOLD;

    const saved = await saveStoreSettings(storePatch);
    const maskedSaved = maskSecretSettings(saved);

    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "StoreSetting",
      beforeState: maskSecretSettings(previous),
      afterState: maskedSaved,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: "Store settings saved successfully.",
      settings: maskedSaved,
    });
  } catch (error) {
    console.error("Failed to save admin settings:", error);
    return NextResponse.json(
      { success: false, message: "Failed to save settings." },
      { status: 500 }
    );
  }
}
