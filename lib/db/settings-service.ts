import prisma from "@/lib/db/prisma";
import { getPrimaryWeightBadgeText } from "@/config/garments";
import siteConfig from "@/config/site";
import { encryptSecret, decryptSecret } from "@/lib/security/encryption";

export interface StoreSettingsData {
  // General Store Info
  storeName: string;
  storeTagline: string;
  supportEmail: string;
  supportPhone: string;
  currencySymbol: string;
  currencyCode: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  codAvailable: boolean;
  codFee: number;
  paymentGateway: string;

  // WhatsApp Configuration
  whatsappNumber: string;
  whatsappBusinessId: string;
  whatsappApiKey: string;
  whatsappWebhookUrl: string;
  whatsappVerifyToken: string;
  enableWhatsAppWidget: boolean;
  enableWhatsAppOrderAlerts: boolean;
  enableWhatsAppAbandonedCart: boolean;
  whatsappGreeting: string;
  whatsappOrderTemplate: string;

  // Email / SMTP Configuration
  mailProvider: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword?: string;
  smtpSecure: boolean;
  mailFromName: string;
  mailFromAddress: string;
  mailReplyTo: string;
  enableOrderConfirmationEmail: boolean;
  enableShippingEmail: boolean;
  enableWelcomeEmail: boolean;

  // SMS Gateway Configuration (India DLT Compliant)
  smsProvider: string;
  smsApiKey?: string;
  smsSenderId: string;
  smsDltEntityId: string;
  smsOtpTemplateId: string;
  smsOrderTemplateId: string;
  enableSmsOtp: boolean;
  enableSmsOrderUpdates: boolean;

  // Website Notifications & Urgency Triggers
  enableAnnouncementMarquee: boolean;
  marqueeText: string;
  marqueeSpeed: number;
  enableExitIntentPopup: boolean;
  exitIntentDiscountCode: string;
  enableLiveSalesToast: boolean;
  enableLowStockBanners: boolean;
  enableWebPushNotifications: boolean;

  // Social Media & Tracking Pixels
  instagramHandle: string;
  instagramUrl: string;
  instagramAccessToken?: string;
  enableInstagramFeed: boolean;
  facebookUrl: string;
  youtubeUrl: string;
  tiktokUrl: string;
  discordUrl: string;
  twitterUrl: string;
  metaPixelId: string;
  googleAnalyticsId: string;
  googleTagManagerId: string;
  tiktokPixelId: string;
}

export const DEFAULT_STORE_SETTINGS: StoreSettingsData = {
  storeName: "DISTRICT19 STREETWEAR",
  storeTagline: "Custom & Ready Streetwear",
  supportEmail: "district19@gmail.com",
  supportPhone: "+91 90033 60328",
  currencySymbol: "₹",
  currencyCode: "INR",
  freeShippingThreshold: 500,
  standardShippingFee: 200,
  codAvailable: true,
  codFee: 0,
  paymentGateway: "razorpay",

  whatsappNumber: "+91 90033 60328",
  whatsappBusinessId: "",
  whatsappApiKey: "",
  whatsappWebhookUrl: "",
  whatsappVerifyToken: "",
  enableWhatsAppWidget: true,
  enableWhatsAppOrderAlerts: true,
  enableWhatsAppAbandonedCart: true,
  whatsappGreeting:
    "Hi District19 Team, I have an inquiry about custom orders, heavyweight drop sizing & VIP club.",
  whatsappOrderTemplate:
    "Hi {{customer_name}}, your District19 order #{{order_number}} is confirmed and being hand-packed!",

  mailProvider: "smtp",
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || "",
  smtpPassword: process.env.SMTP_PASS || "",
  smtpSecure: Number(process.env.SMTP_PORT || 587) === 465,
  mailFromName: "DISTRICT19 STREETWEAR",
  mailFromAddress: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@district19.in",
  mailReplyTo: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@district19.in",
  enableOrderConfirmationEmail: true,
  enableShippingEmail: true,
  enableWelcomeEmail: true,

  smsProvider: "fast2sms",
  smsApiKey: "",
  smsSenderId: "DIST19",
  smsDltEntityId: "",
  smsOtpTemplateId: "",
  smsOrderTemplateId: "",
  enableSmsOtp: true,
  enableSmsOrderUpdates: true,

  enableAnnouncementMarquee: true,
  marqueeText:
    `⚡ DISTRICT19 OVERSIZED FIT · ${getPrimaryWeightBadgeText()} · FREE SHIPPING ACROSS INDIA ON ORDERS OVER ₹500`,
  marqueeSpeed: 130,
  enableExitIntentPopup: true,
  exitIntentDiscountCode: "WELCOME10",
  enableLiveSalesToast: true,
  enableLowStockBanners: true,
  enableWebPushNotifications: false,

  instagramHandle: siteConfig.social.instagramHandle,
  instagramUrl: siteConfig.social.instagram,
  instagramAccessToken: "",
  enableInstagramFeed: true,
  facebookUrl: "",
  youtubeUrl: "https://youtube.com/@district19streetwear",
  tiktokUrl: "https://tiktok.com/@district19",
  discordUrl: "",
  twitterUrl: "https://x.com/district19in",
  metaPixelId: "",
  googleAnalyticsId: "",
  googleTagManagerId: "",
  tiktokPixelId: "",
};

const SETTINGS_MASTER_KEY = "district19_store_settings_master";
const SECRET_MASK = "••••••••";
const SECRET_FIELDS: Array<keyof StoreSettingsData> = [
  "whatsappApiKey",
  "whatsappVerifyToken",
  "smtpPassword",
  "smsApiKey",
  "instagramAccessToken",
];

function decryptSecretsInSettings(data: StoreSettingsData): StoreSettingsData {
  const out = { ...data };
  for (const key of SECRET_FIELDS) {
    const val = out[key];
    if (typeof val === "string" && val.length > 0) {
      try {
        (out as any)[key] = decryptSecret(val);
      } catch {
        (out as any)[key] = "";
      }
    }
  }
  return out;
}

export function maskSecretSettings(data: StoreSettingsData): StoreSettingsData {
  const out = { ...data };
  for (const key of SECRET_FIELDS) {
    const val = out[key];
    if (typeof val === "string" && val.length > 0) {
      (out as any)[key] = SECRET_MASK;
    }
  }
  return out;
}

/**
 * Retrieves all stored settings from database, merging with defaults
 */
export async function getStoreSettings(): Promise<StoreSettingsData> {
  try {
    const record = await prisma.storeSetting.findUnique({
      where: { key: SETTINGS_MASTER_KEY },
    });

    if (!record || !record.value) {
      return DEFAULT_STORE_SETTINGS;
    }

    const parsed = JSON.parse(record.value);
    return decryptSecretsInSettings({
      ...DEFAULT_STORE_SETTINGS,
      ...parsed,
      instagramHandle: siteConfig.social.instagramHandle,
      instagramUrl: siteConfig.social.instagram,
    });
  } catch (error) {
    console.error("Database getStoreSettings error, returning defaults:", error);
    return DEFAULT_STORE_SETTINGS;
  }
}

/**
 * Saves/Updates store settings in database with transactional upsert & secret encryption
 */
export async function saveStoreSettings(
  partial: Partial<StoreSettingsData>
): Promise<StoreSettingsData> {
  try {
    const current = await getStoreSettings();
    const merged: StoreSettingsData = {
      ...current,
      ...partial,
      instagramHandle: siteConfig.social.instagramHandle,
      instagramUrl: siteConfig.social.instagram,
    };

    for (const key of SECRET_FIELDS) {
      const incoming = partial[key];
      if (incoming === SECRET_MASK) {
        (merged as any)[key] = current[key] || "";
      }
    }

    const toStore = { ...merged };
    for (const key of SECRET_FIELDS) {
      const val = toStore[key];
      if (typeof val === "string" && val.length > 0 && val.split(":").length !== 3) {
        (toStore as any)[key] = encryptSecret(val);
      }
    }

    await prisma.storeSetting.upsert({
      where: { key: SETTINGS_MASTER_KEY },
      create: {
        key: SETTINGS_MASTER_KEY,
        value: JSON.stringify(toStore),
        description: "District19 Master Store & Integrations Configuration",
      },
      update: {
        value: JSON.stringify(toStore),
      },
    });

    return merged;
  } catch (error) {
    console.error("Database saveStoreSettings error:", error);
    throw error;
  }
}

/**
 * Retrieves only safe public frontend settings (secrets omitted)
 */
export async function getPublicStoreSettings() {
  const full = await getStoreSettings();
  return {
    storeName: full.storeName,
    storeTagline: full.storeTagline,
    supportEmail: full.supportEmail,
    supportPhone: full.supportPhone,
    currencySymbol: full.currencySymbol,
    currencyCode: full.currencyCode,
    freeShippingThreshold: full.freeShippingThreshold,
    standardShippingFee: full.standardShippingFee,
    codAvailable: full.codAvailable,
    codFee: full.codFee,

    // WhatsApp public widget
    whatsappNumber: full.whatsappNumber,
    enableWhatsAppWidget: full.enableWhatsAppWidget,
    whatsappGreeting: full.whatsappGreeting,

    // Notifications & Marquee
    enableAnnouncementMarquee: full.enableAnnouncementMarquee,
    marqueeText: full.marqueeText,
    marqueeSpeed: full.marqueeSpeed,
    enableExitIntentPopup: full.enableExitIntentPopup,
    exitIntentDiscountCode: full.exitIntentDiscountCode,
    enableLiveSalesToast: full.enableLiveSalesToast,
    enableLowStockBanners: full.enableLowStockBanners,

    // Social Media Links
    instagramHandle: siteConfig.social.instagramHandle,
    instagramUrl: siteConfig.social.instagram,
    enableInstagramFeed: full.enableInstagramFeed,
    facebookUrl: full.facebookUrl,
    youtubeUrl: full.youtubeUrl,
    tiktokUrl: full.tiktokUrl,
    discordUrl: full.discordUrl,
    twitterUrl: full.twitterUrl,

    // Ad & Analytics Pixels
    metaPixelId: full.metaPixelId,
    googleAnalyticsId: full.googleAnalyticsId,
    googleTagManagerId: full.googleTagManagerId,
    tiktokPixelId: full.tiktokPixelId,
  };
}

