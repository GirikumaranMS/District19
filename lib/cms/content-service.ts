import prisma from "@/lib/db/prisma";
import { LOOKBOOK } from "@/config/lookbook";
import { ANNOUNCEMENT_MESSAGES } from "@/config/navigation";
import siteConfig from "@/config/site";

export interface DefaultFaqSeed {
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  showOnHome: boolean;
}

export const DEFAULT_FAQ_SEEDS: DefaultFaqSeed[] = [
  {
    question: "What garments and fabrics does District19 offer?",
    answer:
      "District19 garments are crafted from quality cotton knits in multiple fabric weights (GSM), featuring relaxed dropped shoulders and durable ribbed collars designed to maintain their shape through daily wear.",
    category: "GARMENTS",
    sortOrder: 1,
    showOnHome: true,
  },
  {
    question: "How does the custom made-to-order printing work?",
    answer:
      "You can configure your custom apparel in our Custom Studio. Select your garment silhouette, pick your print placement, upload your artwork, and our team prints each order with precision direct printing.",
    category: "CUSTOM_STUDIO",
    sortOrder: 2,
    showOnHome: true,
  },
  {
    question: "What printing methods are used?",
    answer:
      "We utilize precision direct digital printing that transfers high-definition, vibrant graphics into the cotton fibers. The print is flexible, stretchable, and engineered to resist peeling or fading through regular laundering.",
    category: "CUSTOM_STUDIO",
    sortOrder: 3,
    showOnHome: false,
  },
  {
    question: "How should I choose my size for a streetwear fit?",
    answer:
      "All District19 tees feature an intentional dropped-shoulder boxy cut. Order your true standard size for a relaxed streetwear silhouette, or one size down for a closer regular fit.",
    category: "GARMENTS",
    sortOrder: 4,
    showOnHome: false,
  },
  {
    question: "How long does PAN-India shipping take to deliver?",
    answer: `${siteConfig.shipping.dispatchLabel} pan-India via ${siteConfig.shipping.defaultCarrier}. Free shipping starts at ₹${siteConfig.shipping.freeShippingThreshold}. Live tracking is provided once shipped.`,
    category: "SHIPPING",
    sortOrder: 5,
    showOnHome: true,
  },
  {
    question: "What is your policy regarding returns, cancellations, and defects?",
    answer: `${siteConfig.policies.noReturnsNotice} ${siteConfig.policies.cancellationAndDefectsNotice}`,
    category: "RETURNS",
    sortOrder: 6,
    showOnHome: true,
  },
  {
    question: "What file formats can I upload for custom artwork?",
    answer:
      "We accept high-resolution PNG, JPEG, and WebP files up to 10MB. For best printing fidelity, we recommend uploading PNG artwork at 300 DPI with a transparent background.",
    category: "CUSTOM_STUDIO",
    sortOrder: 7,
    showOnHome: true,
  },
  {
    question: "What payment methods are accepted?",
    answer:
      "We accept 100% online prepaid payments via Cashfree Payments supporting UPI (GPay, PhonePe, Paytm, QR), Credit & Debit Cards (Visa, Mastercard, RuPay), and Net Banking. Cash on Delivery (COD) is not available.",
    category: "PAYMENTS",
    sortOrder: 8,
    showOnHome: false,
  },
  {
    question: "How do I care for my printed tees?",
    answer:
      "Machine wash cold inside out with like colors using mild detergent. Line dry in shade and do not iron directly on printed graphics.",
    category: "GARMENTS",
    sortOrder: 9,
    showOnHome: false,
  },
];

export async function ensureAnnouncementsSeeded() {
  const count = await prisma.announcement.count();
  if (count > 0) return;

  await prisma.announcement.createMany({
    data: ANNOUNCEMENT_MESSAGES.map((m, idx) => ({
      text: m.text,
      link: m.href || "/shop",
      isActive: true,
      priority: (ANNOUNCEMENT_MESSAGES.length - idx) * 10,
    })),
    skipDuplicates: true,
  });
}

export async function ensureFaqsSeeded() {
  const count = await prisma.faqItem.count();
  if (count > 0) return;

  await prisma.faqItem.createMany({
    data: DEFAULT_FAQ_SEEDS,
  });
}

export async function ensureLookbookSeeded() {
  const count = await prisma.lookbookItem.count();
  if (count > 0) return;

  await prisma.lookbookItem.createMany({
    data: LOOKBOOK.map((shot, idx) => ({
      slug: shot.id,
      title: shot.title,
      caption: shot.caption,
      imageUrl: shot.image,
      href: shot.href,
      layout: shot.layout,
      overlayId: shot.id,
      sortOrder: idx + 1,
      isActive: true,
    })),
    skipDuplicates: true,
  });
}

export async function getActiveFaqs(homeOnly = false) {
  await ensureFaqsSeeded().catch(() => {});
  return prisma.faqItem.findMany({
    where: {
      isActive: true,
      ...(homeOnly ? { showOnHome: true } : {}),
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

export async function getActiveLookbook() {
  await ensureLookbookSeeded().catch(() => {});
  return prisma.lookbookItem.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}
