import { NextResponse } from "next/server";
import { requireManager, requireSuperAdmin } from "@/lib/auth/guards";
import { createAuditLog } from "@/lib/audit/logger";
import { validateCsrf } from "@/lib/security/csrf";
import siteConfig from "@/config/site";

// Global store configuration settings
let globalStoreSettings = {
  storeName: siteConfig.name,
  storeTagline: siteConfig.tagline,
  supportEmail: siteConfig.contact.email,
  supportPhone: siteConfig.contact.phoneFormatted,
  currencySymbol: siteConfig.pricing.currencySymbol,
  currencyCode: siteConfig.pricing.currencyCode,
  freeShippingThreshold: siteConfig.shipping.freeShippingThreshold,
  standardShippingFee: siteConfig.shipping.flatShippingFee,
  codAvailable: true,
  codFee: 0,
  paymentGateway: process.env.PAYMENT_PROVIDER || "mock",

  whatsappNumber: siteConfig.contact.whatsappNumber,
  whatsappBusinessId: "WABA_D19_OFFICIAL",
  whatsappWebhookUrl: "https://district19.in/api/webhooks/whatsapp",
  enableWhatsAppWidget: true,
  enableWhatsAppOrderAlerts: true,
  enableWhatsAppAbandonedCart: false,
  whatsappGreeting: "Hi District19 Team, I have an inquiry regarding custom printing and streetwear sizing.",

  mailProvider: "resend",
  mailFromName: "DISTRICT19 STREETWEAR",
  mailFromAddress: "orders@district19.in",
  mailReplyTo: siteConfig.contact.email,
  enableOrderConfirmationEmail: true,
  enableShippingEmail: true,
  enableWelcomeEmail: true,

  enableAnnouncementMarquee: true,
  marqueeText: "⚡ DROP 01: HEAVYWEIGHT OVERSIZED TEES LIVE · PAN-INDIA EXPRESS SHIPPING OVER ₹999",
  marqueeSpeed: 130,

  instagramHandle: siteConfig.social.instagramHandle,
  instagramUrl: siteConfig.social.instagram,
};

export async function GET(req: Request) {
  const auth = await requireManager(req);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json({
    success: true,
    settings: globalStoreSettings,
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
    const previous = { ...globalStoreSettings };
    globalStoreSettings = {
      ...globalStoreSettings,
      ...body,
    };

    await createAuditLog({
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "StoreSetting",
      beforeState: previous,
      afterState: globalStoreSettings,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      success: true,
      message: "Store settings saved successfully.",
      settings: globalStoreSettings,
    });
  } catch (error) {
    console.error("Failed to save admin settings:", error);
    return NextResponse.json(
      { success: false, message: "Failed to save settings." },
      { status: 500 }
    );
  }
}
