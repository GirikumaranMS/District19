import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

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
    const superAdmin = await prisma.user.upsert({
      where: { email: adminEmail.toLowerCase().trim() },
      update: { passwordHash: adminPasswordHash, role: "SUPER_ADMIN", name: adminName },
      create: {
        name: adminName,
        email: adminEmail.toLowerCase().trim(),
        passwordHash: adminPasswordHash,
        role: "SUPER_ADMIN",
      },
    });
    console.log(`[Production Seed] Initialized SUPER_ADMIN: ${superAdmin.email}`);
  } else {
    // Development / Local Test Seed
    const adminEmail = process.env.ADMIN_EMAIL || "admin@district19.in";
    const adminPassword = process.env.ADMIN_PASSWORD || "district19admin";
    const adminPasswordHash = await bcrypt.hash(adminPassword, 10);
    const managerPasswordHash = await bcrypt.hash("district19mgr", 10);
    const staffPasswordHash = await bcrypt.hash("district19staff", 10);
    const demoUserPassword = await bcrypt.hash("district19pass", 10);

    const superAdmin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: { passwordHash: adminPasswordHash, role: "SUPER_ADMIN" },
      create: {
        name: "District19 Super Admin",
        email: adminEmail,
        passwordHash: adminPasswordHash,
        phone: "+91 90033 60328",
        role: "SUPER_ADMIN",
        avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80",
      },
    });

    const managerUser = await prisma.user.upsert({
      where: { email: "manager@district19.in" },
      update: { passwordHash: managerPasswordHash, role: "MANAGER" },
      create: {
        name: "District19 Floor Manager",
        email: "manager@district19.in",
        passwordHash: managerPasswordHash,
        phone: "+91 90033 60329",
        role: "MANAGER",
      },
    });

    const staffUser = await prisma.user.upsert({
      where: { email: "staff@district19.in" },
      update: { passwordHash: staffPasswordHash, role: "STAFF" },
      create: {
        name: "District19 Print Operator",
        email: "staff@district19.in",
        passwordHash: staffPasswordHash,
        phone: "+91 90033 60330",
        role: "STAFF",
      },
    });

    demoCustomer = await prisma.user.upsert({
      where: { email: "girims2001@gmail.com" },
      update: { role: "CUSTOMER" },
      create: {
        name: "Girikumaran MS",
        email: "girims2001@gmail.com",
        passwordHash: demoUserPassword,
        phone: "+91 98765 43211",
        role: "CUSTOMER",
        avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80",
        addresses: {
          create: {
            fullName: "Girikumaran MS",
            phone: "+91 98765 43211",
            addressLine1: "19 District Avenue, Cyber City",
            addressLine2: "Apt 4B, Tower 2",
            city: "Bengaluru",
            state: "Karnataka",
            postalCode: "560100",
            country: "India",
            isDefault: true,
            type: "Home",
          },
        },
      },
    });

    console.log(
      `Users seeded: ${superAdmin.email} (SUPER_ADMIN), ${managerUser.email} (MANAGER), ${staffUser.email} (STAFF), ${demoCustomer.email} (CUSTOMER)`
    );
  }

  // 2. Categories
  const categoriesData = [
    {
      name: "Oversized",
      slug: "oversized",
      description: "Men's relaxed boxy fits with dropped shoulders and heavy 240-250 GSM French Terry drape.",
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 1,
    },
    {
      name: "Graphic Tees",
      slug: "graphic-tees",
      description: "Men's brutalist typography, street codes, and high-definition DTF prints.",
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
      tagline: "Heavyweight French Terry cotton. Timeless cuts. Everyday uniform.",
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

  // 4. Products & Variants (with productType and NO returnsInfo)
  const productsData = [
    {
      name: "District19 Heavyweight 245 GSM French Terry Tee",
      slug: "district19-heavyweight-oversized-tee",
      sku: "D19-HW-OVS-01",
      description: "Crafted from ultra-dense 245 GSM 100% French Terry combed cotton, this heavyweight oversized tee features a structured boxy silhouette, dropped shoulders, and a thick 1.25\" ribbed collar.",
      shortDescription: "245 GSM French Terry cotton in our signature relaxed boxy drop-shoulder fit.",
      material: "100% Loopback French Terry Cotton (245 GSM)",
      fit: "Oversized Boxy Drop-Shoulder Silhouette",
      careInstructions: "Machine wash cold inside out. Line dry in shade. Do not iron directly on graphics.",
      shippingInfo: "Ships within 24–48 hours. Delivered across India in 3–7 business days.",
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
      tags: "heavyweight,oversized,french terry,black,white",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Raw Off-White", hex: "#F7F7F5" },
        { name: "Washed Charcoal", hex: "#222222" },
      ],
      sizes: ["S", "M", "L", "XL", "XXL"],
      images: [
        { url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=1000&auto=format&fit=crop&q=80", viewType: "back", isPrimary: false },
      ],
    },
    {
      name: "District19 Street Code DTF Graphic Tee",
      slug: "district19-street-code-graphic-tee",
      sku: "D19-GRP-STC-02",
      description: "Featuring high-definition DTF rear typography and brutalist coordinates across 240 GSM French Terry.",
      shortDescription: "Ultra-vibrant DTF coordinate print on 240 GSM French Terry.",
      material: "100% Bio-Washed French Terry Cotton (240 GSM)",
      fit: "Relaxed Streetwear Fit with Dropped Sleeves",
      careInstructions: "Machine wash cold inside out. Cool iron on reverse.",
      shippingInfo: "Ships within 24–48 hours. Delivered across India in 3–7 business days.",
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
      tags: "graphic,streetwear,typography,dtf",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Military Olive", hex: "#3B443B" },
      ],
      sizes: ["S", "M", "L", "XL", "XXL"],
      images: [
        { url: "https://images.unsplash.com/photo-1618354691792-d1d42acfd860?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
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

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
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

  // 5. Blank Stock Seeding (for Custom Studio and Made-to-Order)
  const blankGarments = [
    { name: "Men's Oversized French Terry Tee", slug: "mens-oversized", gsm: 240, cost: 280.0 },
    { name: "Men's Heavyweight Boxy Cut", slug: "mens-boxy", gsm: 250, cost: 310.0 },
    { name: "Men's Acid-Washed French Terry", slug: "mens-acid-wash", gsm: 240, cost: 340.0 },
  ];

  const blankColors = [
    { name: "Obsidian Black", hex: "#111111" },
    { name: "Vintage Off-White", hex: "#F3EFE6" },
    { name: "Washed Charcoal", hex: "#262626" },
    { name: "Military Olive", hex: "#3A3D2D" },
  ];

  const blankSizes = ["S", "M", "L", "XL", "XXL"];

  for (const g of blankGarments) {
    for (const c of blankColors) {
      for (const s of blankSizes) {
        await prisma.blankStock.upsert({
          where: {
            garmentSlug_colorName_size_gsm: {
              garmentSlug: g.slug,
              colorName: c.name,
              size: s,
              gsm: g.gsm,
            },
          },
          update: {
            onHand: 100,
            available: 100,
          },
          create: {
            garmentName: g.name,
            garmentSlug: g.slug,
            colorName: c.name,
            colorHex: c.hex,
            size: s,
            gsm: g.gsm,
            onHand: 100,
            reserved: 0,
            available: 100,
            lowStockThreshold: 10,
            reorderQty: 50,
            supplier: "District19 Knitwear Mills",
            costPerUnit: g.cost,
          },
        });
      }
    }
  }
  console.log("Blank stock variants seeded for Custom Studio.");

  // 6. Print Pricing Table
  const printPricingData = [
    { placementKey: "front_custom", placementName: "Front Custom Print", isIncluded: true, price: 0 },
    { placementKey: "chest", placementName: "Front Chest Print", isIncluded: false, price: 150 },
    { placementKey: "brand_logo", placementName: "Brand Logo Pocket", isIncluded: false, price: 120 },
    { placementKey: "back_a4", placementName: "Back A4 Print (21 × 29.7 cm)", isIncluded: false, price: 200 },
    { placementKey: "back_a3", placementName: "Back A3 Print (29.7 × 42 cm)", isIncluded: false, price: 350 },
    { placementKey: "sleeve", placementName: "Sleeve Print (On Request)", isIncluded: false, price: 100 },
    { placementKey: "collar", placementName: "Inside Collar Print", isIncluded: false, price: 80 },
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
    update: {},
    create: {
      blockKey: "why_points",
      title: "WHY DISTRICT19",
      subtitle: "Scroll to turn the tee, and see what goes into every one we make.",
      content: JSON.stringify([
        { number: "01", title: "Original Designs", description: "Bespoke graphics crafted in-house by streetwear artists with strict brutalist and underground codes." },
        { number: "02", title: "Made to Order", description: "Every custom piece is tailored specifically to your chosen silhouette, color, and print position." },
        { number: "03", title: "Quality Prints", description: "High-definition DTF transfers deliver intense color depth, flexible stretch, and lasting durability." },
        { number: "04", title: "Luxury Heavyweight Knit", description: "240 to 250 GSM 100% loopback French Terry combed cotton that maintains its shape wear after wear." },
        { number: "05", title: "Pan India Shipping", description: "Fast, reliable express delivery with live AWB tracking dispatched direct to your doorstep." },
      ]),
      isActive: true,
      version: 1,
    },
  });

  await prisma.contentBlock.upsert({
    where: { blockKey: "how_it_works" },
    update: {},
    create: {
      blockKey: "how_it_works",
      title: "HOW IT WORKS",
      subtitle: "Your fit in 3 straightforward steps",
      content: JSON.stringify([
        { step: "01", title: "BUILD IT", desc: "Select your garment, choose 240 or 250 GSM French Terry, pick your colorway, and position your artwork." },
        { step: "02", title: "WE PRINT IT", desc: "Our technicians run high-definition DTF printing, heat press curing, and multi-point quality inspection." },
        { step: "03", title: "IT SHIPS", desc: "Packed in tamper-evident packaging and dispatched with express pan-India tracking to your door." },
      ]),
      isActive: true,
      version: 1,
    },
  });

  await prisma.contentBlock.upsert({
    where: { blockKey: "placement_cards" },
    update: {},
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
        guestPhone: "+91 98765 43211",
        status: "PRINTING",
        subtotal: p1.price,
        discount: 0,
        shippingFee: 0,
        tax: 0,
        total: p1.price,
        shippingAddress: JSON.stringify({
          fullName: "Girikumaran MS",
          phone: "+91 98765 43211",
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
            paymentProvider: "mock",
            transactionId: "TXN_D19_TEST_981042",
            status: "COMPLETED",
            amount: p1.price,
            currency: "INR",
            paymentMethod: "UPI",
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
              actor: "staff@district19.in",
              actorType: "STAFF",
              createdAt: new Date(Date.now() - 3600000 * 3),
            },
            {
              status: "PRINTING",
              note: "Transferred to Direct-to-Film printing press.",
              actor: "staff@district19.in",
              actorType: "STAFF",
              createdAt: new Date(Date.now() - 3600000),
            },
          ],
        },
      },
    });
    console.log(`Sample order created with event history: ${order.orderNumber}`);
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
