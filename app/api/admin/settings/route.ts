import { NextResponse } from "next/server";

// In-memory / server-persisted default store settings
let globalStoreSettings = {
  // General Store Info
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
  paymentGateway: "razorpay", // razorpay | cashfree | mock

  // WhatsApp Configuration (REQ & Admin Control)
  whatsappNumber: "+91 99444 15849",
  whatsappBusinessId: "WABA_98240184712",
  whatsappApiKey: "EAAQZBP29k...",
  whatsappWebhookUrl: "https://district19.in/api/webhooks/whatsapp",
  whatsappVerifyToken: "d19_secret_token_2026",
  enableWhatsAppWidget: true,
  enableWhatsAppOrderAlerts: true,
  enableWhatsAppAbandonedCart: true,
  whatsappGreeting: "Hi District19 Team, I have an inquiry about custom orders, heavyweight drop sizing & VIP club.",
  whatsappOrderTemplate: "Hi {{customer_name}}, your District19 order #{{order_number}} is confirmed and being hand-packed!",

  // Email / SMTP Configuration
  mailProvider: "smtp", // smtp | resend | sendgrid | ses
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

  // SMS Gateway Configuration (India DLT Compliant)
  smsProvider: "fast2sms", // fast2sms | msg91 | twilio | gupshup
  smsApiKey: "f2s_live_auth_token_98471",
  smsSenderId: "DIST19",
  smsDltEntityId: "1701159827461928",
  smsOtpTemplateId: "1707161829471829",
  smsOrderTemplateId: "1707161829471900",
  enableSmsOtp: true,
  enableSmsOrderUpdates: true,

  // Website Notifications & Urgency Triggers
  enableAnnouncementMarquee: true,
  marqueeText: "⚡ DROP 04: HEAVYWEIGHT 240 GSM LIVE · USE CODE 'D19CLUB' FOR FLAT ₹150 OFF · FREE SHIPPING ACROSS INDIA ON ORDERS OVER ₹999",
  marqueeSpeed: 130,
  enableExitIntentPopup: true,
  exitIntentDiscountCode: "WELCOME10",
  enableLiveSalesToast: true,
  enableLowStockBanners: true,
  enableWebPushNotifications: false,

  // Social Media & Tracking Pixels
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

export async function GET() {
  return NextResponse.json({
    success: true,
    settings: globalStoreSettings,
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    globalStoreSettings = {
      ...globalStoreSettings,
      ...body,
    };

    return NextResponse.json({
      success: true,
      message: "Store settings saved successfully across all integration channels!",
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

