/**
 * District19 - Central Site Configuration
 * Single source of truth for brand identity, contact, social, policies, and operational defaults.
 * Can be overridden dynamically by database settings in Admin > Settings.
 */

import { FREE_SHIPPING_THRESHOLD } from "@/config/auth-policy";
import { GARMENTS_REGISTRY } from "@/config/garments";

export interface SiteConfig {
  name: string;
  legalName: string;
  tagline: string;
  description: string;
  url: string;
  adminUrl: string;
  contact: {
    email: string;
    phone: string;
    phoneFormatted: string;
    whatsappNumber: string;
    whatsappClean: string;
    whatsappLink: string;
    gstin?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country: string;
    businessHours: string;
  };
  social: {
    instagram: string;
    instagramHandle: string;
    instagramDm: string;
    facebook?: string;
    facebookHandle?: string;
    youtube?: string;
    whatsappCommunity?: string;
  };
  payments: {
    enabledMethods: Array<
      "gpay" | "paytm" | "phonepe" | "upi" | "visa" | "mastercard" | "rupay"
    >;
  };
  branding: {
    logoSvg: string;
    logoPng: string;
    favicon: string;
    ogImage: string;
  };
  shipping: {
    freeShippingThreshold: number;
    flatShippingFee: number;
    minDays: number;
    maxDays: number;
    dispatchLabel: string;
    defaultCarrier: string;
    shippingInfoDefault: string;
  };
  pricing: {
    currencySymbol: string;
    currencyCode: string;
    defaultMinCustomPrice: number;
    customOrderMinimumValue: number;
    garments: Array<{ id: string; name: string; startingPrice: number; basePrice: number }>;
    colors: string[];
    gsmOptions: number[];
    prints: Record<string, { name: string; price: number; included: boolean; dimensions: string }>;
    tickLines: string[];
  };
  policies: {
    hasReturnsPolicy: false; // Strictly false: District19 does not accept returns/exchanges for custom made-to-order goods
    noReturnsNotice: string;
    cancellationAndDefectsNotice: string;
  };
  seo: {
    defaultTitle: string;
    titleTemplate: string;
    defaultDescription: string;
    defaultKeywords: string[];
    allowAiCrawlers: boolean;
  };
}

export const siteConfig: SiteConfig = {
  name: "District19",
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME || "",
  tagline: "YOUR FIT. YOUR STORY. YOUR DISTRICT.",
  description:
    "Original graphic streetwear and custom T-shirt printing. Built to order with premium cotton and precision direct printing.",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  adminUrl: `${(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "")}/admin`,
  contact: {
    email: "district19official@gmail.com",
    phone: "+91 94453 77955",
    phoneFormatted: "+91 94453 77955",
    whatsappNumber: "+91 94453 77955",
    whatsappClean: "919445377955",
    whatsappLink:
      "https://wa.me/919445377955?text=I%27m%20interested%20in%20your%20T-shirts%20and%20have%20an%20enquiry%20regarding%20an%20order.%20Could%20you%20please%20help%20me%3F",
    gstin: process.env.NEXT_PUBLIC_GSTIN || undefined,
    // Address is omitted until physically provided; hidden from public UI & schema
    addressLine1: process.env.NEXT_PUBLIC_BUSINESS_ADDRESS || undefined,
    addressLine2: undefined,
    city: undefined,
    state: undefined,
    postalCode: undefined,
    country: "India",
    businessHours: "Mon-Sat 10:00 AM - 7:00 PM IST",
  },
  social: {
    instagram: "https://www.instagram.com/district19_official_2",
    instagramHandle: "@district19_official_2",
    instagramDm: "https://ig.me/m/district19_official_2",
    facebook: process.env.NEXT_PUBLIC_FACEBOOK_URL || undefined,
    facebookHandle: process.env.NEXT_PUBLIC_FACEBOOK_HANDLE || "District19",
    youtube: process.env.NEXT_PUBLIC_YOUTUBE_URL || undefined,
  },
  payments: {
    enabledMethods: ["gpay", "paytm", "phonepe", "upi", "visa", "mastercard", "rupay"],
  },
  branding: {
    logoSvg: "/brand/logo.svg",
    logoPng: "/images/logo.png",
    favicon: "/favicon.ico?v=3",
    ogImage: "/icon-512.png",
  },
  shipping: {
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD, // Single source of truth from config/auth-policy.ts
    flatShippingFee: 200, // Flat shipping fee applied below threshold (in ₹)
    minDays: 7, // Minimum estimated shipping days
    maxDays: 10, // Maximum estimated shipping days
    dispatchLabel: "Dispatch in 7–10 days", // Single canonical dispatch label read across storefront
    defaultCarrier: "Bluedart Express",
    shippingInfoDefault: "Dispatch in 7–10 days across India.",
  },
  pricing: {
    currencySymbol: "₹",
    currencyCode: "INR",
    defaultMinCustomPrice: 500, // Lowest custom print starting price in ₹ (read dynamically from DB)
    customOrderMinimumValue: 500, // Configurable floor for custom order minimum
    garments: [
      { id: "tee", name: "Oversized Tee", startingPrice: 799, basePrice: 799 },
      { id: "regular-tee", name: "Regular T-shirt", startingPrice: 599, basePrice: 599 },
      { id: "hoodie", name: "Oversized Hoodie", startingPrice: 600, basePrice: 600 },
      { id: "sweatshirt", name: "Oversized Sweatshirt", startingPrice: 500, basePrice: 500 },
    ],
    colors: ["Red", "Black", "Green", "White", "Brown", "Navy", "Maroon"],
    gsmOptions: GARMENTS_REGISTRY["oversized-tee"].fabricWeights.map((w) => w.gsm),
    prints: {
      front: { name: "Front Custom Print", price: 0, included: true, dimensions: "Custom" },
      chest: { name: "Chest Print", price: 0, included: true, dimensions: "25 × 10 cm" },
      brandLogo: { name: "Brand Logo", price: 0, included: true, dimensions: "9 × 9 cm" },
      back: { name: "Back Print", price: 0, included: true, dimensions: "Custom" },
    },
    tickLines: [
      "Front print included",
      "Dispatch in 7–10 days",
      `Free shipping starting at ₹${FREE_SHIPPING_THRESHOLD}`,
    ],
  },
  policies: {
    hasReturnsPolicy: false,
    noReturnsNotice:
      "All District19 items are produced to order based on your selected specifications. Consequently, once production has begun, orders cannot be cancelled and returns or size exchanges are not accepted. Please consult the Size Guide before ordering.",
    cancellationAndDefectsNotice:
      "If your order arrives damaged, defective or with a printing error, contact us on WhatsApp +91 94453 77955 or district19official@gmail.com with photos and your order ID, and we will review it.",
  },
  seo: {
    defaultTitle: "DISTRICT19 | Custom T-Shirt Printing & Original Graphic Streetwear",
    titleTemplate: "%s | DISTRICT19",
    defaultDescription:
      "Design custom oversized tees or shop original graphic streetwear. Built to order with premium cotton and precision printing. Dispatch in 7–10 days across India.",
    defaultKeywords: [
      "custom t-shirt printing",
      "streetwear india",
      "oversized t-shirts",
      "graphic tees",
      "district19",
      "district 19",
    ],
    allowAiCrawlers: true,
  },
};

/**
 * WhatsApp click-to-chat URL generator using international digits from config (no "+" or spaces).
 */
export function getWhatsAppLink(message?: string, phoneOverride?: string): string {
  if (!message && !phoneOverride) {
    return siteConfig.contact.whatsappLink;
  }
  const digits =
    (phoneOverride || "").replace(/[^0-9]/g, "") || siteConfig.contact.whatsappClean;
  const defaultMsg =
    "I'm interested in your T-shirts and have an enquiry regarding an order. Could you please help me?";
  const encoded = encodeURIComponent((message || defaultMsg).trim()).replace(/'/g, "%27");
  return `https://wa.me/${digits}?text=${encoded}`;
}

export const INSTAGRAM_DM_MESSAGE =
  "I'm interested in your T-shirts and have an enquiry regarding an order. Could you please help me?";

export const getWhatsAppUrl = getWhatsAppLink;

/**
 * Instagram Direct Message click-to-chat URL generator using Meta's ig.me/m/<handle>.
 */
export function getInstagramDmLink(handleOverride?: string): string {
  const raw = (handleOverride || siteConfig.social.instagramHandle).trim().replace(/^@+/, "");
  return raw ? `https://ig.me/m/${encodeURIComponent(raw)}` : siteConfig.social.instagramDm;
}

export default siteConfig;
