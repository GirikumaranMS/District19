import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding District19 Database...");

  // 1. Admin & Customer Users
  const adminPasswordHash = await bcrypt.hash("district19admin", 10);
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@district19.in" },
    update: {},
    create: {
      name: "District19 Admin",
      email: "admin@district19.in",
      passwordHash: adminPasswordHash,
      phone: "+91 98765 43210",
      role: "SUPER_ADMIN",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
    },
  });

  const demoUserPassword = await bcrypt.hash("district19pass", 10);
  const demoCustomer = await prisma.user.upsert({
    where: { email: "girims2001@gmail.com" },
    update: {},
    create: {
      name: "Girikumaran MS",
      email: "girims2001@gmail.com",
      passwordHash: demoUserPassword,
      phone: "+91 98765 43211",
      role: "CUSTOMER",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80",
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

  console.log(`Created admin user: ${adminUser.email} and demo customer: ${demoCustomer.email}`);

  // 2. Categories
  const categoriesData = [
    {
      name: "Oversized",
      slug: "oversized",
      description: "Relaxed boxy fits with dropped shoulders and heavy GSM drape.",
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 1,
    },
    {
      name: "Graphic Tees",
      slug: "graphic-tees",
      description: "Bold brutalist typography, street codes, and high-density screenprints.",
      image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 2,
    },
    {
      name: "Minimal Tees",
      slug: "minimal-tees",
      description: "Clean aesthetic essentials with subtle tonal micro-branding.",
      image: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 3,
    },
    {
      name: "Limited Drops",
      slug: "limited-drops",
      description: "Numbered batches, raw finishes, and exclusive seasonal capsules. No restocks.",
      image: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 4,
    },
    {
      name: "Regular Fit",
      slug: "regular-fit",
      description: "Classic everyday proportions with structured neckline.",
      image: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&auto=format&fit=crop&q=80",
      isFeatured: false,
      sortOrder: 5,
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
      tagline: "Heavyweight cotton. Timeless cuts. Everyday uniform.",
      bannerImage: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=1600&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 1,
    },
    {
      name: "DISTRICT GRAPHICS",
      slug: "district-graphics",
      description: "Typographic manifestos and urban raw visuals.",
      tagline: "Wear your statement on the asphalt.",
      bannerImage: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1600&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 2,
    },
    {
      name: "CORE 19",
      slug: "core-19",
      description: "District19 signature branding and numbered insignias.",
      tagline: "Authentic urban DNA.",
      bannerImage: "https://images.unsplash.com/photo-1523381294911-8d3cead13475?w=1600&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 3,
    },
    {
      name: "DISTRICT / 01 DROP",
      slug: "district-01-drop",
      description: "Archival drop featuring acid-washed finishes and heavy 260 GSM fabric.",
      tagline: "Strictly limited to 190 pieces worldwide.",
      bannerImage: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&auto=format&fit=crop&q=80",
      isFeatured: true,
      sortOrder: 4,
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

  // 4. Products & Variants Seeding
  const productsData = [
    {
      name: "District19 Heavyweight Oversized Tee",
      slug: "district19-heavyweight-oversized-tee",
      sku: "D19-HW-OVS-01",
      description: "Crafted from ultra-dense 240 GSM combed cotton, this heavyweight oversized tee features a structured boxy silhouette, dropped shoulders, and a thick 1.25\" ribbed collar that maintains its shape wash after wash.",
      shortDescription: "Ultra-heavyweight 240 GSM combed cotton in our signature relaxed boxy fit.",
      material: "100% Combed Heavyweight Ring-Spun Cotton (240 GSM)",
      fit: "Oversized & Relaxed Boxy Silhouette",
      careInstructions: "Machine wash cold inside out. Tumble dry low or hang dry. Do not iron directly on chest detail.",
      price: 1499,
      compareAtPrice: 1999,
      costPrice: 450,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: true,
      isLimitedDrop: false,
      categorySlug: "oversized",
      collectionSlug: "the-essentials",
      tags: "heavyweight,oversized,essential,black,white",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Raw Off-White", hex: "#F7F7F5" },
        { name: "Washed Charcoal", hex: "#222222" },
      ],
      sizes: ["XS", "S", "M", "L", "XL", "XXL"],
      images: [
        { url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop&q=80", viewType: "back", isPrimary: false },
        { url: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=1000&auto=format&fit=crop&q=80", viewType: "detail", isPrimary: false },
        { url: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=1000&auto=format&fit=crop&q=80", viewType: "lifestyle", isPrimary: false },
      ],
    },
    {
      name: "District19 Street Code Graphic Tee",
      slug: "district19-street-code-graphic-tee",
      sku: "D19-GRP-STC-02",
      description: "Featuring high-density screenprinted coordinates and brutalist typography across the back, the Street Code Tee pays homage to metropolitan night districts. Soft silicone wash for an instant lived-in handfeel.",
      shortDescription: "Brutalist rear graphic with coordinate prints on 220 GSM washed jersey.",
      material: "100% Bio-Washed Premium Jersey Cotton (220 GSM)",
      fit: "Relaxed Fit with Tailored Sleeves",
      careInstructions: "Machine wash cold inside out. Do not bleach. Cool iron on reverse.",
      price: 1399,
      compareAtPrice: 1799,
      costPrice: 420,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: false,
      isLimitedDrop: false,
      categorySlug: "graphic-tees",
      collectionSlug: "district-graphics",
      tags: "graphic,streetwear,typography,code",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Concrete Grey", hex: "#5A5A5A" },
      ],
      sizes: ["S", "M", "L", "XL", "XXL"],
      images: [
        { url: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop&q=80", viewType: "back", isPrimary: false },
        { url: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=1000&auto=format&fit=crop&q=80", viewType: "lifestyle", isPrimary: false },
      ],
    },
    {
      name: "District19 Core Minimalist Tee",
      slug: "district19-core-minimalist-tee",
      sku: "D19-MIN-COR-03",
      description: "Minimal noise, maximum presence. The Core Minimalist Tee features our signature rubberized micro-badge on the left chest hem and a clean, seamless silhouette.",
      shortDescription: "Clean luxury essential with subtle tonal rubberized chest branding.",
      material: "100% Organic Pima Cotton (210 GSM)",
      fit: "Modern Regular / Relaxed Fit",
      careInstructions: "Machine wash delicate 30°C. Line dry in shade.",
      price: 999,
      compareAtPrice: 1299,
      costPrice: 300,
      isPublished: true,
      isFeatured: true,
      isNew: false,
      isBestSeller: true,
      isLimitedDrop: false,
      categorySlug: "minimal-tees",
      collectionSlug: "the-essentials",
      tags: "minimal,pima,essential,basic",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Pure White", hex: "#FFFFFF" },
        { name: "Sage Olive", hex: "#4A5340" },
      ],
      sizes: ["XS", "S", "M", "L", "XL", "XXL"],
      images: [
        { url: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop&q=80", viewType: "detail", isPrimary: false },
        { url: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=1000&auto=format&fit=crop&q=80", viewType: "lifestyle", isPrimary: false },
      ],
    },
    {
      name: "District19 19/19 Limited Edition Drop",
      slug: "district19-19-19-limited-edition-drop",
      sku: "D19-LTD-1919-04",
      description: "Strictly limited release. Individually hand-numbered woven tag at the hem. Acid-washed vintage black jersey with 3D puff-printed District19 cyber insignia.",
      shortDescription: "Individually numbered drop on custom acid-wash 260 GSM vintage jersey.",
      material: "100% French Terry Heavyweight Cotton (260 GSM)",
      fit: "Exaggerated Oversized Dropped Silhouette",
      careInstructions: "Dry clean or hand wash cold inside out only.",
      price: 1699,
      compareAtPrice: 2299,
      costPrice: 580,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: false,
      isLimitedDrop: true,
      categorySlug: "limited-drops",
      collectionSlug: "district-01-drop",
      tags: "limited,drop,acidwash,puffprint,exclusive",
      colors: [
        { name: "Acid Vintage Black", hex: "#1C1C1C" },
        { name: "Faded Concrete", hex: "#474747" },
      ],
      sizes: ["S", "M", "L", "XL"],
      images: [
        { url: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop&q=80", viewType: "back", isPrimary: false },
        { url: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=1000&auto=format&fit=crop&q=80", viewType: "lifestyle", isPrimary: false },
      ],
    },
    {
      name: "District19 Signature Monogram Tee",
      slug: "district19-signature-monogram-tee",
      sku: "D19-MON-SIG-05",
      description: "Engineered with subtle tonal District19 repeat monogram jacquard neck rib and clean chest print. Built for effortless daily rotation.",
      shortDescription: "Jacquard collar detailing with signature urban monogram.",
      material: "100% Combed Cotton (230 GSM)",
      fit: "Relaxed Fit",
      careInstructions: "Machine wash cold. Do not tumble dry high.",
      price: 1299,
      compareAtPrice: 1699,
      costPrice: 380,
      isPublished: true,
      isFeatured: false,
      isNew: true,
      isBestSeller: true,
      isLimitedDrop: false,
      categorySlug: "oversized",
      collectionSlug: "core-19",
      tags: "monogram,signature,core",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
        { name: "Off-White", hex: "#F7F7F5" },
      ],
      sizes: ["XS", "S", "M", "L", "XL", "XXL"],
      images: [
        { url: "https://images.unsplash.com/photo-1523381294911-8d3cead13475?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=1000&auto=format&fit=crop&q=80", viewType: "detail", isPrimary: false },
      ],
    },
    {
      name: "District19 Acid Wash Rebel Graphic Tee",
      slug: "district19-acid-wash-rebel-graphic-tee",
      sku: "D19-GRP-REB-06",
      description: "Vintage distressed wash treatment with hand-screened dystopian streetwear graphics on the chest and back.",
      shortDescription: "Custom acid-wash vintage streetwear graphic.",
      material: "100% Ring-Spun Cotton (240 GSM)",
      fit: "Boxy Dropped Fit",
      careInstructions: "Machine wash cold inside out with mild detergent.",
      price: 1499,
      compareAtPrice: 1899,
      costPrice: 460,
      isPublished: true,
      isFeatured: true,
      isNew: false,
      isBestSeller: true,
      isLimitedDrop: false,
      categorySlug: "graphic-tees",
      collectionSlug: "district-graphics",
      tags: "acidwash,graphic,rebel,vintage",
      colors: [
        { name: "Washed Slate", hex: "#2C3539" },
        { name: "Charcoal Black", hex: "#191919" },
      ],
      sizes: ["S", "M", "L", "XL", "XXL"],
      images: [
        { url: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=1000&auto=format&fit=crop&q=80", viewType: "lifestyle", isPrimary: false },
      ],
    },
    {
      name: "District19 Raw Edge Relaxed Tee",
      slug: "district19-raw-edge-relaxed-tee",
      sku: "D19-RAW-EDG-07",
      description: "Deconstructed design with raw edge rolled hems and exposed reverse stitching on the shoulders.",
      shortDescription: "Deconstructed raw hems with relaxed architectural drape.",
      material: "100% Slub Cotton (220 GSM)",
      fit: "Relaxed Fit",
      careInstructions: "Machine wash cold delicate.",
      price: 1199,
      compareAtPrice: 1599,
      costPrice: 350,
      isPublished: true,
      isFeatured: false,
      isNew: true,
      isBestSeller: false,
      isLimitedDrop: false,
      categorySlug: "regular-fit",
      collectionSlug: "the-essentials",
      tags: "rawedge,deconstructed,relaxed",
      colors: [
        { name: "Raw Off-White", hex: "#F7F7F5" },
        { name: "Dust Olive", hex: "#3D4638" },
      ],
      sizes: ["XS", "S", "M", "L", "XL"],
      images: [
        { url: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop&q=80", viewType: "lifestyle", isPrimary: false },
      ],
    },
    {
      name: "District19 Cyber Blueprint Tee",
      slug: "district19-cyber-blueprint-tee",
      sku: "D19-GRP-CYB-08",
      description: "Technical schematics and schematic lineart in reflective silver ink on obsidian black heavyweight cotton.",
      shortDescription: "Reflective technical schematic print on heavyweight jersey.",
      material: "100% Combed Cotton (250 GSM)",
      fit: "Oversized Streetwear Silhouette",
      careInstructions: "Machine wash cold inside out. Hang dry only.",
      price: 1599,
      compareAtPrice: 2099,
      costPrice: 500,
      isPublished: true,
      isFeatured: true,
      isNew: true,
      isBestSeller: false,
      isLimitedDrop: true,
      categorySlug: "limited-drops",
      collectionSlug: "district-01-drop",
      tags: "reflective,cyber,blueprint,limited",
      colors: [
        { name: "Obsidian Black", hex: "#0A0A0A" },
      ],
      sizes: ["S", "M", "L", "XL", "XXL"],
      images: [
        { url: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1000&auto=format&fit=crop&q=80", viewType: "front", isPrimary: true },
        { url: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=1000&auto=format&fit=crop&q=80", viewType: "detail", isPrimary: false },
      ],
    },
  ];

  for (const item of productsData) {
    const category = categories[item.categorySlug];
    const collection = collections[item.collectionSlug];

    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        sku: item.sku,
        description: item.description,
        shortDescription: item.shortDescription,
        material: item.material,
        fit: item.fit,
        careInstructions: item.careInstructions,
        price: item.price,
        compareAtPrice: item.compareAtPrice,
        costPrice: item.costPrice,
        isPublished: item.isPublished,
        isFeatured: item.isFeatured,
        isNew: item.isNew,
        isBestSeller: item.isBestSeller,
        isLimitedDrop: item.isLimitedDrop,
        categoryId: category?.id,
        collectionId: collection?.id,
        tags: item.tags,
      },
      create: {
        name: item.name,
        slug: item.slug,
        sku: item.sku,
        description: item.description,
        shortDescription: item.shortDescription,
        material: item.material,
        fit: item.fit,
        careInstructions: item.careInstructions,
        price: item.price,
        compareAtPrice: item.compareAtPrice,
        costPrice: item.costPrice,
        isPublished: item.isPublished,
        isFeatured: item.isFeatured,
        isNew: item.isNew,
        isBestSeller: item.isBestSeller,
        isLimitedDrop: item.isLimitedDrop,
        categoryId: category?.id,
        collectionId: collection?.id,
        tags: item.tags,
      },
    });

    // Clear and insert images
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    for (let i = 0; i < item.images.length; i++) {
      const img = item.images[i];
      await prisma.productImage.create({
        data: {
          productId: product.id,
          url: img.url,
          alt: `${item.name} - ${img.viewType}`,
          viewType: img.viewType,
          sortOrder: i,
          isPrimary: img.isPrimary,
        },
      });
    }

    // Clear and insert variants
    await prisma.productVariant.deleteMany({ where: { productId: product.id } });
    for (const color of item.colors) {
      for (const size of item.sizes) {
        const variantSku = `${product.sku}-${color.name.substring(0, 3).toUpperCase()}-${size}`;
        await prisma.productVariant.create({
          data: {
            productId: product.id,
            sku: variantSku,
            colorName: color.name,
            colorHex: color.hex,
            size: size,
            price: item.price,
            compareAtPrice: item.compareAtPrice,
            stock: Math.floor(20 + Math.random() * 80),
            reservedStock: 2,
            isActive: true,
          },
        });
      }
    }

    // Add realistic verified reviews
    await prisma.review.deleteMany({ where: { productId: product.id } });
    await prisma.review.createMany({
      data: [
        {
          productId: product.id,
          userName: "Aarav Sharma",
          userEmail: "aarav@example.com",
          rating: 5,
          title: "Incredible fabric weight and drape",
          comment: "Honestly blown away by the collar thickness and structure. Usually oversized tees droop after 1 wash, but District19 holds up like high-end designer streetwear.",
          isVerifiedPurchase: true,
          isApproved: true,
        },
        {
          productId: product.id,
          userName: "Rohan V.",
          userEmail: "rohan@example.com",
          rating: 5,
          title: "The best boxy fit in India",
          comment: "Fit is 10/10. Ordered size L (I'm 6'1\"), fits perfectly dropped at the shoulders without looking sloppy.",
          isVerifiedPurchase: true,
          isApproved: true,
        },
        {
          productId: product.id,
          userName: "Kavya M.",
          userEmail: "kavya@example.com",
          rating: 4,
          title: "Heavy and premium",
          comment: "Fabric is definitely 240 GSM heavy. Worth every rupee.",
          isVerifiedPurchase: true,
          isApproved: true,
        },
      ],
    });
  }

  // 5. Coupons
  const couponsData = [
    {
      code: "WELCOME10",
      description: "10% off on your first District19 order",
      discountType: "PERCENTAGE",
      discountValue: 10,
      minOrderAmount: 499,
      maxDiscountAmount: 500,
      usageLimit: 5000,
      isActive: true,
    },
    {
      code: "DISTRICT20",
      description: "Flat ₹200 off on orders above ₹1,499",
      discountType: "FIXED",
      discountValue: 200,
      minOrderAmount: 1499,
      maxDiscountAmount: 200,
      usageLimit: 1000,
      isActive: true,
    },
    {
      code: "FREESHIP",
      description: "Free express shipping coupon",
      discountType: "FIXED",
      discountValue: 100,
      minOrderAmount: 0,
      isActive: true,
    },
  ];

  for (const c of couponsData) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
  }

  // 6. Announcements
  await prisma.announcement.deleteMany();
  await prisma.announcement.createMany({
    data: [
      {
        text: "FREE EXPRESS SHIPPING ON ALL ORDERS OVER ₹999",
        link: "/shop",
        isActive: true,
        priority: 1,
      },
    ],
  });

  // 7. Homepage CMS Sections
  const cmsSections = [
    {
      sectionKey: "hero",
      title: "WEAR YOUR DISTRICT.",
      subtitle: "DISTRICT19",
      content: "Premium everyday streetwear built for movement, identity, and urban culture. Heavyweight cottons, bold graphics, and relaxed boxy silhouettes.",
      imageUrl: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1800&auto=format&fit=crop&q=85",
      linkUrl: "/shop",
      sortOrder: 1,
      isActive: true,
    },
    {
      sectionKey: "promo_banner",
      title: "YOUR EVERYDAY UNIFORM.",
      subtitle: "HEAVYWEIGHT COTTON. RELAXED SILHOUETTES.",
      content: "Engineered from 240+ GSM ring-spun cotton. Crafted to outlast trends and outwear the streets.",
      imageUrl: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=1600&auto=format&fit=crop&q=85",
      linkUrl: "/collections/the-essentials",
      sortOrder: 2,
      isActive: true,
    },
    {
      sectionKey: "brand_story",
      title: "BUILT FOR YOUR DISTRICT.",
      subtitle: "OUR PHILOSOPHY",
      content: "District19 is built around the idea that what you wear represents where you come from, where you are going, and who you choose to become. We create everyday essentials with a streetwear mindset — clean silhouettes, bold graphics, premium materials, and effortless comfort.",
      imageUrl: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=1200&auto=format&fit=crop&q=85",
      linkUrl: "/about",
      sortOrder: 3,
      isActive: true,
    },
  ];

  for (const s of cmsSections) {
    await prisma.homepageSection.upsert({
      where: { sectionKey: s.sectionKey },
      update: s,
      create: s,
    });
  }

  // 8. Sample Demo Orders
  const sampleProducts = await prisma.product.findMany({
    include: { variants: true, images: true },
    take: 3,
  });

  if (sampleProducts.length > 0) {
    await prisma.order.deleteMany({ where: { guestEmail: "girims2001@gmail.com" } });
    
    const p1 = sampleProducts[0];
    const v1 = p1.variants[0];
    const p2 = sampleProducts[1] || p1;
    const v2 = p2.variants[0] || v1;

    const orderNum1 = "D19-982411-5421";
    const order1 = await prisma.order.upsert({
      where: { orderNumber: orderNum1 },
      update: {},
      create: {
        orderNumber: orderNum1,
        userId: demoCustomer.id,
        guestEmail: "girims2001@gmail.com",
        guestName: "Girikumaran MS",
        guestPhone: "+91 98765 43211",
        status: "DELIVERED",
        subtotal: p1.price + p2.price,
        discount: 200,
        shippingFee: 0,
        tax: 0,
        total: p1.price + p2.price - 200,
        couponCode: "DISTRICT20",
        trackingNumber: "BD984729182IN",
        carrier: "Bluedart Express",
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
              variantId: v1?.id,
              productName: p1.name,
              color: v1?.colorName || "Black",
              size: v1?.size || "L",
              sku: v1?.sku || p1.sku,
              price: p1.price,
              quantity: 1,
              total: p1.price,
              imageUrl: p1.images[0]?.url,
            },
            {
              productId: p2.id,
              variantId: v2?.id,
              productName: p2.name,
              color: v2?.colorName || "Off-White",
              size: v2?.size || "XL",
              sku: v2?.sku || p2.sku,
              price: p2.price,
              quantity: 1,
              total: p2.price,
              imageUrl: p2.images[0]?.url,
            },
          ],
        },
        payment: {
          create: {
            paymentProvider: "mock",
            transactionId: "TXN_D19_887210",
            status: "COMPLETED",
            amount: p1.price + p2.price - 200,
            currency: "INR",
            paymentMethod: "UPI",
          },
        },
        shipment: {
          create: {
            trackingCode: "BD984729182IN",
            carrier: "Bluedart Express",
            status: "DELIVERED",
            shippedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
            deliveredAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          },
        },
      },
    });

    const orderNum2 = "D19-983190-2104";
    await prisma.order.upsert({
      where: { orderNumber: orderNum2 },
      update: {},
      create: {
        orderNumber: orderNum2,
        userId: demoCustomer.id,
        guestEmail: "girims2001@gmail.com",
        guestName: "Girikumaran MS",
        guestPhone: "+91 98765 43211",
        status: "SHIPPED",
        subtotal: p1.price,
        discount: 0,
        shippingFee: 0,
        tax: 0,
        total: p1.price,
        trackingNumber: "BD984992110IN",
        carrier: "Bluedart Express",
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
              variantId: v1?.id,
              productName: p1.name,
              color: v1?.colorName || "Black",
              size: v1?.size || "L",
              sku: v1?.sku || p1.sku,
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
            transactionId: "TXN_D19_992102",
            status: "COMPLETED",
            amount: p1.price,
            currency: "INR",
            paymentMethod: "CARD",
          },
        },
        shipment: {
          create: {
            trackingCode: "BD984992110IN",
            carrier: "Bluedart Express",
            status: "IN_TRANSIT",
            shippedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          },
        },
      },
    });

    console.log(`Created sample seeded orders: ${orderNum1}, ${orderNum2}`);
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
