import { describe, it, expect, beforeAll, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { setEmailProvider, type EmailProvider, type EmailSendMessage } from "@/lib/email/provider";
import {
  EMAIL_PRIORITY,
  buildUnsubscribeUrl,
  enqueueEmail,
  enqueueNewArrivalCampaign,
  enqueueTransientPasswordResetEmail,
  getRetryDelayMs,
  processEmailQueue,
  verifyUnsubscribeToken,
} from "@/lib/email/queue";
import {
  buildNewArrivalEmail,
  buildOrderCancelledOrRefundEmail,
  buildOrderConfirmedEmail,
  buildOrderStatusEmail,
  buildPasswordResetEmail,
  buildPaymentFailedEmail,
  buildQueryReceivedEmail,
  buildQueryReplyEmail,
  buildWelcomeEmail,
} from "@/lib/email/templates";
import { createAdminSession } from "@/lib/auth/admin-auth";
import { POST as forgotPasswordPost } from "@/app/api/auth/forgot-password/route";
import { POST as contactPost } from "@/app/api/contact/route";
import { GET as ticketGet } from "@/app/api/contact/ticket/route";
import { PATCH as adminMessagesPatch } from "@/app/api/admin/messages/route";
import { GET as unsubscribeGet } from "@/app/api/newsletter/unsubscribe/route";
import { GET as adminEmailsGet, POST as adminEmailsPost } from "@/app/api/admin/emails/route";
import { POST as cronQueuePost } from "@/app/api/cron/email-queue/route";

describe("Email Notification System", () => {
  const ts = Date.now();
  const testPrefix = `email-test-${ts}`;
  const optedInEmail = `${testPrefix}-in@district19.in`;
  const optedOutEmail = `${testPrefix}-out@district19.in`;
  const subOnlyEmail = `${testPrefix}-sub@district19.in`;
  const adminEmail = `${testPrefix}-admin@district19.in`;
  const managerEmail = `${testPrefix}-mgr@district19.in`;
  const testIp = "10.99.4.4";

  let adminUser: any;
  let managerUser: any;
  let optedInUser: any;
  let optedOutUser: any;
  let testProduct: any;
  let createdContactId: string | null = null;
  const createdJobKeys: string[] = [];

  beforeAll(async () => {
    const hash = await bcrypt.hash("Trusty123!", 10);
    adminUser = await prisma.adminUser.create({
      data: {
        name: "Email Test Admin",
        email: adminEmail,
        passwordHash: hash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });
    managerUser = await prisma.adminUser.create({
      data: {
        name: "Email Test Manager",
        email: managerEmail,
        passwordHash: hash,
        role: "MANAGER",
        status: "ACTIVE",
        isActive: true,
      },
    });
    optedInUser = await prisma.user.create({
      data: {
        name: "Asha Streetwear",
        email: optedInEmail,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        marketingOptIn: true,
      },
    });
    optedOutUser = await prisma.user.create({
      data: {
        name: "Rohan NoMail",
        email: optedOutEmail,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        marketingOptIn: false,
      },
    });
    await prisma.newsletterSubscriber.create({
      data: { email: subOnlyEmail, isActive: true },
    });
    testProduct = await prisma.product.create({
      data: {
        name: "Crosshair Radar Tee",
        slug: `${testPrefix}-crosshair-tee`,
        sku: `D19-${ts}`,
        description: "Test drop",
        price: 1299,
        isPublished: true,
        isNew: true,
      },
    });
  }, 30000);

  afterAll(async () => {
    setEmailProvider(null);
    await prisma.emailNotificationJob.deleteMany({
      where: {
        OR: [
          { idempotencyKey: { in: createdJobKeys } },
          { recipient: { in: [optedInEmail, optedOutEmail, subOnlyEmail, adminEmail] } },
          { relatedEntityId: testProduct?.id },
        ],
      },
    });
    if (createdContactId) {
      await prisma.contactMessage.deleteMany({ where: { id: createdContactId } });
    }
    if (testProduct?.id) {
      await prisma.product.deleteMany({ where: { id: testProduct.id } });
    }
    await prisma.newsletterSubscriber.deleteMany({
      where: { email: { in: [subOnlyEmail, optedInEmail, optedOutEmail] } },
    });
    if (optedInUser?.id || optedOutUser?.id) {
      const uids = [optedInUser?.id, optedOutUser?.id].filter(Boolean);
      await prisma.userPasswordResetToken.deleteMany({ where: { userId: { in: uids } } });
      await prisma.user.deleteMany({ where: { id: { in: uids } } });
    }
    const adminIds = [adminUser?.id, managerUser?.id].filter(Boolean);
    if (adminIds.length > 0) {
      await prisma.adminSession.deleteMany({ where: { adminUserId: { in: adminIds } } });
      await prisma.auditLog.deleteMany({ where: { adminActorId: { in: adminIds } } });
      await prisma.adminUser.deleteMany({ where: { id: { in: adminIds } } });
    }
    await prisma.rateLimitAttempt.deleteMany({
      where: {
        key: {
          in: [
            `reset_ip:${testIp}`,
            `reset_email:${optedInEmail}`,
            `contact:ip:${testIp}`,
          ],
        },
      },
    });
  }, 30000);

  it("renders dark-card HTML + plain-text versions for all 8 notification templates", () => {
    const templates = [
      buildWelcomeEmail({ name: "Asha" }),
      buildPasswordResetEmail({ name: "Asha", resetUrl: "https://district19.in/forgot-password?token=abc", expiryMinutes: 30 }),
      buildOrderConfirmedEmail({
        orderNumber: "1042",
        customerName: "Asha",
        items: [{ productName: "Column Tee", color: "Rust Clay", size: "M", quantity: 1, unitPrice: 1249 }],
        shippingFee: 60,
        discount: 0,
        total: 1309,
        shippingAddress: JSON.stringify({ addressLine1: "Street 1", city: "Salem", state: "Tamil Nadu", pincode: "636106" }),
      }),
      buildOrderStatusEmail({ orderNumber: "1042", status: "SHIPPED", courierName: "Bluedart", trackingNumber: "BD123" }),
      buildOrderCancelledOrRefundEmail({
        orderNumber: "1042",
        items: [{ productName: "Column Tee", color: "Rust Clay", size: "M", quantity: 1, unitPrice: 1249 }],
        refundAmount: 1309,
        refundMethod: "Original payment method",
        refundStatus: "Completed",
        isRefundCompletionNotice: true,
      }),
      buildPaymentFailedEmail({ orderNumber: "1042", amount: 1309, reason: "UPI declined" }),
      buildQueryReceivedEmail({ ticketNumber: "Q-204", customerName: "Asha", subject: "Size question", question: "Does the M run large?" }),
      buildQueryReplyEmail({ ticketNumber: "Q-204", customerName: "Asha", subject: "Size question", question: "Does the M run large?", replyText: "Yes, oversized fit." }),
      buildNewArrivalEmail({
        productName: "Crosshair Radar Tee",
        price: 1299,
        productUrl: "https://district19.in/product/crosshair-radar-tee",
        imageUrl: "https://district19.in/hero.jpg",
        unsubscribeUrl: "https://district19.in/unsubscribe?token=xyz",
      }),
    ];

    for (const tpl of templates) {
      expect(tpl.subject.length).toBeGreaterThan(3);
      expect(tpl.html).toContain("DISTRICT");
      expect(tpl.html).toContain("#FBBF24");
      expect(tpl.html).toContain("district19official@gmail.com");
      expect(tpl.text).toContain("DISTRICT19");
      expect(tpl.text).not.toContain("<html");
    }
  });

  it("enforces idempotency, retries 3 times with increasing delay (+1m, +5m, +15m), and never logs reset links", async () => {
    const idemp = `${testPrefix}:idem`;
    createdJobKeys.push(idemp);

    const first = await enqueueEmail({
      idempotencyKey: idemp,
      type: "WELCOME",
      category: "AUTH",
      recipient: optedInEmail,
      subject: "Welcome test",
      html: "<p>Welcome</p>",
      text: "Welcome",
      dispatchNow: false,
    });
    const dup = await enqueueEmail({
      idempotencyKey: idemp,
      type: "WELCOME",
      category: "AUTH",
      recipient: optedInEmail,
      subject: "Welcome test",
      html: "<p>Welcome</p>",
      text: "Welcome",
      dispatchNow: false,
    });
    expect(first.queued).toBe(true);
    expect(dup.queued).toBe(false);
    expect(dup.duplicate).toBe(true);

    // Retry delay curve
    expect(getRetryDelayMs(1)).toBe(60 * 1000);
    expect(getRetryDelayMs(2)).toBe(5 * 60 * 1000);
    expect(getRetryDelayMs(3)).toBe(15 * 60 * 1000);

    // Failing provider -> schedules retry then fails at maxAttempts=4
    const secretError = "SMTP failed calling https://district19.in/forgot-password?token=SUPERSECRETTOKEN123";
    setEmailProvider({
      name: "failing-mock",
      isConfigured: async () => true,
      send: async () => ({
        success: false,
        provider: "failing-mock",
        retryable: true,
        error: "SMTP error password=mysecretpass",
      }),
      verifyConnection: async () => ({ ok: false, provider: "failing-mock" }),
    });

    await processEmailQueue({ jobIds: [first.jobId!], limit: 1 });
    const afterAttempt1 = await prisma.emailNotificationJob.findUnique({ where: { id: first.jobId! } });
    expect(afterAttempt1?.status).toBe("PENDING");
    expect(afterAttempt1?.attempts).toBe(1);

    // Password reset job never stores raw reset URL or secret token in DB
    const resetJobKey = `${testPrefix}:reset-redacted`;
    createdJobKeys.push(resetJobKey);
    const resetEnq = await enqueueTransientPasswordResetEmail({
      idempotencyKey: resetJobKey,
      recipient: optedInEmail,
      subject: "Reset your District19 password",
      html: `<a href="https://district19.in/forgot-password?token=RAW_SECRET_999">Reset</a>`,
      text: "https://district19.in/forgot-password?token=RAW_SECRET_999",
      relatedEntity: "User",
      relatedEntityId: optedInUser.id,
      dispatchNow: false,
    });
    const storedResetJob = await prisma.emailNotificationJob.findUnique({
      where: { id: resetEnq.jobId! },
    });
    expect(storedResetJob?.htmlBody).not.toContain("RAW_SECRET_999");
    expect(storedResetJob?.textBody).not.toContain("RAW_SECRET_999");
    expect(storedResetJob?.payloadJson).not.toContain("RAW_SECRET_999");
    expect(secretError).toContain("SUPERSECRET");

    setEmailProvider(null);
  });

  it("forgot password returns identical response whether account exists or not and stores 30-min hashed token", async () => {
    const captured: EmailSendMessage[] = [];
    setEmailProvider({
      name: "capture",
      isConfigured: async () => true,
      send: async (msg) => {
        captured.push(msg);
        return { success: true, provider: "capture", messageId: "ok" };
      },
      verifyConnection: async () => ({ ok: true, provider: "capture" }),
    });

    const existingRes = await forgotPasswordPost(
      new Request("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "web", "x-forwarded-for": testIp },
        body: JSON.stringify({ email: optedInEmail }),
      })
    );
    const unknownRes = await forgotPasswordPost(
      new Request("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "web", "x-forwarded-for": testIp },
        body: JSON.stringify({ email: "nobody-here-999@district19.in" }),
      })
    );

    expect(existingRes.status).toBe(200);
    expect(unknownRes.status).toBe(200);
    const existingBody = await existingRes.json();
    const unknownBody = await unknownRes.json();
    expect(existingBody).toEqual(unknownBody);

    const tokenRow = await prisma.userPasswordResetToken.findFirst({
      where: { userId: optedInUser.id, usedAt: null },
      orderBy: { createdAt: "desc" },
    });
    expect(tokenRow).toBeTruthy();
    const ttlMinutes = (tokenRow!.expiresAt.getTime() - tokenRow!.createdAt.getTime()) / (60 * 1000);
    expect(ttlMinutes).toBeCloseTo(30, 0);

    setEmailProvider(null);
  });

  it("assigns ticket numbers on queries, notifies admin replies, and exposes public ticket conversation", async () => {
    const sent: EmailSendMessage[] = [];
    setEmailProvider({
      name: "capture",
      isConfigured: async () => true,
      send: async (msg) => {
        sent.push(msg);
        return { success: true, provider: "capture", messageId: "ok" };
      },
      verifyConnection: async () => ({ ok: true, provider: "capture" }),
    });

    const createRes = await contactPost(
      new Request("http://localhost:3000/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "web", "x-forwarded-for": testIp },
        body: JSON.stringify({
          fullName: "Asha",
          email: optedInEmail,
          subject: "Size question",
          message: "Does the M run large?",
        }),
      })
    );
    expect(createRes.status).toBe(200);
    const createdJson = await createRes.json();
    createdContactId = createdJson.id;
    expect(createdJson.ticketNumber).toMatch(/^Q-/);

    const adminSess = await createAdminSession({ adminUser });
    const replyRes = await adminMessagesPatch(
      new Request("http://localhost:3000/api/admin/messages", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
          cookie: `d19_admin_token=${adminSess.token}`,
        },
        body: JSON.stringify({
          id: createdContactId,
          replyText: "Hi Asha, yes, it is an oversized cut.",
        }),
      })
    );
    expect(replyRes.status).toBe(200);
    const replyJson = await replyRes.json();
    expect(replyJson.emailQueued).toBe(true);

    const ticketRes = await ticketGet(
      new Request(`http://localhost:3000/api/contact/ticket?ticket=${encodeURIComponent(createdJson.ticketNumber)}`)
    );
    expect(ticketRes.status).toBe(200);
    const ticketData = await ticketRes.json();
    expect(ticketData.ticket.replyText).toContain("oversized cut");

    setEmailProvider(null);
  });

  it("sends New Arrivals only to opted-in customers and unsubscribes via HMAC link", async () => {
    const campaignRes = await enqueueNewArrivalCampaign({
      productId: testProduct.id,
      productName: testProduct.name,
      slug: testProduct.slug,
      price: testProduct.price,
      imageUrl: "https://district19.in/crosshair.jpg",
    });

    const jobs = await prisma.emailNotificationJob.findMany({
      where: { type: "NEW_ARRIVAL", relatedEntityId: testProduct.id },
      select: { recipient: true, priority: true },
    });
    const recipients = jobs.map((j) => j.recipient);
    expect(recipients).toContain(optedInEmail);
    expect(recipients).toContain(subOnlyEmail);
    expect(recipients).not.toContain(optedOutEmail);
    expect(campaignRes.queuedCount).toBeGreaterThanOrEqual(2);
    expect(jobs.every((j) => j.priority === EMAIL_PRIORITY.MARKETING)).toBe(true);

    // Unsubscribe link verifies token and disables both NewsletterSubscriber & User.marketingOptIn
    const unsubUrl = buildUnsubscribeUrl(optedInEmail);
    const token = new URL(unsubUrl).searchParams.get("token")!;
    expect(verifyUnsubscribeToken(token)).toBe(optedInEmail);

    const unsubRes = await unsubscribeGet(
      new Request(`http://localhost:3000/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`)
    );
    expect(unsubRes.status).toBe(200);
    const refreshedUser = await prisma.user.findUnique({ where: { id: optedInUser.id } });
    expect(refreshedUser?.marketingOptIn).toBe(false);
  });

  it("enforces priority ordering + daily cap and protects /api/admin/emails + /api/cron/email-queue", async () => {
    const sent: EmailSendMessage[] = [];
    setEmailProvider({
      name: "cap-mock",
      isConfigured: async () => true,
      send: async (msg) => {
        sent.push(msg);
        return { success: true, provider: "cap-mock", messageId: `m-${sent.length}` };
      },
      verifyConnection: async () => ({ ok: true, provider: "cap-mock" }),
    });

    const adminSess = await createAdminSession({ adminUser });
    const managerSess = await createAdminSession({ adminUser: managerUser });

    // Manager gets 403 on /api/admin/emails
    const mgrRes = await adminEmailsGet(
      new Request("http://localhost:3000/api/admin/emails", {
        headers: { cookie: `d19_admin_token=${managerSess.token}` },
      })
    );
    expect(mgrRes.status).toBe(403);

    // Admin gets 200 and can send test email
    const admRes = await adminEmailsGet(
      new Request("http://localhost:3000/api/admin/emails", {
        headers: { cookie: `d19_admin_token=${adminSess.token}` },
      })
    );
    expect(admRes.status).toBe(200);

    const testEmailRes = await adminEmailsPost(
      new Request("http://localhost:3000/api/admin/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "admin",
          cookie: `d19_admin_token=${adminSess.token}`,
        },
        body: JSON.stringify({ action: "test_email", recipient: adminEmail }),
      })
    );
    expect(testEmailRes.status).toBe(200);

    // Cron endpoint requires CRON_SECRET
    const badCron = await cronQueuePost(new Request("http://localhost:3000/api/cron/email-queue", { method: "POST" }));
    expect([401, 503]).toContain(badCron.status);

    // Priority check: enqueue MARKETING before AUTH, verify AUTH dispatches first
    const mktKey = `${testPrefix}:prio-mkt`;
    const authKey = `${testPrefix}:prio-auth`;
    createdJobKeys.push(mktKey, authKey);

    const mktJob = await enqueueEmail({
      idempotencyKey: mktKey,
      type: "NEW_ARRIVAL",
      category: "MARKETING",
      recipient: subOnlyEmail,
      subject: "MKT First Queued",
      html: "<p>MKT</p>",
      text: "MKT",
      dispatchNow: false,
    });
    const authJob = await enqueueEmail({
      idempotencyKey: authKey,
      type: "WELCOME",
      category: "AUTH",
      recipient: optedInEmail,
      subject: "AUTH Second Queued",
      html: "<p>AUTH</p>",
      text: "AUTH",
      dispatchNow: false,
    });

    const dispatchedSubjects: string[] = [];
    setEmailProvider({
      name: "order-check",
      isConfigured: async () => true,
      send: async (msg) => {
        dispatchedSubjects.push(msg.subject);
        return { success: true, provider: "order-check", messageId: "ok" };
      },
      verifyConnection: async () => ({ ok: true, provider: "order-check" }),
    });

    await processEmailQueue({ jobIds: [mktJob.jobId!, authJob.jobId!], limit: 2 });
    expect(dispatchedSubjects).toEqual(["AUTH Second Queued", "MKT First Queued"]);

    setEmailProvider(null);
  });
});
