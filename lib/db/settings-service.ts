import prisma from "@/lib/db/prisma";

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
  storeTagline: "Heavyweight 240-250 GSM Luxury Streetwear",
  supportEmail: "support@district19.in",
  supportPhone: "+91 99444 15849",
  currencySymbol: "₹",
  currencyCode: "INR",
  freeShippingThreshold: 999,
  standardShippingFee: 99,
  codAvailable: true,
  codFee: 0,
  paymentGateway: "razorpay",

  whatsappNumber: "+91 99444 15849",
  whatsappBusinessId: "WABA_98240184712",
  whatsappApiKey: "EAAQZBP29k...",
  whatsappWebhookUrl: "https://district19.in/api/webhooks/whatsapp",
  whatsappVerifyToken: "d19_secret_token_2026",
  enableWhatsAppWidget: true,
  enableWhatsAppOrderAlerts: true,
  enableWhatsAppAbandonedCart: true,
  whatsappGreeting:
    "Hi District19 Team, I have an inquiry about custom orders, heavyweight drop sizing & VIP club.",
  whatsappOrderTemplate:
    "Hi {{customer_name}}, your District19 order #{{order_number}} is confirmed and being hand-packed!",

  mailProvider: "smtp",
  smtpHost: "smtp.sendgrid.net",
  smtpPort: 587,
  smtpUser: "apikey",
  smtpPassword: "SG.d19_production_key",
  smtpSecure: true,
  mailFromName: "DISTRICT19 STREETWEAR",
  mailFromAddress: "orders@district19.in",
  mailReplyTo: "support@district19.in",
  enableOrderConfirmationEmail: true,
  enableShippingEmail: true,
  enableWelcomeEmail: true,

  smsProvider: "fast2sms",
  smsApiKey: "f2s_live_auth_token_98471",
  smsSenderId: "DIST19",
  smsDltEntityId: "1701159827461928",
  smsOtpTemplateId: "1707161829471829",
  smsOrderTemplateId: "1707161829471900",
  enableSmsOtp: true,
  enableSmsOrderUpdates: true,

  enableAnnouncementMarquee: true,
  marqueeText:
    "⚡ DROP 04: HEAVYWEIGHT 240 GSM LIVE · USE CODE 'D19CLUB' FOR FLAT ₹150 OFF · FREE SHIPPING ACROSS INDIA ON ORDERS OVER ₹999",
  marqueeSpeed: 130,
  enableExitIntentPopup: true,
  exitIntentDiscountCode: "WELCOME10",
  enableLiveSalesToast: true,
  enableLowStockBanners: true,
  enableWebPushNotifications: false,

  instagramHandle: "@district19.in",
  instagramUrl: "https://instagram.com/district19.in",
  instagramAccessToken: "IGQVJXQ1dF...",
  enableInstagramFeed: true,
  facebookUrl: "https://facebook.com/district19streetwear",
  youtubeUrl: "https://youtube.com/@district19streetwear",
  tiktokUrl: "https://tiktok.com/@district19",
  discordUrl: "https://discord.gg/district19",
  twitterUrl: "https://x.com/district19in",
  metaPixelId: "984729182348123",
  googleAnalyticsId: "G-D19STREET26",
  googleTagManagerId: "GTM-D19PROD",
  tiktokPixelId: "TT-D19COMMERCE",
};

const SETTINGS_MASTER_KEY = "district19_store_settings_master";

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
    return {
      ...DEFAULT_STORE_SETTINGS,
      ...parsed,
    };
  } catch (error) {
    console.error("Database getStoreSettings error, returning defaults:", error);
    return DEFAULT_STORE_SETTINGS;
  }
}

/**
 * Saves/Updates store settings in database with transactional upsert
 */
export async function saveStoreSettings(
  partial: Partial<StoreSettingsData>
): Promise<StoreSettingsData> {
  try {
    const current = await getStoreSettings();
    const updated = {
      ...current,
      ...partial,
    };

    await prisma.storeSetting.upsert({
      where: { key: SETTINGS_MASTER_KEY },
      create: {
        key: SETTINGS_MASTER_KEY,
        value: JSON.stringify(updated),
        description: "District19 Master Store & Integrations Configuration",
      },
      update: {
        value: JSON.stringify(updated),
      },
    });

    return updated;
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
    instagramHandle: full.instagramHandle,
    instagramUrl: full.instagramUrl,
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

