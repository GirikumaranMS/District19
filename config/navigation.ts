import siteConfig from "@/config/site";

export interface AnnouncementMessage {
  id: string;
  text: string;
  href?: string;
  icon: "truck" | "palette" | "credit-card" | "zap";
}

export interface NavDropdownItem {
  label: string;
  href: string;
  description?: string;
}

export interface PrimaryNavItem {
  id: string;
  label: string;
  href: string;
  children?: NavDropdownItem[];
}

export interface FooterLinkItem {
  label: string;
  href: string;
  accent?: "amber" | "red";
}

export const ANNOUNCEMENT_ROTATE_MS = 5000;

export const ANNOUNCEMENT_MESSAGES: AnnouncementMessage[] = [
  {
    id: "free-shipping",
    text: `FREE SHIPPING on orders starting at ₹${siteConfig.shipping.freeShippingThreshold}`,
    href: "/shipping-policy",
    icon: "truck",
  },
  {
    id: "custom-studio",
    text: "Design your own tee in Custom Studio",
    href: "/customize",
    icon: "palette",
  },
  {
    id: "payment-modes",
    text: "UPI, Cards & NetBanking accepted",
    icon: "credit-card",
  },
  {
    id: "express-dispatch",
    text: siteConfig.shipping.dispatchLabel,
    href: "/track-order",
    icon: "zap",
  },
];

export const COLLECTIONS_DROPDOWN_ITEMS: NavDropdownItem[] = [
  {
    label: "Best Sellers",
    href: "/shop?tag=best-sellers",
    description: "Top-rated district staples",
  },
  {
    label: "Graphic Tees",
    href: "/shop?category=graphic-tees",
    description: "Bold graphic back prints",
  },
  {
    label: "Limited Drops",
    href: "/shop?tag=limited-drops",
    description: "Numbered small-batch releases",
  },
  {
    label: "The Essentials",
    href: "/collections/the-essentials",
    description: "Clean everyday silhouettes in multiple weights",
  },
  {
    label: "District Graphics",
    href: "/collections/district-graphics",
    description: "Signature brutalist capsule",
  },
  {
    label: "All Collections",
    href: "/collections",
    description: "Browse every capsule archive",
  },
];

export const PRIMARY_NAV_ITEMS: PrimaryNavItem[] = [
  {
    id: "shop-all",
    label: "SHOP ALL",
    href: "/shop",
  },
  {
    id: "new-arrivals",
    label: "NEW ARRIVALS",
    href: "/shop?sort=newest",
  },
  {
    id: "custom-studio",
    label: "CUSTOM STUDIO",
    href: "/customize",
  },
  {
    id: "collections",
    label: "COLLECTIONS",
    href: "/collections",
    children: COLLECTIONS_DROPDOWN_ITEMS,
  },
];

export const FOOTER_COLUMNS: {
  streetwear: FooterLinkItem[];
  help: FooterLinkItem[];
  knowUs: FooterLinkItem[];
} = {
  streetwear: [
    { label: "New Drops", href: "/shop?sort=newest" },
    { label: "Oversized Tees", href: "/category/oversized" },
    { label: "Graphic Tees", href: "/category/graphic-tees" },
    { label: "Custom Studio", href: "/customize", accent: "amber" },
    { label: "Numbered Drops", href: "/category/limited-drops", accent: "red" },
  ],
  help: [
    { label: "Track Order", href: "/track-order" },
    { label: "Size Guide & Chart", href: "/size-guide" },
    { label: "Shipping Policy", href: "/shipping-policy" },
    { label: "Refund & Cancellation Policy", href: "/returns-refunds" },
    { label: "FAQs", href: "/faq" },
  ],
  knowUs: [
    { label: "About Us", href: "/about" },
    { label: "Customer Feedback", href: "/feedback" },
    { label: "Terms & Conditions", href: "/terms" },
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Contact Us", href: "/contact" },
  ],
};

export const HEADER_WHATSAPP_URL = siteConfig.contact.whatsappLink;
export const HEADER_INSTAGRAM_DM_URL = siteConfig.social.instagramDm;
