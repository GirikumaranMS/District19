import { describe, it, expect, beforeAll, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { createAdminSession } from "@/lib/auth/admin-auth";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { GET as publicFaqsGet } from "@/app/api/faqs/route";
import {
  GET as adminFaqsGet,
  POST as adminFaqsPost,
  PATCH as adminFaqsPatch,
  DELETE as adminFaqsDelete,
} from "@/app/api/admin/faqs/route";
import { GET as publicLookbookGet } from "@/app/api/lookbook/route";
import {
  GET as adminLookbookGet,
  POST as adminLookbookPost,
  PATCH as adminLookbookPatch,
  DELETE as adminLookbookDelete,
} from "@/app/api/admin/lookbook/route";
import {
  GET as adminCatsGet,
  POST as adminCatsPost,
  PATCH as adminCatsPatch,
  DELETE as adminCatsDelete,
} from "@/app/api/admin/categories/route";
import {
  GET as adminColsGet,
  POST as adminColsPost,
  PATCH as adminColsPatch,
  DELETE as adminColsDelete,
} from "@/app/api/admin/collections/route";
import { POST as stockNotifyPost } from "@/app/api/stock/notify/route";
import {
  GET as adminStockAlertsGet,
  PATCH as adminStockAlertsPatch,
  DELETE as adminStockAlertsDelete,
} from "@/app/api/admin/stock-alerts/route";
import {
  GET as draftsGet,
  POST as draftsPost,
  PATCH as draftsPatch,
  DELETE as draftsDelete,
} from "@/app/api/studio/drafts/route";
import { GET as announcementsGet } from "@/app/api/cms/announcements/route";

describe("Frontend DB Schema & Full CRUD Parity", () => {
  const ts = Date.now();
  const adminEmail = `crud-admin-${ts}@district19.in`;
  const managerEmail = `crud-mgr-${ts}@district19.in`;
  const customerEmail = `crud-cust-${ts}@district19.in`;
  const stockEmail = `crud-stock-${ts}@district19.in`;
  const testIp = "10.99.7.7";

  let adminUser: any;
  let managerUser: any;
  let customerUser: any;
  let adminCookie = "";
  let managerCookie = "";
  let customerCookie = "";

  beforeAll(async () => {
    const hash = await bcrypt.hash("Trusty123!", 10);
    adminUser = await prisma.adminUser.create({
      data: {
        name: "CRUD Admin",
        email: adminEmail,
        passwordHash: hash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });
    managerUser = await prisma.adminUser.create({
      data: {
        name: "CRUD Manager",
        email: managerEmail,
        passwordHash: hash,
        role: "MANAGER",
        status: "ACTIVE",
        isActive: true,
      },
    });
    customerUser = await prisma.user.create({
      data: {
        name: "CRUD Customer",
        email: customerEmail,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });

    const [aSess, mSess, cSess] = await Promise.all([
      createAdminSession({ adminUser }),
      createAdminSession({ adminUser: managerUser }),
      createAuthenticatedSession({ user: customerUser }),
    ]);

    adminCookie = `d19_admin_token=${aSess.token}`;
    managerCookie = `d19_admin_token=${mSess.token}`;
    customerCookie = `d19_token=${cSess.token}`;
  }, 30000);

  afterAll(async () => {
    await prisma.stockAlert.deleteMany({ where: { email: stockEmail } });
    await prisma.newsletterSubscriber.deleteMany({ where: { email: stockEmail } });
    await prisma.studioDraft.deleteMany({ where: { userId: customerUser?.id } });
    if (customerUser?.id) {
      await prisma.session.deleteMany({ where: { userId: customerUser.id } });
      await prisma.user.deleteMany({ where: { id: customerUser.id } });
    }
    const adminIds = [adminUser?.id, managerUser?.id].filter(Boolean);
    if (adminIds.length > 0) {
      await prisma.adminSession.deleteMany({ where: { adminUserId: { in: adminIds } } });
      await prisma.auditLog.deleteMany({ where: { adminActorId: { in: adminIds } } });
      await prisma.adminUser.deleteMany({ where: { id: { in: adminIds } } });
    }
    await prisma.rateLimitAttempt.deleteMany({
      where: {
        key: { in: [`stock-notify:ip:${testIp}`, `stock-notify:email:${stockEmail}`] },
      },
    });
  }, 30000);

  it("supports full CRUD on FAQs & Lookbook restricted to ADMIN and readable publicly", async () => {
    // Manager forbidden on admin CMS FAQs/Lookbook
    const mgrFaq = await adminFaqsGet(
      new Request("http://localhost:3000/api/admin/faqs", { headers: { cookie: managerCookie } })
    );
    expect(mgrFaq.status).toBe(403);

    // Public GET seeds defaults cleanly
    const pubFaqs = await publicFaqsGet(new Request("http://localhost:3000/api/faqs?home=1"));
    expect(pubFaqs.status).toBe(200);
    expect((await pubFaqs.json()).faqs.length).toBeGreaterThan(0);

    // Admin FAQ CREATE -> READ -> UPDATE -> DELETE
    const createdFaqRes = await adminFaqsPost(
      new Request("http://localhost:3000/api/admin/faqs", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin", cookie: adminCookie },
        body: JSON.stringify({
          question: `FAQ Question ${ts}?`,
          answer: "Detailed test FAQ answer.",
          category: "GARMENTS",
          sortOrder: 99,
          showOnHome: true,
        }),
      })
    );
    expect(createdFaqRes.status).toBe(200);
    const faqId = (await createdFaqRes.json()).faq.id;

    const patchFaqRes = await adminFaqsPatch(
      new Request("http://localhost:3000/api/admin/faqs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin", cookie: adminCookie },
        body: JSON.stringify({ id: faqId, answer: "Updated FAQ answer." }),
      })
    );
    expect(patchFaqRes.status).toBe(200);

    const delFaqRes = await adminFaqsDelete(
      new Request(`http://localhost:3000/api/admin/faqs?id=${faqId}`, {
        method: "DELETE",
        headers: { "x-district19-client": "admin", cookie: adminCookie },
      })
    );
    expect(delFaqRes.status).toBe(200);

    // Lookbook CRUD
    const pubLb = await publicLookbookGet();
    expect(pubLb.status).toBe(200);
    const adminLbList = await adminLookbookGet(
      new Request("http://localhost:3000/api/admin/lookbook", { headers: { cookie: adminCookie } })
    );
    expect(adminLbList.status).toBe(200);

    const createdLb = await adminLookbookPost(
      new Request("http://localhost:3000/api/admin/lookbook", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin", cookie: adminCookie },
        body: JSON.stringify({
          title: `Lookbook ${ts}`,
          caption: "260 GSM Bone Tee",
          imageUrl: "/images/lookbook/type-bone.webp",
          href: "/customize",
          layout: "square",
        }),
      })
    );
    expect(createdLb.status).toBe(200);
    const lbId = (await createdLb.json()).item.id;

    const updLb = await adminLookbookPatch(
      new Request("http://localhost:3000/api/admin/lookbook", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin", cookie: adminCookie },
        body: JSON.stringify({ id: lbId, caption: "Updated Bone Tee" }),
      })
    );
    expect(updLb.status).toBe(200);

    const delLb = await adminLookbookDelete(
      new Request(`http://localhost:3000/api/admin/lookbook?id=${lbId}`, {
        method: "DELETE",
        headers: { "x-district19-client": "admin", cookie: adminCookie },
      })
    );
    expect(delLb.status).toBe(200);
  });

  it("supports Manager & Admin CRUD on Categories & Collections", async () => {
    const catList = await adminCatsGet(
      new Request("http://localhost:3000/api/admin/categories", { headers: { cookie: managerCookie } })
    );
    expect(catList.status).toBe(200);

    const createCat = await adminCatsPost(
      new Request("http://localhost:3000/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin", cookie: managerCookie },
        body: JSON.stringify({ name: `Test Category ${ts}` }),
      })
    );
    expect(createCat.status).toBe(200);
    const catId = (await createCat.json()).category.id;

    const updCat = await adminCatsPatch(
      new Request("http://localhost:3000/api/admin/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin", cookie: managerCookie },
        body: JSON.stringify({ id: catId, name: `Test Category Updated ${ts}` }),
      })
    );
    expect(updCat.status).toBe(200);

    const delCat = await adminCatsDelete(
      new Request(`http://localhost:3000/api/admin/categories?id=${catId}`, {
        method: "DELETE",
        headers: { "x-district19-client": "admin", cookie: managerCookie },
      })
    );
    expect(delCat.status).toBe(200);

    const colList = await adminColsGet(
      new Request("http://localhost:3000/api/admin/collections", { headers: { cookie: managerCookie } })
    );
    expect(colList.status).toBe(200);

    const createCol = await adminColsPost(
      new Request("http://localhost:3000/api/admin/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin", cookie: managerCookie },
        body: JSON.stringify({ name: `Test Collection ${ts}`, tagline: "Test Drop" }),
      })
    );
    expect(createCol.status).toBe(200);
    const colId = (await createCol.json()).collection.id;

    const updCol = await adminColsPatch(
      new Request("http://localhost:3000/api/admin/collections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin", cookie: managerCookie },
        body: JSON.stringify({ id: colId, tagline: "Updated Drop" }),
      })
    );
    expect(updCol.status).toBe(200);

    const delCol = await adminColsDelete(
      new Request(`http://localhost:3000/api/admin/collections?id=${colId}`, {
        method: "DELETE",
        headers: { "x-district19-client": "admin", cookie: managerCookie },
      })
    );
    expect(delCol.status).toBe(200);
  });

  it("persists Stock Alerts in StockAlert table, seeds Announcements, and supports full StudioDraft CRUD", async () => {
    const annRes = await announcementsGet(new Request("http://localhost:3000/api/cms/announcements"));
    expect(annRes.status).toBe(200);
    expect((await annRes.json()).announcements.length).toBeGreaterThan(0);

    const notifyRes = await stockNotifyPost(
      new Request("http://localhost:3000/api/stock/notify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
          "x-forwarded-for": testIp,
        },
        body: JSON.stringify({
          garment: "Heavyweight Boxy Tee",
          color: "Obsidian Black",
          size: "XXL",
          email: stockEmail,
        }),
      })
    );
    expect(notifyRes.status).toBe(200);

    const alertsRes = await adminStockAlertsGet(
      new Request("http://localhost:3000/api/admin/stock-alerts", { headers: { cookie: adminCookie } })
    );
    expect(alertsRes.status).toBe(200);
    const createdAlert = (await alertsRes.json()).alerts.find((a: any) => a.email === stockEmail);
    expect(createdAlert).toBeTruthy();

    const updAlert = await adminStockAlertsPatch(
      new Request("http://localhost:3000/api/admin/stock-alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin", cookie: adminCookie },
        body: JSON.stringify({ id: createdAlert.id, status: "NOTIFIED" }),
      })
    );
    expect(updAlert.status).toBe(200);

    const delAlert = await adminStockAlertsDelete(
      new Request(`http://localhost:3000/api/admin/stock-alerts?id=${createdAlert.id}`, {
        method: "DELETE",
        headers: { "x-district19-client": "admin", cookie: adminCookie },
      })
    );
    expect(delAlert.status).toBe(200);

    // StudioDraft Create -> Read -> Update (PATCH) -> Delete
    const draftKey = `test-draft-${ts}`;
    const postDraft = await draftsPost(
      new Request("http://localhost:3000/api/studio/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "web", cookie: customerCookie },
        body: JSON.stringify({ draftKey, garmentSlug: "oversized-tee", colorName: "Black", size: "M", designJson: { prints: [] } }),
      })
    );
    expect(postDraft.status).toBe(200);

    const getDrafts = await draftsGet(
      new Request("http://localhost:3000/api/studio/drafts", { headers: { cookie: customerCookie } })
    );
    expect(getDrafts.status).toBe(200);
    expect((await getDrafts.json()).drafts.some((d: any) => d.draftKey === draftKey)).toBe(true);

    const patchDraft = await draftsPatch(
      new Request("http://localhost:3000/api/studio/drafts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-district19-client": "web", cookie: customerCookie },
        body: JSON.stringify({ draftKey, size: "XL" }),
      })
    );
    expect(patchDraft.status).toBe(200);
    expect((await patchDraft.json()).draft.size).toBe("XL");

    const delDraft = await draftsDelete(
      new Request(`http://localhost:3000/api/studio/drafts?draftKey=${encodeURIComponent(draftKey)}`, {
        method: "DELETE",
        headers: { "x-district19-client": "web", cookie: customerCookie },
      })
    );
    expect(delDraft.status).toBe(200);
  });
});
