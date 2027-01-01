import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { createAdminSession } from "@/lib/auth/admin-auth";
import {
  resolveLocationShippingQuote,
  getDefaultShippingConfig,
  updateDefaultShippingConfig,
} from "@/lib/shipping/location-rates";
import { POST as checkoutPost } from "@/app/api/checkout/route";
import { POST as shippingQuotePost } from "@/app/api/shipping/quote/route";
import { POST as adminCsvPost, GET as adminCsvGet } from "@/app/api/admin/shipping/locations/csv/route";

describe("India Location-Based Shipping Rules, Validation & Immutability", () => {
  const ts = Date.now();
  let stateRow: any;
  let districtRow: any;
  let cityRow: any;
  let pincodeRow: any;
  let secondDistrict: any;
  let secondCity: any;
  let secondPincode: any;

  let customerUser: any;
  let adminUser: any;
  let product: any;
  let variant: any;
  let customerCookie = "";
  let adminCookie = "";
  let originalDefaults: any;

  beforeAll(async () => {
    originalDefaults = await getDefaultShippingConfig();

    const custHash = await bcrypt.hash("ShipTest#2027!", 10);
    customerUser = await prisma.user.create({
      data: {
        name: "Ship Test Customer",
        email: `ship-cust-${ts}@district19.in`,
        passwordHash: custHash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });
    const adminHash = await bcrypt.hash("AdminShip#2027!", 10);
    adminUser = await prisma.adminUser.create({
      data: {
        name: "Ship Test Admin",
        email: `ship-admin-${ts}@district19.in`,
        passwordHash: adminHash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });

    const custSess = await createAuthenticatedSession({ user: customerUser });
    const adminSess = await createAdminSession({ adminUser });
    customerCookie = `d19_token=${custSess.token}`;
    adminCookie = `d19_admin_token=${adminSess.token}`;

    product = await prisma.product.create({
      data: {
        name: "Shipping Rate Test Tee",
        slug: `ship-rate-tee-${ts}`,
        sku: `SRT-${ts}`,
        description: "Test product for location shipping tests",
        price: 500,
        isPublished: true,
        variants: {
          create: {
            sku: `SRT-BLK-L-${ts}`,
            colorName: "Obsidian Black",
            colorHex: "#111111",
            size: "L",
            price: 500,
            stock: 10,
          },
        },
      },
      include: { variants: true },
    });
    variant = product.variants[0];

    stateRow = await prisma.indiaState.create({
      data: {
        name: `Test Pradesh ${ts}`,
        slug: `test-pradesh-${ts}`,
        type: "STATE",
        isActive: true,
        serviceable: null,
        shippingCharge: null,
        freeShippingMinOrder: null,
      },
    });

    districtRow = await prisma.indiaDistrict.create({
      data: {
        stateId: stateRow.id,
        name: `Alpha District ${ts}`,
        slug: `alpha-district-${ts}`,
        isActive: true,
      },
    });

    secondDistrict = await prisma.indiaDistrict.create({
      data: {
        stateId: stateRow.id,
        name: `Beta District ${ts}`,
        slug: `beta-district-${ts}`,
        isActive: true,
      },
    });

    cityRow = await prisma.indiaCity.create({
      data: {
        stateId: stateRow.id,
        districtId: districtRow.id,
        name: `Alpha City ${ts}`,
        slug: `alpha-city-${ts}`,
        isMajorCity: true,
        isActive: true,
      },
    });

    secondCity = await prisma.indiaCity.create({
      data: {
        stateId: stateRow.id,
        districtId: secondDistrict.id,
        name: `Beta City ${ts}`,
        slug: `beta-city-${ts}`,
        isActive: true,
      },
    });

    const testPin1 = String(900000 + (ts % 89999));
    const testPin2 = String(910000 + (ts % 79999));

    pincodeRow = await prisma.indiaPincode.create({
      data: {
        code: testPin1,
        primaryStateId: stateRow.id,
        primaryDistrictId: districtRow.id,
        primaryCityId: cityRow.id,
        isActive: true,
      },
    });

    secondPincode = await prisma.indiaPincode.create({
      data: {
        code: testPin2,
        primaryStateId: stateRow.id,
        primaryDistrictId: secondDistrict.id,
        primaryCityId: secondCity.id,
        isActive: true,
      },
    });

    await prisma.indiaPincodeLocality.createMany({
      data: [
        {
          pincodeId: pincodeRow.id,
          stateId: stateRow.id,
          districtId: districtRow.id,
          cityId: cityRow.id,
        },
        {
          pincodeId: secondPincode.id,
          stateId: stateRow.id,
          districtId: secondDistrict.id,
          cityId: secondCity.id,
        },
      ],
    });

    // Clear default free-shipping threshold during rate priority tests so base rates apply
    await updateDefaultShippingConfig({
      defaultShippingCharge: 200,
      defaultFreeShippingMinOrder: null,
      defaultServiceable: true,
    });
  }, 30000);

  afterAll(async () => {
    await updateDefaultShippingConfig(originalDefaults).catch(() => {});
    if (pincodeRow?.id) await prisma.indiaPincode.delete({ where: { id: pincodeRow.id } }).catch(() => {});
    if (secondPincode?.id) await prisma.indiaPincode.delete({ where: { id: secondPincode.id } }).catch(() => {});
    if (stateRow?.id) await prisma.indiaState.delete({ where: { id: stateRow.id } }).catch(() => {});
    if (product?.id) {
      await prisma.orderItem.deleteMany({ where: { productId: product.id } }).catch(() => {});
      await prisma.product.delete({ where: { id: product.id } }).catch(() => {});
    }
    if (customerUser?.id) {
      await prisma.order.deleteMany({ where: { userId: customerUser.id } }).catch(() => {});
      await prisma.user.delete({ where: { id: customerUser.id } }).catch(() => {});
    }
    if (adminUser?.id) {
      await prisma.adminSession.deleteMany({ where: { adminUserId: adminUser.id } }).catch(() => {});
      await prisma.adminUser.delete({ where: { id: adminUser.id } }).catch(() => {});
    }
    vi.restoreAllMocks();
  }, 30000);

  it("applies exact priority order: pincode > district > state > default", async () => {
    // 1. Default rate (₹200)
    const qDefault = await resolveLocationShippingQuote({
      state: stateRow.name,
      district: districtRow.name,
      city: cityRow.name,
      pincode: pincodeRow.code,
      subtotal: 500,
    });
    expect(qDefault.ok).toBe(true);
    expect(qDefault.ruleSource).toBe("default");
    expect(qDefault.shippingFee).toBe(200);

    // 2. State override beats Default (₹120)
    await prisma.indiaState.update({
      where: { id: stateRow.id },
      data: { shippingCharge: 120 },
    });
    const qState = await resolveLocationShippingQuote({
      state: stateRow.name,
      district: districtRow.name,
      city: cityRow.name,
      pincode: pincodeRow.code,
      subtotal: 500,
    });
    expect(qState.ruleSource).toBe("state");
    expect(qState.shippingFee).toBe(120);

    // 3. District override beats State (₹80)
    await prisma.indiaDistrict.update({
      where: { id: districtRow.id },
      data: { shippingCharge: 80 },
    });
    const qDistrict = await resolveLocationShippingQuote({
      state: stateRow.name,
      district: districtRow.name,
      city: cityRow.name,
      pincode: pincodeRow.code,
      subtotal: 500,
    });
    expect(qDistrict.ruleSource).toBe("district");
    expect(qDistrict.shippingFee).toBe(80);

    // 4. Pincode override beats District, State, and Default (₹40)
    await prisma.indiaPincode.update({
      where: { id: pincodeRow.id },
      data: { shippingCharge: 40 },
    });
    const qPincode = await resolveLocationShippingQuote({
      state: stateRow.name,
      district: districtRow.name,
      city: cityRow.name,
      pincode: pincodeRow.code,
      subtotal: 500,
    });
    expect(qPincode.ruleSource).toBe("pincode");
    expect(qPincode.shippingFee).toBe(40);
  });

  it("rejects invalid PIN codes, unknown PIN codes, and mismatched State/District/City", async () => {
    const invalidFormat = await resolveLocationShippingQuote({
      state: stateRow.name,
      district: districtRow.name,
      city: cityRow.name,
      pincode: "01234",
      subtotal: 500,
    });
    expect(invalidFormat.ok).toBe(false);
    expect(invalidFormat.code).toBe("INVALID_PINCODE");

    const notFound = await resolveLocationShippingQuote({
      state: stateRow.name,
      district: districtRow.name,
      city: cityRow.name,
      pincode: "999998",
      subtotal: 500,
    });
    expect(notFound.ok).toBe(false);
    expect(notFound.code).toBe("PINCODE_NOT_FOUND");

    // Pincode belongs to Alpha District, user selects Beta District
    const districtMismatch = await resolveLocationShippingQuote({
      state: stateRow.name,
      district: secondDistrict.name,
      city: cityRow.name,
      pincode: pincodeRow.code,
      subtotal: 500,
    });
    expect(districtMismatch.ok).toBe(false);
    expect(districtMismatch.code).toBe("PINCODE_DISTRICT_MISMATCH");

    // Pincode belongs to Alpha City, user selects Beta City
    const cityMismatch = await resolveLocationShippingQuote({
      state: stateRow.name,
      district: districtRow.name,
      city: secondCity.name,
      pincode: pincodeRow.code,
      subtotal: 500,
    });
    expect(cityMismatch.ok).toBe(false);
    expect(cityMismatch.code).toBe("PINCODE_CITY_MISMATCH");
  });

  it("blocks unserviceable locations on quote and checkout endpoints and isolates old orders from later rate edits", async () => {
    // Mark second pincode unserviceable
    await prisma.indiaPincode.update({
      where: { id: secondPincode.id },
      data: { serviceable: false },
    });

    const quoteRes = await shippingQuotePost(
      new Request("http://localhost:3000/api/shipping/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: stateRow.name,
          district: secondDistrict.name,
          city: secondCity.name,
          pincode: secondPincode.code,
          subtotal: 500,
        }),
      })
    );
    expect(quoteRes.status).toBe(422);
    const quoteData = await quoteRes.json();
    expect(quoteData.code).toBe("LOCATION_UNSERVICEABLE");

    // Attempt checkout to unserviceable location (mock Cashfree env configured)
    vi.stubEnv("CASHFREE_APP_ID", "cf_app_test_loc");
    vi.stubEnv("CASHFREE_SECRET_KEY", "cf_sec_test_loc");
    vi.stubEnv("CASHFREE_BASE", "https://sandbox.cashfree.com/pg");

    const blockedCheckout = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: customerCookie,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: [{ productId: product.id, variantId: variant.id, quantity: 1 }],
          paymentMethod: "UPI",
          shippingAddress: {
            fullName: "Ship Test Customer",
            email: customerUser.email,
            phone: "9445377955",
            addressLine1: "19 Street",
            state: stateRow.name,
            district: secondDistrict.name,
            city: secondCity.name,
            postalCode: secondPincode.code,
            country: "India",
            shippingMethod: "standard",
          },
        }),
      })
    );
    expect(blockedCheckout.status).toBe(422);
    const blockedJson = await blockedCheckout.json();
    expect(blockedJson.code).toBe("LOCATION_UNSERVICEABLE");

    // Verify customer cannot access Admin CSV endpoints
    const forbiddenCsv = await adminCsvGet(
      new Request("http://localhost:3000/api/admin/shipping/locations/csv?scope=rates", {
        headers: { Cookie: customerCookie },
      })
    );
    expect([401, 403]).toContain(forbiddenCsv.status);

    // Admin CSV dry-run & validation report catches bad rows and imports good rows
    const csvRes = await adminCsvPost(
      new Request("http://localhost:3000/api/admin/shipping/locations/csv", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          dryRun: false,
          csvText: [
            "type,state,district,pincode,isActive,serviceable,shippingCharge,freeShippingMinOrder",
            `pincode,${stateRow.name},${districtRow.name},${pincodeRow.code},true,true,65,1200`,
            "pincode,InvalidState,,123,true,true,50,",
          ].join("\n"),
        }),
      })
    );
    expect(csvRes.status).toBe(200);
    const csvJson = await csvRes.json();
    expect(csvJson.appliedCount).toBe(1);
    expect(csvJson.errors.length).toBe(1);
    expect(csvJson.errors[0].row).toBe(3);

    // Confirm updated pincode rule applies immediately
    const updatedQuote = await resolveLocationShippingQuote({
      state: stateRow.name,
      district: districtRow.name,
      city: cityRow.name,
      pincode: pincodeRow.code,
      subtotal: 500,
    });
    expect(updatedQuote.shippingFee).toBe(65);
    expect(updatedQuote.freeShippingMinOrder).toBe(1200);

    // Simulate checkout order creation and confirm old order retains ₹65 even after pincode rate changes to ₹250
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          cf_order_id: 999888777,
          order_id: "D19-TEST-LOC",
          payment_session_id: "session_test_loc",
          order_status: "ACTIVE",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const okCheckout = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: customerCookie,
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          items: [{ productId: product.id, variantId: variant.id, quantity: 1 }],
          clientTotal: 565,
          paymentMethod: "UPI",
          shippingAddress: {
            fullName: "Ship Test Customer",
            email: customerUser.email,
            phone: "9445377955",
            addressLine1: "19 Street",
            state: stateRow.name,
            district: districtRow.name,
            city: cityRow.name,
            postalCode: pincodeRow.code,
            country: "India",
            shippingMethod: "standard",
          },
        }),
      })
    );
    expect(okCheckout.status).toBe(200);
    fetchSpy.mockRestore();

    const savedOrder = await prisma.order.findFirst({
      where: { userId: customerUser.id },
      orderBy: { createdAt: "desc" },
    });
    expect(savedOrder?.shippingFee).toBe(65);
    expect(savedOrder?.shippingPincode).toBe(pincodeRow.code);
    expect(savedOrder?.shippingRuleSource).toBe("pincode");

    // Mutate pincode rate later -> old order shippingFee stays 65
    await prisma.indiaPincode.update({
      where: { id: pincodeRow.id },
      data: { shippingCharge: 250 },
    });
    const reReadOrder = await prisma.order.findUnique({ where: { id: savedOrder!.id } });
    expect(reReadOrder?.shippingFee).toBe(65);
    expect(reReadOrder?.total).toBe(565);
  }, 25000);
});
