import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { GARMENT_LIST } from "../config/garments";
import { EXISTING_CATALOG_SEED_SIZES } from "../config/sizes";
import { cleanupLeakedTestArtifacts, seedRealtimeDemoData } from "../lib/demo/realtime-mock";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding District19 Database...");

  let demoCustomer: any = null;
  const isProduction = process.env.NODE_ENV === "production";

  if (isProduction) {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    const adminName = process.env.ADMIN_NAME || "District19 Administrator";

    if (!adminEmail || !adminPassword) {
      throw new Error(
        "SECURITY ERROR: In production (NODE_ENV=production), ADMIN_EMAIL and ADMIN_PASSWORD must be provided via environment variables. Refusing to seed default accounts or passwords."
      );
    }

    const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
    const adminAccount = await prisma.adminUser.upsert({
      where: { email: adminEmail.toLowerCase().trim() },
      update: {
        passwordHash: adminPasswordHash,
        role: "ADMIN",
        name: adminName,
        status: "ACTIVE",
        isActive: true,
        deletedAt: null,
      },
      create: {
        name: adminName,
        email: adminEmail.toLowerCase().trim(),
        passwordHash: adminPasswordHash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });
    console.log(`[Production Seed] Initialized ADMIN: ${adminAccount.email}`);
  } else {
    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
    const adminPassword = process.env.ADMIN_PASSWORD;
    const adminName = process.env.ADMIN_NAME || "District19 Administrator";

    if (adminEmail && adminPassword) {
      const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
      const adminAccount = await prisma.adminUser.upsert({
        where: { email: adminEmail },
        update: {
          passwordHash: adminPasswordHash,
          role: "ADMIN",
          name: adminName,
          status: "ACTIVE",
          isActive: true,
          deletedAt: null,
        },
        create: {
          name: adminName,
          email: adminEmail,
          passwordHash: adminPasswordHash,
          role: "ADMIN",
          status: "ACTIVE",
          isActive: true,
        },
      });
      console.log(`[Seed] Initialized ADMIN from env: ${adminAccount.email}`);
    } else {
      console.log(
        "[Seed] Skipping admin creation (set ADMIN_EMAIL and ADMIN_PASSWORD env vars to bootstrap an admin user)."
      );
    }

    const demoEmail = process.env.DEMO_CUSTOMER_EMAIL?.toLowerCase().trim();
    const demoPass = process.env.DEMO_CUSTOMER_PASSWORD;
    if (demoEmail && demoPass) {
      const demoHash = await bcrypt.hash(demoPass, 10);
      demoCustomer = await prisma.user.upsert({
        where: { email: demoEmail },
        update: { role: "CUSTOMER" },
        create: {
          name: "Demo Member",
          email: demoEmail,
          passwordHash: demoHash,
          role: "CUSTOMER",
        },
      });
      console.log(`[Seed] Initialized demo customer from env: ${demoCustomer.email}`);
    }
  }

  // 2. Categories
  const categoriesData = [
    {
      name: "Oversized",
      slug: "oversized",
      description: "Relaxed boxy fits with dropped shoulders and comfortable cotton drape.",
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 1,
    },
    {
      name: "Graphic Tees",
      slug: "graphic-tees",
      description: "Street typography, original codes, and high-definition direct prints.",
      image: "https://images.unsplash.com/photo-1618354691792-d1d42acfd860?w=800&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 2,
    },
    {
      name: "Minimal Tees",
      slug: "minimal-tees",
      description: "Men's clean aesthetic essentials with subtle tonal micro-branding.",
      image: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 3,
    },
    {
      name: "Limited Drops",
      slug: "limited-drops",
      description: "Numbered batches, raw finishes, and exclusive seasonal capsules.",
      image: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 4,
    },
  ];

  const categories: Record<string, any> = {};
  for (const cat of categoriesData) {
    categories[cat.slug] = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
  }

  // 3. Collections
  const collectionsData = [
    {
      name: "THE ESSENTIALS",
      slug: "the-essentials",
      description: "Foundation pieces for the modern streetwear wardrobe.",
      tagline: "Quality cotton. Timeless streetwear cuts. Everyday uniform.",
      bannerImage: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=1600&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 1,
    },
    {
      name: "DISTRICT GRAPHICS",
      slug: "district-graphics",
      description: "Typographic manifestos and urban raw visuals.",
      tagline: "Wear your statement on the asphalt.",
      bannerImage: "https://images.unsplash.com/photo-1618354691792-d1d42acfd860?w=1600&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 2,
    },
  ];

  const collections: Record<string, any> = {};
  for (const col of collectionsData) {
    collections[col.slug] = await prisma.collection.upsert({
      where: { slug: col.slug },
      update: col,
      create: col,
    });
  }

  // 4. Products & Variants (with productType and NO returnsInfo; sample products marked DEMO)
  const productsData = [
    {
      name: "[DEMO] District19 Signature Oversized Tee",
      slug: "district19-heavyweight-oversized-tee",
      sku: "D19-HW-OVS-01",
      description: "Crafted from 100% combed cotton, this signature oversized tee features a structured boxy silhouette, dropped shoulders, and durable ribbed collar.",
      shortDescription: "100% combed cotton in our signature relaxed boxy drop-shoulder fit.",
      material: "100% Combed Cotton",
      fit: "Oversized Boxy Drop-Shoulder Silhouette",
      careInstructions: "Machine wash cold inside out. Line dry in shade. Do not iron directly on graphics.",
      shippingInfo: "Delivered across India in 7–10 business days.",
      price: 1499,
      compareAtPrice: 1999,
      costPrice: 450,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: true,
      isLimitedDrop: false,
      productType: "READY_STOCK",
      categorySlug: "oversized",
      collectionSlug: "the-essentials",
      tags: "demo,heavyweight,oversized,black,white",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Raw Off-White", hex: "#F7F7F5" },
        { name: "Washed Charcoal", hex: "#222222" },
      ],
      sizes: [...EXISTING_CATALOG_SEED_SIZES],
      images: [
        { url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=1000&auto=format&fit=crop&q=80", viewType: "back", isPrimary: false },
      ],
    },
    {
      name: "[DEMO] District19 Street Code Graphic Tee",
      slug: "district19-street-code-graphic-tee",
      sku: "D19-GRP-STC-02",
      description: "Featuring high-definition rear typography and brutalist coordinates across combed cotton.",
      shortDescription: "Direct coordinate print on combed cotton.",
      material: "100% Combed Cotton",
      fit: "Relaxed Streetwear Fit with Dropped Sleeves",
      careInstructions: "Machine wash cold inside out. Cool iron on reverse.",
      shippingInfo: "Delivered across India in 7–10 business days.",
      price: 1399,
      compareAtPrice: 1799,
      costPrice: 420,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: true,
      isLimitedDrop: false,
      productType: "READY_STOCK",
      categorySlug: "graphic-tees",
      collectionSlug: "district-graphics",
      tags: "demo,graphic,streetwear,typography",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Military Olive", hex: "#3B443B" },
      ],
      sizes: [...EXISTING_CATALOG_SEED_SIZES],
      images: [
        { url: "https://images.unsplash.com/photo-1618354691792-d1d42acfd860?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
      ],
    },
    {
      name: "[DEMO] Surya X Scene ⚡",
      slug: "surya-x-scene",
      sku: "D19-GRP-SRY-03",
      description: "Graphic printed heavyweight oversized tee featuring bold typography and vivid streetwear aesthetic.",
      shortDescription: "Signature Surya X Scene print on 240 GSM combed cotton.",
      material: "100% Combed Cotton",
      fit: "Oversized Boxy Drop-Shoulder Silhouette",
      careInstructions: "Machine wash cold inside out. Line dry in shade.",
      shippingInfo: "Delivered across India in 7–10 business days.",
      price: 599,
      compareAtPrice: 1299,
      costPrice: 280,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: true,
      isLimitedDrop: true,
      productType: "READY_STOCK",
      categorySlug: "graphic-tees",
      collectionSlug: "district-graphics",
      tags: "demo,graphic,streetwear,surya",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Raw Off-White", hex: "#F7F7F5" },
      ],
      sizes: [...EXISTING_CATALOG_SEED_SIZES],
      images: [
        { url: "/images/products/card-surya.jpg", viewType: "front", isPrimary: true },
      ],
    },
    {
      name: "[DEMO] Thalapathy Sambavam 💥",
      slug: "thalapathy-sambavam",
      sku: "D19-GRP-THL-04",
      description: "Graphic printed heavyweight streetwear tee with cinema-inspired typography.",
      shortDescription: "Thalapathy Sambavam graphic edition on combed cotton.",
      material: "100% Combed Cotton",
      fit: "Oversized Boxy Drop-Shoulder Silhouette",
      careInstructions: "Machine wash cold inside out. Line dry in shade.",
      shippingInfo: "Delivered across India in 7–10 business days.",
      price: 599,
      compareAtPrice: 1299,
      costPrice: 280,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: true,
      isLimitedDrop: true,
      productType: "READY_STOCK",
      categorySlug: "graphic-tees",
      collectionSlug: "district-graphics",
      tags: "demo,graphic,streetwear,thalapathy",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Raw Off-White", hex: "#F7F7F5" },
      ],
      sizes: [...EXISTING_CATALOG_SEED_SIZES],
      images: [
        { url: "/images/products/card-thalapathy.jpg", viewType: "front", isPrimary: true },
      ],
    },
    {
      name: "[DEMO] Rajini X Jailer 🔥",
      slug: "rajini-x-jailer",
      sku: "D19-GRP-RJN-05",
      description: "Iconic cinematic streetwear oversized drop featuring high-contrast graphic detailing.",
      shortDescription: "Rajini X Jailer typography oversized graphic tee.",
      material: "100% Combed Cotton",
      fit: "Oversized Boxy Drop-Shoulder Silhouette",
      careInstructions: "Machine wash cold inside out. Line dry in shade.",
      shippingInfo: "Delivered across India in 7–10 business days.",
      price: 599,
      compareAtPrice: 1299,
      costPrice: 280,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: true,
      isLimitedDrop: true,
      productType: "READY_STOCK",
      categorySlug: "graphic-tees",
      collectionSlug: "district-graphics",
      tags: "demo,graphic,streetwear,rajini",
      colors: [
        { name: "Raw Off-White", hex: "#F7F7F5" },
      ],
      sizes: [...EXISTING_CATALOG_SEED_SIZES],
      images: [
        { url: "/images/products/card-rajini.jpg", viewType: "front", isPrimary: true },
      ],
    },
    {
      name: "[DEMO] Vinayak Mahadev 💰",
      slug: "vinayak-mahadev",
      sku: "D19-GRP-VNK-06",
      description: "Money in the Grave graphic print oversized drop on pure white heavyweight cotton.",
      shortDescription: "Vinayak Mahadev streetwear edition.",
      material: "100% Combed Cotton",
      fit: "Oversized Boxy Drop-Shoulder Silhouette",
      careInstructions: "Machine wash cold inside out. Line dry in shade.",
      shippingInfo: "Delivered across India in 7–10 business days.",
      price: 599,
      compareAtPrice: 1299,
      costPrice: 280,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: true,
      isLimitedDrop: true,
      productType: "READY_STOCK",
      categorySlug: "graphic-tees",
      collectionSlug: "district-graphics",
      tags: "demo,graphic,streetwear,vinayak",
      colors: [
        { name: "Raw Off-White", hex: "#F7F7F5" },
      ],
      sizes: [...EXISTING_CATALOG_SEED_SIZES],
      images: [
        { url: "/images/products/card-vinayak.jpg", viewType: "front", isPrimary: true },
      ],
    },
  ];

  for (const prodData of productsData) {
    const { colors, sizes, images, categorySlug, collectionSlug, ...pFields } = prodData;
    const cat = categorySlug ? categories[categorySlug] : null;
    const col = collectionSlug ? collections[collectionSlug] : null;

    const product = await prisma.product.upsert({
      where: { slug: pFields.slug },
      update: {
        ...pFields,
        categoryId: cat ? cat.id : null,
        collectionId: col ? col.id : null,
      },
      create: {
        ...pFields,
        categoryId: cat ? cat.id : null,
        collectionId: col ? col.id : null,
      },
    });

    for (const color of colors) {
      for (const size of sizes) {
        const sku = `${product.sku}-${color.name.substring(0, 3).toUpperCase()}-${size}`;
        await prisma.productVariant.upsert({
          where: { sku },
          update: {
            price: product.price,
            stock: 35,
          },
          create: {
            productId: product.id,
            sku,
            colorName: color.name,
            colorHex: color.hex,
            size,
            gsm: 245,
            price: product.price,
            stock: 35,
          },
        });
      }
    }

    const existingImages = await prisma.productImage.findMany({
      where: { productId: product.id },
      select: { url: true },
    });
    const existingUrls = new Set(existingImages.map((im) => im.url));
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      if (!existingUrls.has(img.url)) {
        await prisma.productImage.create({
          data: {
            productId: product.id,
            url: img.url,
            viewType: img.viewType,
            isPrimary: img.isPrimary,
            sortOrder: i,
          },
        });
      }
    }
  }

  // 5. Blank Stock Seeding (for Custom Studio and Made-to-Order across all configured GSM weights)
  await prisma.blankStock.deleteMany({
    where: { garmentSlug: { in: ["oversized-hoodie", "oversized-sweatshirt"] }, gsm: 240 },
  });

  const garmentCostMap: Record<string, number> = {
    "oversized-tee": 200.0,
    "regular-tee": 180.0,
    "oversized-hoodie": 380.0,
    "oversized-sweatshirt": 320.0,
  };

  const blankColors = [
    { name: "Red", hex: "#C41E3A" },
    { name: "Black", hex: "#111111" },
    { name: "Green", hex: "#1B4D3E" },
    { name: "White", hex: "#F8F9FA" },
    { name: "Brown", hex: "#5C4033" },
    { name: "Navy", hex: "#1B263B" },
    { name: "Maroon", hex: "#800000" },
  ];

  const blankSizes = EXISTING_CATALOG_SEED_SIZES;

  for (const g of GARMENT_LIST) {
    const cost = garmentCostMap[g.slug] ?? 260.0;
    const weights = g.fabricWeights.map((fw) => fw.gsm);
    for (const gsm of weights) {
      for (const c of blankColors) {
        for (const s of blankSizes) {
          const stockQty = 50;

          await prisma.blankStock.upsert({
            where: {
              garmentSlug_colorName_size_gsm: {
                garmentSlug: g.slug,
                colorName: c.name,
                size: s,
                gsm,
              },
            },
            update: {
              onHand: stockQty,
              available: stockQty,
            },
            create: {
              garmentName: g.name,
              garmentSlug: g.slug,
              colorName: c.name,
              colorHex: c.hex,
              size: s,
              gsm,
              onHand: stockQty,
              reserved: 0,
              available: stockQty,
              lowStockThreshold: 10,
              reorderQty: 50,
              supplier: "District19 Knitwear",
              costPerUnit: cost,
            },
          });
        }
      }
    }
  }
  console.log("Blank stock variants seeded for Custom Studio.");

  // 6. Print Pricing Table
  const printPricingData = [
    { placementKey: "front_custom", placementName: "Front Custom Print", isIncluded: true, price: 0, isActive: true },
    { placementKey: "chest", placementName: "Chest Print (25 × 10 cm)", isIncluded: true, price: 0, isActive: true },
    { placementKey: "brand_logo", placementName: "Brand Logo (9 × 9 cm)", isIncluded: true, price: 0, isActive: true },
    { placementKey: "back", placementName: "Back Print (Any Size)", isIncluded: true, price: 0, isActive: true },
    { placementKey: "left_sleeve", placementName: "Left sleeve print", isIncluded: true, price: 0, isActive: true },
    { placementKey: "right_sleeve", placementName: "Right sleeve print", isIncluded: true, price: 0, isActive: true },
  ];

  for (const pp of printPricingData) {
    await prisma.printPricing.upsert({
      where: { placementKey: pp.placementKey },
      update: pp,
      create: pp,
    });
  }
  console.log("Print pricing matrix seeded.");

  // 7. No-Code Content Blocks (Hero slides, Why points, Placement cards, How it works, FAQ)
  await prisma.contentBlock.upsert({
    where: { blockKey: "why_points" },
    update: {
      content: JSON.stringify([
        { number: "01", title: "Original Designs", description: "Bespoke graphics crafted in-house by streetwear artists." },
        { number: "02", title: "Made to Order", description: "Every custom piece is tailored specifically to your chosen placement and size." },
        { number: "03", title: "Quality Prints", description: "Precision direct printing delivering intense color depth and lasting durability." },
        { number: "04", title: "Heavyweight Cotton", description: "100% combed cotton knit that maintains its shape wear after wear." },
        { number: "05", title: "Pan India Shipping", description: "Express delivery across India with live AWB tracking direct to your doorstep." },
      ]),
    },
    create: {
      blockKey: "why_points",
      title: "WHY DISTRICT19",
      subtitle: "Scroll to turn the tee, and see what goes into every one we make.",
      content: JSON.stringify([
        { number: "01", title: "Original Designs", description: "Bespoke graphics crafted in-house by streetwear artists." },
        { number: "02", title: "Made to Order", description: "Every custom piece is tailored specifically to your chosen placement and size." },
        { number: "03", title: "Quality Prints", description: "Precision direct printing delivering intense color depth and lasting durability." },
        { number: "04", title: "Heavyweight Cotton", description: "100% combed cotton knit that maintains its shape wear after wear." },
        { number: "05", title: "Pan India Shipping", description: "Express delivery across India with live AWB tracking direct to your doorstep." },
      ]),
      isActive: true,
      version: 1,
    },
  });

  await prisma.contentBlock.upsert({
    where: { blockKey: "how_it_works" },
    update: {
      content: JSON.stringify([
        { step: "01", title: "CHOOSE BLANK", desc: "Select your garment silhouette and colorway." },
        { step: "02", title: "UPLOAD ARTWORK", desc: "Upload your high-resolution artwork and set your preferred print placement." },
        { step: "03", title: "WE PRINT & SHIP", desc: "Custom printed, quality inspected, and dispatched with pan-India tracking." },
      ]),
    },
    create: {
      blockKey: "how_it_works",
      title: "HOW IT WORKS",
      subtitle: "Your fit in 3 straightforward steps",
      content: JSON.stringify([
        { step: "01", title: "CHOOSE BLANK", desc: "Select your garment silhouette and colorway." },
        { step: "02", title: "UPLOAD ARTWORK", desc: "Upload your high-resolution artwork and set your preferred print placement." },
        { step: "03", title: "WE PRINT & SHIP", desc: "Custom printed, quality inspected, and dispatched with pan-India tracking." },
      ]),
      isActive: true,
      version: 1,
    },
  });

  await prisma.contentBlock.upsert({
    where: { blockKey: "placement_cards" },
    update: {
      content: JSON.stringify([
        { id: 1, code: "01", title: "Brand Logo (Pocket)", subtitle: "Subtle 8–10 cm chest accent" },
        { id: 2, code: "02", title: "Chest Print", subtitle: "Prominent front graphic statement" },
        { id: 3, code: "03", title: "Sleeve Print", subtitle: "Vertical typography on left/right arm" },
        { id: 4, code: "04", title: "A4 Print (Back)", subtitle: "Standard 21 × 29.7 cm statement back print" },
        { id: 5, code: "05", title: "A3 Print (Back)", subtitle: "Oversized 29.7 × 42 cm full back takeover" },
        { id: 6, code: "06", title: "Collar (Inside)", subtitle: "Custom branded internal neck print" },
      ]),
    },
    create: {
      blockKey: "placement_cards",
      title: "KNOW YOUR PRINT PLACEMENT",
      subtitle: "Choose from 6 strategic print positions to make your brand pop.",
      content: JSON.stringify([
        { id: 1, code: "01", title: "Brand Logo (Pocket)", subtitle: "Subtle 8–10 cm chest accent" },
        { id: 2, code: "02", title: "Chest Print", subtitle: "Prominent front graphic statement" },
        { id: 3, code: "03", title: "Sleeve Print", subtitle: "Vertical typography on left/right arm" },
        { id: 4, code: "04", title: "A4 Print (Back)", subtitle: "Standard 21 × 29.7 cm statement back print" },
        { id: 5, code: "05", title: "A3 Print (Back)", subtitle: "Oversized 29.7 × 42 cm full back takeover" },
        { id: 6, code: "06", title: "Collar (Inside)", subtitle: "Custom branded internal neck print" },
      ]),
      isActive: true,
      version: 1,
    },
  });

  // 8. Notification Templates (Email + WhatsApp)
  const templates = [
    {
      templateKey: "order_confirmed",
      name: "Order Confirmation",
      channel: "BOTH",
      subject: "Order Confirmed: #{{order_id}} — District19",
      bodyHtml: "<h2>Thank you for your order, {{customer_name}}!</h2><p>Your order <strong>#{{order_id}}</strong> has been confirmed and is entering production.</p><p><a href='{{tracking_url}}'>Track your order status live here</a>.</p>",
      bodyText: "Thank you for your order, {{customer_name}}! Order #{{order_id}} is confirmed. Track it live at {{tracking_url}}.",
      bodyWhatsApp: "Hi {{customer_name}}! Your District19 order #{{order_id}} of {{total}} has been confirmed. Track your status live: {{tracking_url}}",
      variables: "{{customer_name}},{{order_id}},{{total}},{{tracking_url}}",
    },
    {
      templateKey: "printing_started",
      name: "Printing In Progress",
      channel: "BOTH",
      subject: "Your Custom Tee is on the Press — Order #{{order_id}}",
      bodyHtml: "<h2>We are printing your piece, {{customer_name}}!</h2><p>Our print technicians have queued and started printing your custom tee for order <strong>#{{order_id}}</strong>.</p>",
      bodyText: "Printing has started for order #{{order_id}}! We are curing your high-definition print now.",
      bodyWhatsApp: "Update from District19: Order #{{order_id}} has moved to the printing press! Next up: QC and packing. Track: {{tracking_url}}",
      variables: "{{customer_name}},{{order_id}},{{tracking_url}}",
    },
    {
      templateKey: "shipped",
      name: "Order Dispatched",
      channel: "BOTH",
      subject: "Dispatched: Order #{{order_id}} is on its way",
      bodyHtml: "<h2>Your drip is on the move, {{customer_name}}!</h2><p>Carrier: <strong>{{carrier}}</strong></p><p>AWB Tracking Number: <strong>{{awb}}</strong></p><p><a href='{{tracking_url}}'>Track Parcel</a></p>",
      bodyText: "Your order #{{order_id}} has shipped via {{carrier}} with AWB {{awb}}. Track at {{tracking_url}}",
      bodyWhatsApp: "Your District19 order #{{order_id}} has been shipped via {{carrier}}! Tracking AWB: {{awb}}. Track live: {{tracking_url}}",
      variables: "{{customer_name}},{{order_id}},{{carrier}},{{awb}},{{tracking_url}}",
    },
  ];

  for (const t of templates) {
    await prisma.notificationTemplate.upsert({
      where: { templateKey: t.templateKey },
      update: t,
      create: t,
    });
  }

  // 9. Sample Order with OrderEvents (Demonstrating D19-2026-XXXXXX format and event history)
  const sampleOrderNumber = "D19-2026-981042";
  const p1 = await prisma.product.findFirst({ include: { variants: true, images: true } });
  if (!isProduction && demoCustomer && p1 && p1.variants.length > 0) {
    const v1 = p1.variants[0];
    const order = await prisma.order.upsert({
      where: { orderNumber: sampleOrderNumber },
      update: {},
      create: {
        orderNumber: sampleOrderNumber,
        userId: demoCustomer.id,
        guestEmail: "girims2001@gmail.com",
        guestName: "Girikumaran MS",
        guestPhone: "+91 94453 77955",
        status: "PRINTING",
        subtotal: p1.price,
        discount: 0,
        shippingFee: 0,
        tax: 0,
        total: p1.price,
        shippingAddress: JSON.stringify({
          fullName: "Girikumaran MS",
          phone: "+91 94453 77955",
          addressLine1: "19 District Avenue, Cyber City",
          addressLine2: "Apt 4B, Tower 2",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560100",
          country: "India",
        }),
        items: {
          create: [
            {
              productId: p1.id,
              variantId: v1.id,
              productName: p1.name,
              color: v1.colorName,
              size: v1.size,
              gsm: v1.gsm || 245,
              sku: v1.sku,
              price: p1.price,
              quantity: 1,
              total: p1.price,
              imageUrl: p1.images[0]?.url,
            },
          ],
        },
        payment: {
          create: {
            paymentProvider: "cashfree",
            transactionId: "TXN_D19_TEST_981042",
            status: "COMPLETED",
            amount: p1.price,
            currency: "INR",
            paymentMethod: "CARD",
          },
        },
        events: {
          create: [
            {
              status: "CONFIRMED",
              note: "Order placed and payment verified via UPI.",
              actor: "System",
              actorType: "SYSTEM",
              createdAt: new Date(Date.now() - 3600000 * 5),
            },
            {
              status: "DESIGN_REVIEW",
              note: "Artwork resolution validated at 300 DPI.",
              actor: "Production Queue",
              actorType: "STAFF",
              createdAt: new Date(Date.now() - 3600000 * 3),
            },
            {
              status: "PRINTING",
              note: "Transferred to Direct-to-Film printing press.",
              actor: "Production Queue",
              actorType: "STAFF",
              createdAt: new Date(Date.now() - 3600000),
            },
          ],
        },
      },
    });
    console.log(`Sample order created with event history: ${order.orderNumber}`);

    // Seed sample saved Address & active Cart + CartItem for the demo customer
    const existingAddr = await prisma.address.findFirst({ where: { userId: demoCustomer.id } });
    if (!existingAddr) {
      await prisma.address.create({
        data: {
          userId: demoCustomer.id,
          fullName: "Girikumaran MS",
          phone: "+91 94453 77955",
          addressLine1: "19 District Avenue, Cyber City",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560100",
          country: "India",
          isDefault: true,
        },
      });
    }

    await prisma.cart.upsert({
      where: { userId: demoCustomer.id },
      update: {},
      create: {
        userId: demoCustomer.id,
        items: {
          create: [
            {
              productId: p1.id,
              variantId: v1.id,
              productName: p1.name,
              slug: p1.slug,
              color: v1.colorName,
              size: v1.size,
              gsm: v1.gsm || 245,
              imageUrl: v1.imageUrl || p1.images[0]?.url,
              quantity: 1,
              price: v1.price,
            },
          ],
        },
      },
    });
  }

  // 10. Coupons
  await prisma.coupon.upsert({
    where: { code: "DISTRICT10" },
    update: {},
    create: {
      code: "DISTRICT10",
      description: "10% off on all streetwear orders",
      discountType: "PERCENTAGE",
      discountValue: 10,
      minOrderAmount: 999,
      maxDiscountAmount: 500,
      usageLimit: 500,
      isActive: true,
    },
  });

  // 11. Non-production cleanup & time-stamped realtime demo telemetry
  if (!isProduction) {
    await cleanupLeakedTestArtifacts(prisma);
    await seedRealtimeDemoData(prisma);
    console.log("Realtime demo data & leaked test artifact cleanup applied.");
  }

  console.log("District19 Seed Completed Successfully!");
}

main()
  .catch((e) => {
    console.error("Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
