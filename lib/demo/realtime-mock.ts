import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { getWeightTierLabel } from "@/config/garments";

export type SimulationEventType = "order" | "custom_order" | "abandoned_cart" | "message";

const DEMO_ORDER_PREFIX = "D19-LIVE-";

const DEMO_CUSTOMERS = [
  {
    email: "arjun.mehta@example.in",
    name: "Arjun Mehta",
    phone: "+91 98201 44120",
    city: "Mumbai",
    state: "Maharashtra",
    postalCode: "400050",
    addressLine1: "14 Pali Hill, Bandra West",
  },
  {
    email: "riya.kapoor@example.in",
    name: "Riya Kapoor",
    phone: "+91 98114 77290",
    city: "New Delhi",
    state: "Delhi",
    postalCode: "110016",
    addressLine1: "C-42 Hauz Khas Enclave",
  },
  {
    email: "kabir.verma@example.in",
    name: "Kabir Verma",
    phone: "+91 99004 81234",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560038",
    addressLine1: "80 Feet Road, Indiranagar",
  },
  {
    email: "diya.nair@example.in",
    name: "Diya Nair",
    phone: "+91 98402 65190",
    city: "Chennai",
    state: "Tamil Nadu",
    postalCode: "600020",
    addressLine1: "22 Gandhi Nagar, Adyar",
  },
];

function ago(opts: { minutes?: number; hours?: number; days?: number }): Date {
  const ms =
    ((opts.days || 0) * 24 * 60 + (opts.hours || 0) * 60 + (opts.minutes || 0)) * 60 * 1000;
  return new Date(Date.now() - ms);
}

/**
 * Removes synthetic test artifacts left behind by earlier integration test runs
 * so the local PostgreSQL storefront and admin console stay clean.
 */
export async function cleanupLeakedTestArtifacts(prisma: PrismaClient): Promise<void> {
  if (process.env.NODE_ENV === "production") return;

  await prisma.product.deleteMany({
    where: {
      OR: [
        { slug: { startsWith: "stock-race-tee-" } },
        { name: "Stock Race Test Tee" },
      ],
    },
  });

  await prisma.order.deleteMany({
    where: {
      OR: [
        { orderNumber: { startsWith: "D19-UNVERIFIED-" } },
        { guestEmail: "parity-cust@district19.in" },
        { guestEmail: { startsWith: "unverified-sso-" } },
      ],
    },
  });

  await prisma.contactMessage.deleteMany({
    where: {
      email: "parity-cust@district19.in",
    },
  });

  await prisma.coupon.deleteMany({
    where: {
      code: { startsWith: "PARITY" },
    },
  });

  await prisma.user.deleteMany({
    where: {
      OR: [
        { email: { in: ["parity-cust@district19.in", "parity-superadmin@district19.in"] } },
        { email: { startsWith: "unverified-sso-" } },
      ],
    },
  });
}

/**
 * Populates realistic, time-distributed non-production demo records across orders,
 * custom studio orders, abandoned carts, reviews, media library, bulk enquiries,
 * contact messages, subscribers, coupons, and announcements.
 */
export async function seedRealtimeDemoData(prisma: PrismaClient): Promise<void> {
  if (process.env.NODE_ENV === "production") return;

  const demoPasswordHash = await bcrypt.hash("District19Demo#2026", 10);
  const seededCustomers: Array<{ id: string; name: string; email: string; phone: string }> = [];

  for (const c of DEMO_CUSTOMERS) {
    const user = await prisma.user.upsert({
      where: { email: c.email },
      update: { name: c.name, phone: c.phone, emailVerified: true, isActive: true },
      create: {
        name: c.name,
        email: c.email,
        phone: c.phone,
        passwordHash: demoPasswordHash,
        role: "CUSTOMER",
        emailVerified: true,
        isActive: true,
        lastLoginAt: ago({ hours: 3 }),
        lastLoginMethod: "password",
      },
    });
    seededCustomers.push({ id: user.id, name: user.name, email: user.email, phone: c.phone });

    const existingAddr = await prisma.address.findFirst({ where: { userId: user.id } });
    if (!existingAddr) {
      await prisma.address.create({
        data: {
          userId: user.id,
          fullName: c.name,
          phone: c.phone,
          addressLine1: c.addressLine1,
          city: c.city,
          state: c.state,
          postalCode: c.postalCode,
          country: "India",
          type: "Home",
          isDefault: true,
        },
      });
    }
  }

  // Coupons
  const demoCoupons = [
    {
      code: "FRESH15",
      description: "15% off orders above ₹1,299 (capped at ₹400)",
      discountType: "PERCENTAGE",
      discountValue: 15,
      minOrderAmount: 1299,
      maxDiscountAmount: 400,
      usageLimit: 500,
      perCustomerLimit: 2,
      isActive: true,
    },
    {
      code: "FREESHIP",
      description: "Free Pan-India shipping on orders above ₹499",
      discountType: "FREE_SHIPPING",
      discountValue: 0,
      minOrderAmount: 499,
      usageLimit: 1000,
      perCustomerLimit: 3,
      isActive: true,
    },
    {
      code: "WELCOME10",
      description: "10% welcome discount on your first drop",
      discountType: "PERCENTAGE",
      discountValue: 10,
      minOrderAmount: 799,
      maxDiscountAmount: 300,
      usageLimit: 1000,
      perCustomerLimit: 1,
      isActive: true,
    },
  ];
  for (const cp of demoCoupons) {
    await prisma.coupon.upsert({
      where: { code: cp.code },
      update: cp,
      create: cp,
    });
  }

  // Announcements
  const existingAnnouncement = await prisma.announcement.findFirst();
  if (!existingAnnouncement) {
    await prisma.announcement.create({
      data: {
        text: "FREE PAN-INDIA SHIPPING ON ORDERS OVER ₹500 · CUSTOM STUDIO LIVE",
        link: "/customize",
        isActive: true,
        priority: 1,
      },
    });
  }

  // Media Library items (skip if already populated)
  const existingMediaCount = await prisma.mediaItem.count();
  if (existingMediaCount === 0) {
    await prisma.mediaItem.createMany({
      data: [
        {
          name: "Surya X Scene Front",
          url: "/images/products/card-surya.jpg",
          category: "products",
          altText: "Surya X Scene graphic oversized tee",
          tags: "graphic,oversized,drop",
          fileType: "image/jpeg",
          fileSize: 184320,
        },
        {
          name: "Thalapathy Sambavam Drop",
          url: "/images/products/card-thalapathy.jpg",
          category: "products",
          altText: "Thalapathy Sambavam oversized tee",
          tags: "graphic,cinema,drop",
          fileType: "image/jpeg",
          fileSize: 192400,
        },
        {
          name: "Rajini X Jailer Edition",
          url: "/images/products/card-rajini.jpg",
          category: "products",
          altText: "Rajini X Jailer graphic drop",
          tags: "graphic,white,limited",
          fileType: "image/jpeg",
          fileSize: 176120,
        },
        {
          name: "Hero Drop 01",
          url: "/images/hero/hero-1.webp",
          category: "hero",
          altText: "District19 Studio hero showcase",
          tags: "hero,banner,studio",
          fileType: "image/webp",
          fileSize: 245760,
        },
      ],
    });
  }

  // Fetch demo products & variants for realistic orders + reviews
  const products = await prisma.product.findMany({
    where: { isPublished: true },
    include: { variants: true, images: true },
    orderBy: { createdAt: "asc" },
  });

  if (products.length > 0) {
    // Verified reviews strictly on [DEMO] items
    const existingReviews = await prisma.review.count();
    if (existingReviews === 0) {
      const demoReviews = [
        {
          productIdx: 0,
          customerIdx: 0,
          rating: 5,
          title: "Clean boxy drape and thick ribbed collar",
          comment: "The drop-shoulder cut sits properly on wide cargos and the cotton still feels crisp after three cold washes.",
          daysAgo: 2,
        },
        {
          productIdx: 1,
          customerIdx: 1,
          rating: 5,
          title: "Matte back print with zero cracking",
          comment: "Ordered M in Obsidian Black. Typography is razor sharp and breathable even in humid weather.",
          daysAgo: 4,
        },
        {
          productIdx: Math.min(2, products.length - 1),
          customerIdx: 2,
          rating: 5,
          title: "Fast dispatch to Indiranagar",
          comment: "Packed neatly with care card inside. True oversized streetwear fit—ordered my usual L.",
          daysAgo: 6,
        },
        {
          productIdx: Math.min(3, products.length - 1),
          customerIdx: 3,
          rating: 4,
          title: "Solid daily uniform piece",
          comment: "Print contrast pops in person and neckline holds tight without flaring.",
          daysAgo: 9,
        },
      ];

      for (const r of demoReviews) {
        const prod = products[r.productIdx];
        const cust = seededCustomers[r.customerIdx];
        if (!prod || !cust) continue;
        await prisma.review.create({
          data: {
            productId: prod.id,
            userId: cust.id,
            userName: cust.name,
            userEmail: cust.email,
            rating: r.rating,
            title: r.title,
            comment: r.comment,
            isVerifiedPurchase: true,
            isApproved: true,
            isFeatured: true,
            createdAt: ago({ days: r.daysAgo }),
          },
        });
      }
    }

    // Seed time-distributed sample orders spanning Today, 7d, 30d
    const demoOrderSpecs: Array<{
      orderNumber: string;
      customerIdx: number;
      status: string;
      paymentMethod: string;
      paymentProvider: string;
      paymentStatus: string;
      createdAt: Date;
      isCustom?: boolean;
      productIdx?: number;
      garmentSlug?: "oversized-tee" | "oversized-hoodie" | "oversized-sweatshirt";
      gsm?: number;
      color?: string;
      size?: string;
      unitPrice?: number;
      placements?: Array<{ key: string; label: string; amount: number }>;
    }> = [
      {
        orderNumber: `${DEMO_ORDER_PREFIX}1001`,
        customerIdx: 0,
        status: "PROCESSING",
        paymentMethod: "UPI",
        paymentProvider: "razorpay",
        paymentStatus: "COMPLETED",
        createdAt: ago({ minutes: 35 }),
        productIdx: 0,
      },
      {
        orderNumber: `${DEMO_ORDER_PREFIX}1002`,
        customerIdx: 1,
        status: "PRINTING",
        paymentMethod: "CARD",
        paymentProvider: "razorpay",
        paymentStatus: "COMPLETED",
        createdAt: ago({ hours: 3 }),
        isCustom: true,
        garmentSlug: "oversized-hoodie",
        gsm: 350,
        color: "Black",
        size: "L",
        unitPrice: 899,
        placements: [
          { key: "chest", label: "Chest Print (25 × 10 cm)", amount: 0 },
          { key: "back", label: "Back Print (Any Size)", amount: 150 },
        ],
      },
      {
        orderNumber: `${DEMO_ORDER_PREFIX}1003`,
        customerIdx: 2,
        status: "CONFIRMED",
        paymentMethod: "CARD",
        paymentProvider: "razorpay",
        paymentStatus: "COMPLETED",
        createdAt: ago({ hours: 6 }),
        productIdx: Math.min(2, products.length - 1),
      },
      {
        orderNumber: `${DEMO_ORDER_PREFIX}1004`,
        customerIdx: 3,
        status: "PACKED",
        paymentMethod: "UPI",
        paymentProvider: "razorpay",
        paymentStatus: "COMPLETED",
        createdAt: ago({ days: 1, hours: 4 }),
        isCustom: true,
        garmentSlug: "oversized-tee",
        gsm: 280,
        color: "Navy",
        size: "M",
        unitPrice: 500,
        placements: [
          { key: "front_custom", label: "Front Custom Print", amount: 0 },
          { key: "left_sleeve", label: "Left sleeve print", amount: 0 },
        ],
      },
      {
        orderNumber: `${DEMO_ORDER_PREFIX}1005`,
        customerIdx: 0,
        status: "SHIPPED",
        paymentMethod: "UPI",
        paymentProvider: "razorpay",
        paymentStatus: "COMPLETED",
        createdAt: ago({ days: 2, hours: 5 }),
        productIdx: 1,
      },
      {
        orderNumber: `${DEMO_ORDER_PREFIX}1006`,
        customerIdx: 1,
        status: "DELIVERED",
        paymentMethod: "CARD",
        paymentProvider: "razorpay",
        paymentStatus: "COMPLETED",
        createdAt: ago({ days: 4, hours: 2 }),
        productIdx: 0,
      },
      {
        orderNumber: `${DEMO_ORDER_PREFIX}1007`,
        customerIdx: 2,
        status: "DELIVERED",
        paymentMethod: "UPI",
        paymentProvider: "razorpay",
        paymentStatus: "COMPLETED",
        createdAt: ago({ days: 6, hours: 1 }),
        isCustom: true,
        garmentSlug: "oversized-sweatshirt",
        gsm: 300,
        color: "Green",
        size: "XL",
        unitPrice: 699,
        placements: [{ key: "brand_logo", label: "Brand Logo (9 × 9 cm)", amount: 0 }],
      },
      {
        orderNumber: `${DEMO_ORDER_PREFIX}1008`,
        customerIdx: 3,
        status: "DELIVERED",
        paymentMethod: "UPI",
        paymentProvider: "razorpay",
        paymentStatus: "COMPLETED",
        createdAt: ago({ days: 12 }),
        productIdx: Math.min(3, products.length - 1),
      },
      {
        orderNumber: `${DEMO_ORDER_PREFIX}1009`,
        customerIdx: 0,
        status: "DELIVERED",
        paymentMethod: "CARD",
        paymentProvider: "razorpay",
        paymentStatus: "COMPLETED",
        createdAt: ago({ days: 21 }),
        productIdx: 1,
      },
    ];

    for (const spec of demoOrderSpecs) {
      const cust = seededCustomers[spec.customerIdx];
      const custMeta = DEMO_CUSTOMERS[spec.customerIdx];
      if (!cust || !custMeta) continue;

      const existing = await prisma.order.findUnique({ where: { orderNumber: spec.orderNumber } });
      if (existing) continue;

      const prod = products[spec.productIdx ?? 0];
      const variant = prod.variants[0];
      const unitPrice = spec.isCustom ? spec.unitPrice ?? 599 : prod.price;
      const subtotal = unitPrice;
      const shippingFee = subtotal >= 500 ? 0 : 200;
      const total = subtotal + shippingFee;
      const weightLabel = spec.gsm
        ? getWeightTierLabel(spec.gsm, spec.garmentSlug || "oversized-tee")
        : "Heavy";

      await prisma.order.create({
        data: {
          orderNumber: spec.orderNumber,
          userId: cust.id,
          guestEmail: cust.email,
          guestName: cust.name,
          guestPhone: cust.phone,
          loginMethod: "password",
          status: spec.status,
          subtotal,
          discount: 0,
          shippingFee,
          tax: 0,
          total,
          trackingNumber: ["SHIPPED", "DELIVERED"].includes(spec.status)
            ? `BD${Math.floor(100000000 + Math.random() * 899999999)}IN`
            : null,
          carrier: "Bluedart Express",
          estimatedDelivery: new Date(spec.createdAt.getTime() + 7 * 24 * 60 * 60 * 1000),
          createdAt: spec.createdAt,
          shippingAddress: JSON.stringify({
            fullName: cust.name,
            email: cust.email,
            phone: cust.phone,
            addressLine1: custMeta.addressLine1,
            city: custMeta.city,
            state: custMeta.state,
            postalCode: custMeta.postalCode,
            country: "India",
          }),
          items: {
            create: [
              spec.isCustom
                ? {
                    productName: `Custom ${(spec.garmentSlug || "oversized-tee").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}`,
                    garmentSlug: spec.garmentSlug || "oversized-tee",
                    color: spec.color || "Black",
                    size: spec.size || "L",
                    gsm: spec.gsm || 240,
                    weightLabel,
                    weightDelta: 0,
                    sku: `CUST-${(spec.garmentSlug || "TEE").toUpperCase()}-${spec.gsm || 240}`,
                    price: unitPrice,
                    quantity: 1,
                    total: unitPrice,
                    imageUrl: "/mockups/processed/tee-front-cutout.webp",
                    placementBreakdownJson: JSON.stringify(spec.placements || []),
                    priceSnapshotJson: JSON.stringify({
                      garmentSlug: spec.garmentSlug || "oversized-tee",
                      gsm: spec.gsm || 240,
                      weightLabel,
                      weightDelta: 0,
                      placements: spec.placements || [],
                      unitPrice,
                    }),
                  }
                : {
                    productId: prod.id,
                    variantId: variant?.id || null,
                    productName: prod.name,
                    color: variant?.colorName || "Obsidian Black",
                    size: variant?.size || "L",
                    gsm: variant?.gsm || 245,
                    sku: variant?.sku || prod.sku,
                    price: unitPrice,
                    quantity: 1,
                    total: unitPrice,
                    imageUrl: prod.images[0]?.url || "/images/products/card-surya.jpg",
                  },
            ],
          },
          payment: {
            create: {
              paymentProvider: spec.paymentProvider,
              transactionId:
                spec.paymentStatus === "COMPLETED" ? `TXN_${spec.orderNumber}` : null,
              status: spec.paymentStatus,
              amount: total,
              currency: "INR",
              paymentMethod: spec.paymentMethod,
              createdAt: spec.createdAt,
            },
          },
          shipment: {
            create: {
              carrier: "Bluedart Express",
              status:
                spec.status === "DELIVERED"
                  ? "DELIVERED"
                  : spec.status === "SHIPPED"
                  ? "IN_TRANSIT"
                  : "LABEL_CREATED",
              createdAt: spec.createdAt,
            },
          },
          events: {
            create: [
              {
                status: spec.status,
                note: `Demo order #${spec.orderNumber} logged in ${spec.status} queue.`,
                actor: "System",
                actorType: "SYSTEM",
                createdAt: spec.createdAt,
              },
            ],
          },
        },
      });
    }

    // Seed Abandoned Carts (updatedAt > 30 mins ago so /api/admin/abandoned-carts detects them)
    const abandonedTargets = [seededCustomers[2], seededCustomers[3]];
    for (let idx = 0; idx < abandonedTargets.length; idx++) {
      const cust = abandonedTargets[idx];
      const prod = products[idx % products.length];
      if (!cust || !prod) continue;
      const existingCart = await prisma.cart.findUnique({
        where: { userId: cust.id },
        include: { items: true },
      });
      if (!existingCart) {
        const droppedAt = ago({ minutes: idx === 0 ? 48 : 135 });
        const cart = await prisma.cart.create({
          data: {
            userId: cust.id,
            updatedAt: droppedAt,
            items: {
              create: {
                productId: prod.id,
                variantId: prod.variants[0]?.id || null,
                productName: prod.name,
                slug: prod.slug,
                color: prod.variants[0]?.colorName || "Obsidian Black",
                size: prod.variants[0]?.size || "L",
                gsm: 245,
                imageUrl: prod.images[0]?.url || "/images/products/card-surya.jpg",
                quantity: 1,
                price: prod.price,
              },
            },
          },
        });
        await prisma.$executeRaw`UPDATE "Cart" SET "updatedAt" = ${droppedAt} WHERE "id" = ${cart.id}`;
      }
    }
  }

  // Contact Messages, Bulk Enquiries & Newsletter Subscribers
  const existingContacts = await prisma.contactMessage.count();
  if (existingContacts === 0) {
    await prisma.contactMessage.createMany({
      data: [
        {
          fullName: "Siddharth Rao",
          email: "siddharth.rao@example.in",
          phone: "+91 98451 20019",
          subject: "Custom Crew Uniform — 45 Oversized Tees",
          message: "Looking for 240 GSM black oversized tees with chest + back prints for our design studio.",
          status: "UNREAD",
          createdAt: ago({ hours: 2 }),
        },
        {
          fullName: "Meera Menon",
          email: "meera.menon@example.in",
          phone: "+91 98950 31882",
          subject: "Size Exchange Clarification",
          message: "Want to confirm shoulder measurements for L vs XL before placing a custom hoodie order.",
          status: "READ",
          createdAt: ago({ days: 1 }),
        },
      ],
    });
  }

  const existingBulk = await prisma.bulkEnquiry.count();
  if (existingBulk === 0) {
    await prisma.bulkEnquiry.createMany({
      data: [
        {
          fullName: "Karan Malhotra",
          email: "karan@indiecollective.example.in",
          phone: "+91 98112 90876",
          company: "Indie Collective",
          quantity: 75,
          garmentsOfInterest: "Oversized Tee (240 GSM), Oversized Hoodie (350 GSM)",
          printRequirements: "Left chest crest + full A3 back graphic in puff/DTF",
          estimatedBudget: 62000,
          status: "NEW",
          createdAt: ago({ hours: 5 }),
        },
        {
          fullName: "Ananya Iyer",
          email: "ananya@festcrew.example.in",
          phone: "+91 98842 11904",
          company: "Madras Design Week",
          quantity: 120,
          garmentsOfInterest: "Oversized Tee (220 GSM)",
          printRequirements: "Two-color front + sleeve typography",
          estimatedBudget: 78000,
          status: "QUOTED",
          quoteAmount: 74500,
          createdAt: ago({ days: 3 }),
        },
      ],
    });
  }

  const existingSubscribers = await prisma.newsletterSubscriber.count();
  if (existingSubscribers === 0) {
    for (const email of [
      "arjun.mehta@example.in",
      "riya.kapoor@example.in",
      "streetwear.club@example.in",
      "drops.alert@example.in",
    ]) {
      await prisma.newsletterSubscriber.upsert({
        where: { email },
        update: { isActive: true },
        create: { email, isActive: true },
      });
    }
  }
}

/**
 * Injects a single realistic live record stamped right now (`new Date()`) for dev-mode
 * Admin real-time dashboard demonstration and verification.
 */
export async function simulateRealtimeEvent(
  prisma: PrismaClient,
  type: SimulationEventType
): Promise<{ summary: string; id: string }> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Live simulation is disabled in production.");
  }

  if (type === "message") {
    const pick = DEMO_CUSTOMERS[Math.floor(Math.random() * DEMO_CUSTOMERS.length)];
    const msg = await prisma.contactMessage.create({
      data: {
        fullName: pick.name,
        email: pick.email,
        phone: pick.phone,
        subject: `Live Sizing / Print Query #${Math.floor(100 + Math.random() * 900)}`,
        message: "Hey team — checking dispatch lead time on 280 GSM oversized tees with back print.",
        status: "UNREAD",
      },
    });
    return { summary: `New support message from ${pick.name}`, id: msg.id };
  }

  const products = await prisma.product.findMany({
    where: { isPublished: true },
    include: { variants: { where: { stock: { gt: 0 }, isActive: true } }, images: true },
    take: 6,
  });
  const pick = DEMO_CUSTOMERS[Math.floor(Math.random() * DEMO_CUSTOMERS.length)];

  if (type === "abandoned_cart" && products.length > 0) {
    const prod = products[Math.floor(Math.random() * products.length)];
    const guestId = `sim-guest-${Date.now()}`;
    const droppedAt = ago({ minutes: 45 });
    const cart = await prisma.cart.create({
      data: {
        guestId,
        items: {
          create: {
            productId: prod.id,
            variantId: prod.variants[0]?.id || null,
            productName: prod.name,
            slug: prod.slug,
            color: prod.variants[0]?.colorName || "Obsidian Black",
            size: prod.variants[0]?.size || "L",
            gsm: 245,
            imageUrl: prod.images[0]?.url || "/images/products/card-surya.jpg",
            quantity: 1,
            price: prod.price,
          },
        },
      },
    });
    await prisma.$executeRaw`UPDATE "Cart" SET "updatedAt" = ${droppedAt} WHERE "id" = ${cart.id}`;
    return { summary: `Simulated abandoned cart (${prod.name})`, id: cart.id };
  }

  const orderNumber = `D19-SIM-${String(Date.now()).slice(-6)}`;

  if (type === "custom_order") {
    const gsm = 280;
    const price = 500;
    const placements = [
      { key: "chest", label: "Chest Print (25 × 10 cm)", amount: 0 },
      { key: "back", label: "Back Print (Any Size)", amount: 150 },
    ];
    const order = await prisma.order.create({
      data: {
        orderNumber,
        guestEmail: pick.email,
        guestName: pick.name,
        guestPhone: pick.phone,
        loginMethod: "password",
        status: "PROCESSING",
        subtotal: price,
        shippingFee: 0,
        total: price,
        shippingAddress: JSON.stringify({
          fullName: pick.name,
          email: pick.email,
          phone: pick.phone,
          addressLine1: pick.addressLine1,
          city: pick.city,
          state: pick.state,
          postalCode: pick.postalCode,
          country: "India",
        }),
        items: {
          create: {
            productName: "Custom Oversized Tee",
            garmentSlug: "oversized-tee",
            color: "Black",
            size: "L",
            gsm,
            weightLabel: getWeightTierLabel(gsm, "oversized-tee"),
            weightDelta: 0,
            sku: `CUST-TEE-${gsm}`,
            price,
            quantity: 1,
            total: price,
            imageUrl: "/mockups/processed/tee-front-cutout.webp",
            placementBreakdownJson: JSON.stringify(placements),
            priceSnapshotJson: JSON.stringify({
              garmentSlug: "oversized-tee",
              gsm,
              weightLabel: getWeightTierLabel(gsm, "oversized-tee"),
              weightDelta: 0,
              placements,
              unitPrice: price,
            }),
          },
        },
        payment: {
          create: {
            paymentProvider: "razorpay",
            transactionId: `TXN_${orderNumber}`,
            status: "COMPLETED",
            amount: price,
            currency: "INR",
            paymentMethod: "UPI",
          },
        },
        shipment: { create: { carrier: "Bluedart Express", status: "LABEL_CREATED" } },
        events: {
          create: {
            status: "PROCESSING",
            note: `Simulated live Custom Studio order #${orderNumber}`,
            actor: "Live Simulator",
            actorType: "SYSTEM",
          },
        },
      },
    });
    return { summary: `Simulated Custom Order #${orderNumber} (₹${price})`, id: order.id };
  }

  // Default: Ready-stock live order
  const prod = products[Math.floor(Math.random() * products.length)];
  if (!prod) {
    throw new Error("No published products available to simulate an order.");
  }
  const variant = prod.variants[0];
  const price = prod.price;
  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        orderNumber,
        guestEmail: pick.email,
        guestName: pick.name,
        guestPhone: pick.phone,
        loginMethod: "password",
        status: "CONFIRMED",
        subtotal: price,
        shippingFee: price >= 500 ? 0 : 200,
        total: price >= 500 ? price : price + 200,
        shippingAddress: JSON.stringify({
          fullName: pick.name,
          email: pick.email,
          phone: pick.phone,
          addressLine1: pick.addressLine1,
          city: pick.city,
          state: pick.state,
          postalCode: pick.postalCode,
          country: "India",
        }),
        items: {
          create: {
            productId: prod.id,
            variantId: variant?.id || null,
            productName: prod.name,
            color: variant?.colorName || "Obsidian Black",
            size: variant?.size || "L",
            gsm: variant?.gsm || 245,
            sku: variant?.sku || prod.sku,
            price,
            quantity: 1,
            total: price,
            imageUrl: prod.images[0]?.url || "/images/products/card-surya.jpg",
          },
        },
        payment: {
          create: {
            paymentProvider: "razorpay",
            transactionId: `TXN_${orderNumber}`,
            status: "COMPLETED",
            amount: price >= 500 ? price : price + 200,
            currency: "INR",
            paymentMethod: "UPI",
          },
        },
        shipment: { create: { carrier: "Bluedart Express", status: "LABEL_CREATED" } },
        events: {
          create: {
            status: "CONFIRMED",
            note: `Simulated live storefront order #${orderNumber}`,
            actor: "Live Simulator",
            actorType: "SYSTEM",
          },
        },
      },
    });

    if (variant) {
      await tx.productVariant.update({
        where: { id: variant.id },
        data: { stock: { decrement: 1 } },
      });
      await tx.stockMovement.create({
        data: {
          referenceId: created.id,
          itemType: "READY_PRODUCT",
          itemId: variant.id,
          itemName: `${prod.name} (${variant.size})`,
          type: "ORDER_DEDUCTION",
          quantity: -1,
          previousStock: variant.stock,
          newStock: variant.stock - 1,
          reason: `Simulated Live Order #${orderNumber}`,
        },
      });
    }
    return created;
  });

  return { summary: `Simulated Order #${orderNumber} (${prod.name})`, id: order.id };
}
