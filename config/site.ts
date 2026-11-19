/**
 * District19 - Central Site Configuration
 * Single source of truth for brand identity, contact, social, policies, and operational defaults.
 * Can be overridden dynamically by database settings in Admin > Settings.
 */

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
    whatsappCommunity?: string;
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
    defaultCarrier: string;
    shippingInfoDefault: string;
  };
  pricing: {
    currencySymbol: string;
    currencyCode: string;
    defaultMinCustomPrice: number;
  };
  policies: {
    hasReturnsPolicy: false; // Strictly false: District19 does not accept returns/exchanges for custom made-to-order goods
    defectNoticeWindowHours: number;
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
  legalName: "District19 Streetwear",
  tagline: "Your fit. Your story. Your district.",
  description:
    "Premium custom T-shirt printing and luxury heavyweight graphic streetwear. Built to order with 240-250 GSM French Terry and ultra-high-definition DTF prints with zero minimum order quantity.",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  adminUrl: process.env.NEXT_PUBLIC_ADMIN_URL || "http://admin.localhost:3000",
  contact: {
    email: "district19@gmail.com",
    phone: "+91 90033 60328",
    phoneFormatted: "+91 90033 60328",
    whatsappNumber: "+91 90033 60328",
    whatsappClean: "919003360328",
    whatsappLink: "https://wa.me/919003360328",
    // Address is omitted until physically provided; hidden from public UI & schema
    addressLine1: undefined,
    addressLine2: undefined,
    city: undefined,
    state: undefined,
    postalCode: undefined,
    country: "India",
    businessHours: "Mon-Sat 10:00 AM - 7:00 PM IST",
  },
  social: {
    instagram: "https://www.instagram.com/district19_official",
    instagramHandle: "@district19_official",
  },
  branding: {
    logoSvg: "/brand/logo.svg",
    logoPng: "/images/logo.png",
    favicon: "/favicon.ico",
    ogImage: "/images/og-image.jpg",
  },
  shipping: {
    // [NEEDS OWNER CONFIRMATION]: Default assumptions until confirmed by store owner
    freeShippingThreshold: 999, // Threshold for free express shipping (in ₹)
    flatShippingFee: 99, // Flat shipping fee applied below threshold (in ₹)
    minDays: 3, // Minimum estimated shipping days
    maxDays: 7, // Maximum estimated shipping days
    defaultCarrier: "Bluedart Express",
    shippingInfoDefault: "Dispatched within 24–48 hours. Delivered across India in 3–7 business days.",
  },
  pricing: {
    currencySymbol: "₹",
    currencyCode: "INR",
    // [NEEDS OWNER CONFIRMATION]: Fallback lowest custom print starting price in ₹
    defaultMinCustomPrice: 499,
  },
  policies: {
    hasReturnsPolicy: false,
    // [NEEDS OWNER CONFIRMATION]: Defect reporting window in hours
    defectNoticeWindowHours: 48,
    // [NEEDS OWNER CONFIRMATION]: Terms policy wording for made-to-order no returns
    noReturnsNotice:
      "All District19 custom and made-to-order garments are individually printed, heat-pressed, and tailored according to specific customer specifications (garment color, sizing, GSM, and print placements). Consequently, orders cannot be cancelled once production has commenced, and general returns or size-preference exchanges are not accepted. Customers are advised to consult the detailed Size Guide and placement specifications prior to placing an order.",
    // [NEEDS OWNER CONFIRMATION]: Cancellation and defects replacement protocol
    cancellationAndDefectsNotice:
      "Because all District19 custom and made-to-order pieces are tailored specifically to your chosen artwork, garment color, GSM, and sizing, orders cannot be cancelled once printing has commenced, and general returns or exchanges are not accepted. However, if your order arrives with a manufacturing defect, fabric damage, or a printing error on our part, please contact us via WhatsApp (+91 90033 60328) or email (district19@gmail.com) within 48 hours of delivery with photographic evidence, and our team will arrange a priority replacement at no cost.",
  },
  seo: {
    defaultTitle: "DISTRICT19 | Custom T-Shirt Printing & Original Graphic Streetwear",
    titleTemplate: "%s | DISTRICT19",
    defaultDescription:
      "Design custom oversized tees or shop original luxury streetwear. 240-250 GSM French Terry, precision DTF printing, and zero minimum order quantity. Pan-India express delivery.",
    defaultKeywords: [
      "custom t-shirt printing",
      "streetwear india",
      "oversized t-shirts",
      "DTF printing",
      "240 GSM t-shirts",
      "French Terry tees",
      "graphic tees",
      "district19",
      "district 19",
    ],
    allowAiCrawlers: true,
  },
};

/**
 * WhatsApp click-to-chat URL generator with URL-encoded messages
 */
export function getWhatsAppUrl(message?: string): string {
  const defaultMsg =
    "Hi District19 team! I'm interested in your T-shirts and have an enquiry regarding an order. Could you please help me?";
  const encoded = encodeURIComponent(message || defaultMsg);
  return `https://wa.me/${siteConfig.contact.whatsappClean}?text=${encoded}`;
}

export default siteConfig;
