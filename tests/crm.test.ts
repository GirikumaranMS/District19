import { describe, it, expect, beforeAll, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { createAdminSession } from "@/lib/auth/admin-auth";
import {
  GET as crmCustomersGet,
  POST as crmCustomersPost,
} from "@/app/api/admin/crm/customers/route";
import { PUT as crmRulesPut } from "@/app/api/admin/crm/rules/route";
import {
  GET as crmCustomerDetailGet,
  PATCH as crmCustomerDetailPatch,
} from "@/app/api/admin/crm/customers/[id]/route";
import { POST as crmNotesPost } from "@/app/api/admin/crm/customers/[id]/notes/route";
import { POST as crmActionsPost } from "@/app/api/admin/crm/customers/[id]/actions/route";
import {
  GET as crmFollowUpsGet,
  POST as crmFollowUpsPost,
  PATCH as crmFollowUpsPatch,
} from "@/app/api/admin/crm/follow-ups/route";
import { GET as analyticsGet } from "@/app/api/admin/analytics/route";
import { saveCrmSegmentRules, DEFAULT_CRM_SEGMENT_RULES } from "@/lib/crm/segments";

describe("Phase 4 CRM: Segments, Editable Rules, Customer Profiles, Follow-ups & Opt-In Guard", () => {
  const unique = Date.now();
  const adminEmail = `crm-admin-${unique}@district19.in`;
  const customerEmail = `crm-buyer-${unique}@district19.in`;
  const createdUserIds: string[] = [];

  let adminUser: any;
  let customerUser: any;
  let adminCookie = "";
  let customerCookie = "";
  let createdFollowUpId = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("CrmTest#2027!", 10);
    adminUser = await prisma.adminUser.create({
      data: {
        name: "CRM Admin",
        email: adminEmail,
        passwordHash: hash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });
    customerUser = await prisma.user.create({
      data: {
        name: "Asha Buyer",
        email: customerEmail,
        phone: "+919445377955",
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
        marketingOptIn: false,
      },
    });
    createdUserIds.push(customerUser.id);

    const aSess = await createAdminSession({ adminUser });
    const cSess = await createAuthenticatedSession({ user: customerUser });
    adminCookie = `d19_admin_token=${aSess.token}`;
    customerCookie = `d19_token=${cSess.token}`;

    // Create two recent orders totaling ₹12,500 so customer qualifies as Repeat or VIP based on rules
    await prisma.order.create({
      data: {
        orderNumber: `CRM-ORD-1-${unique}`,
        userId: customerUser.id,
        guestName: customerUser.name,
        guestEmail: customerUser.email,
        subtotal: 6500,
        shippingFee: 0,
        total: 6500,
        status: "DELIVERED",
        shippingAddress: "19 District Ave, Chennai",
        shippingCity: "Chennai",
        shippingState: "Tamil Nadu",
        shippingPincode: "600001",
      },
    });
    await prisma.order.create({
      data: {
        orderNumber: `CRM-ORD-2-${unique}`,
        userId: customerUser.id,
        guestName: customerUser.name,
        guestEmail: customerUser.email,
        subtotal: 6000,
        shippingFee: 0,
        total: 6000,
        status: "DELIVERED",
        shippingAddress: "19 District Ave, Chennai",
        shippingCity: "Chennai",
        shippingState: "Tamil Nadu",
        shippingPincode: "600001",
      },
    });
  }, 25000);

  afterAll(async () => {
    await saveCrmSegmentRules(DEFAULT_CRM_SEGMENT_RULES).catch(() => {});
    if (createdFollowUpId) {
      await prisma.customerFollowUp.delete({ where: { id: createdFollowUpId } }).catch(() => {});
    }
    await prisma.order.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
    await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {});
    if (adminUser?.id) {
      await prisma.adminSession.deleteMany({ where: { adminUserId: adminUser.id } }).catch(() => {});
      await prisma.adminUser.deleteMany({ where: { id: adminUser.id } }).catch(() => {});
    }
  }, 25000);

  it("restricts CRM routes to admin roles (401/403 for customers)", async () => {
    const res = await crmCustomersGet(
      new Request("http://localhost:3000/api/admin/crm/customers", {
        headers: { cookie: customerCookie },
      })
    );
    expect([401, 403]).toContain(res.status);
  });

  it("evaluates segments cleanly and updates counts when rules are edited", async () => {
    // Default vipMinSpent = 10000 -> customer with 12500 is VIP
    const res1 = await crmCustomersGet(
      new Request(`http://localhost:3000/api/admin/crm/customers?search=${encodeURIComponent(customerEmail)}`, {
        headers: { cookie: adminCookie },
      })
    );
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    const row1 = data1.customers.find((c: any) => c.id === customerUser.id);
    expect(row1?.segment).toBe("VIP");

    // Raise vipMinSpent to 25000 -> same customer now becomes REPEAT (2 orders >= repeatMinOrders 2)
    const rulesRes = await crmRulesPut(
      new Request("http://localhost:3000/api/admin/crm/rules", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          cookie: adminCookie,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          vipMinSpent: 25000,
          vipMinOrders: 5,
          repeatMinOrders: 2,
          inactiveDays: 90,
        }),
      })
    );
    expect(rulesRes.status).toBe(200);

    const res2 = await crmCustomersGet(
      new Request(`http://localhost:3000/api/admin/crm/customers?search=${encodeURIComponent(customerEmail)}`, {
        headers: { cookie: adminCookie },
      })
    );
    const data2 = await res2.json();
    const row2 = data2.customers.find((c: any) => c.id === customerUser.id);
    expect(row2?.segment).toBe("REPEAT");
  });

  it("enforces marketing opt-in strictly, saves notes/follow-ups, and reflects due follow-ups on dashboard analytics", async () => {
    // 1. Marketing action blocked (403 MARKETING_OPT_OUT) when marketingOptIn is false
    const blockedRes = await crmActionsPost(
      new Request(`http://localhost:3000/api/admin/crm/customers/${customerUser.id}/actions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: adminCookie,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          channel: "WHATSAPP",
          isMarketing: true,
          message: "New graphic drop just landed!",
        }),
      }),
      { params: Promise.resolve({ id: customerUser.id }) }
    );
    expect(blockedRes.status).toBe(403);
    const blockedData = await blockedRes.json();
    expect(blockedData.code).toBe("MARKETING_OPT_OUT");

    // 2. Toggle opt-in ON -> WhatsApp action succeeds and logs communication
    const patchRes = await crmCustomerDetailPatch(
      new Request(`http://localhost:3000/api/admin/crm/customers/${customerUser.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: adminCookie,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({ marketingOptIn: true }),
      }),
      { params: Promise.resolve({ id: customerUser.id }) }
    );
    expect(patchRes.status).toBe(200);

    const okActionRes = await crmActionsPost(
      new Request(`http://localhost:3000/api/admin/crm/customers/${customerUser.id}/actions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: adminCookie,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          channel: "WHATSAPP",
          isMarketing: true,
          message: "Check out our new drop!",
        }),
      }),
      { params: Promise.resolve({ id: customerUser.id }) }
    );
    expect(okActionRes.status).toBe(201);
    const okActionData = await okActionRes.json();
    expect(okActionData.whatsappUrl).toContain("wa.me");

    // 3. Add Note + Follow-up due today
    const noteRes = await crmNotesPost(
      new Request(`http://localhost:3000/api/admin/crm/customers/${customerUser.id}/notes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: adminCookie,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({ body: "Prefers 240 GSM oversized tees" }),
      }),
      { params: Promise.resolve({ id: customerUser.id }) }
    );
    expect(noteRes.status).toBe(201);

    const followRes = await crmFollowUpsPost(
      new Request("http://localhost:3000/api/admin/crm/follow-ups", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: adminCookie,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          userId: customerUser.id,
          customerName: customerUser.name,
          customerEmail: customerUser.email,
          title: "Send restock alert",
          dueDate: new Date().toISOString(),
          assigneeName: "Admin",
        }),
      })
    );
    expect(followRes.status).toBe(201);
    const followData = await followRes.json();
    createdFollowUpId = followData.followUp.id;

    // 4. Dashboard analytics reflects dueFollowUpsCount >= 1
    const dashRes = await analyticsGet(
      new Request("http://localhost:3000/api/admin/analytics", {
        headers: { cookie: adminCookie },
      })
    );
    expect(dashRes.status).toBe(200);
    const dashData = await dashRes.json();
    expect(dashData.metrics.dueFollowUpsCount).toBeGreaterThanOrEqual(1);

    // 5. Full profile timeline & follow-up done transition
    const detailRes = await crmCustomerDetailGet(
      new Request(`http://localhost:3000/api/admin/crm/customers/${customerUser.id}`, {
        headers: { cookie: adminCookie },
      }),
      { params: Promise.resolve({ id: customerUser.id }) }
    );
    expect(detailRes.status).toBe(200);
    const detail = await detailRes.json();
    expect(detail.orders.length).toBe(2);
    expect(detail.notes.length).toBeGreaterThanOrEqual(1);
    expect(detail.timeline.length).toBeGreaterThanOrEqual(4);

    const doneRes = await crmFollowUpsPatch(
      new Request("http://localhost:3000/api/admin/crm/follow-ups", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: adminCookie,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({ id: createdFollowUpId, status: "DONE" }),
      })
    );
    expect(doneRes.status).toBe(200);

    const followList = await crmFollowUpsGet(
      new Request("http://localhost:3000/api/admin/crm/follow-ups?status=DONE", {
        headers: { cookie: adminCookie },
      })
    );
    const followListData = await followList.json();
    expect(followListData.followUps.some((f: any) => f.id === createdFollowUpId)).toBe(true);
  });

  it("can create a new CRM customer cleanly", async () => {
    const newEmail = `crm-new-${unique}@district19.in`;
    const createRes = await crmCustomersPost(
      new Request("http://localhost:3000/api/admin/crm/customers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: adminCookie,
          "x-district19-client": "admin",
        },
        body: JSON.stringify({
          name: "Vikram S.",
          email: newEmail,
          phone: "+919876543210",
          city: "Bengaluru",
          state: "Karnataka",
          marketingOptIn: true,
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdData = await createRes.json();
    createdUserIds.push(createdData.customer.id);
  });
});
