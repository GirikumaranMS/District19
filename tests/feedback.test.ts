import { describe, it, expect, beforeAll, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { createAdminSession } from "@/lib/auth/admin-auth";
import { GET as publicFeedbackGet, POST as publicFeedbackPost } from "@/app/api/feedback/route";
import {
  GET as adminFeedbackGet,
  PATCH as adminFeedbackPatch,
  DELETE as adminFeedbackDelete,
} from "@/app/api/admin/feedback/route";

describe("Customer Feedback & Rating Feature", () => {
  const createdFeedbackIds: string[] = [];
  const rateLimitKeys: string[] = [];
  let customerUser: any;
  let adminUser: any;
  let customerCookie = "";
  let adminCookie = "";
  const testRunId = Date.now();

  beforeAll(async () => {
    const hash = await bcrypt.hash("FeedbackPass#2026!", 10);
    customerUser = await prisma.user.create({
      data: {
        name: "Feedback Customer",
        email: `fb-cust-${testRunId}@district19.in`,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });
    adminUser = await prisma.adminUser.create({
      data: {
        name: "Feedback Admin",
        email: `fb-admin-${testRunId}@district19.in`,
        passwordHash: hash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });

    const custSess = await createAuthenticatedSession({ user: customerUser });
    const adminSess = await createAdminSession({ adminUser });
    customerCookie = `d19_token=${custSess.token}`;
    adminCookie = `d19_admin_token=${adminSess.token}`;
  }, 25000);

  afterAll(async () => {
    if (createdFeedbackIds.length > 0) {
      await prisma.customerFeedback
        .deleteMany({ where: { id: { in: createdFeedbackIds } } })
        .catch(() => {});
    }
    if (rateLimitKeys.length > 0) {
      await prisma.rateLimitAttempt
        .deleteMany({ where: { key: { in: rateLimitKeys } } })
        .catch(() => {});
    }
    if (customerUser?.id) {
      await prisma.user.delete({ where: { id: customerUser.id } }).catch(() => {});
    }
    if (adminUser?.id) {
      await prisma.adminSession.deleteMany({ where: { adminUserId: adminUser.id } }).catch(() => {});
      await prisma.adminUser.delete({ where: { id: adminUser.id } }).catch(() => {});
    }
  }, 25000);

  it("validates rating (1-5), required name, and 500-char comment limit on server", async () => {
    const ip = `10.19.${Math.floor(Math.random() * 200) + 1}.1`;
    const sess = `fb-val-${testRunId}`;
    rateLimitKeys.push(`feedback:ip:${ip}`, `feedback:sess:${sess}`);

    const badRating = await publicFeedbackPost(
      new Request("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
          "x-forwarded-for": ip,
          "x-session-id": sess,
        },
        body: JSON.stringify({ rating: 6, name: "Aarav", comment: "Nice tee" }),
      })
    );
    expect(badRating.status).toBe(400);

    const missingName = await publicFeedbackPost(
      new Request("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
          "x-forwarded-for": ip,
          "x-session-id": sess,
        },
        body: JSON.stringify({ rating: 5, name: "" }),
      })
    );
    expect(missingName.status).toBe(400);

    const tooLongComment = await publicFeedbackPost(
      new Request("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
          "x-forwarded-for": ip,
          "x-session-id": sess,
        },
        body: JSON.stringify({ rating: 4, name: "Aarav", comment: "x".repeat(501) }),
      })
    );
    expect(tooLongComment.status).toBe(400);
  });

  it("saves PENDING feedback with XSS escaping, enforces admin-only moderation, calculates real averages, and rate-limits spam", async () => {
    const ip = `10.20.${Math.floor(Math.random() * 200) + 1}.5`;
    const sess = `fb-flow-${testRunId}`;
    rateLimitKeys.push(`feedback:ip:${ip}`, `feedback:sess:${sess}`);

    // 1. Submit 5-star feedback with XSS payload
    const submit1 = await publicFeedbackPost(
      new Request("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
          "x-forwarded-for": ip,
          "x-session-id": sess,
        },
        body: JSON.stringify({
          rating: 5,
          name: `Test<script>Buyer</script>`,
          comment: `<img src=x onerror="alert(1)"> Great heavyweight tee!`,
        }),
      })
    );
    expect(submit1.status).toBe(201);
    const s1Data = await submit1.json();
    expect(s1Data.feedback.status).toBe("PENDING");
    createdFeedbackIds.push(s1Data.feedback.id);

    const stored = await prisma.customerFeedback.findUnique({
      where: { id: s1Data.feedback.id },
    });
    expect(stored?.name).toContain("&lt;script&gt;");
    expect(stored?.comment).toContain("&lt;img");
    expect(stored?.comment).not.toContain("<img");

    // Pending feedback must NOT be publicly visible
    const pubBefore = await (await publicFeedbackGet()).json();
    expect(pubBefore.feedbacks.some((f: any) => f.id === s1Data.feedback.id)).toBe(false);

    // 2. Submit honest 2-star feedback without comment
    const submit2 = await publicFeedbackPost(
      new Request("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
          "x-forwarded-for": ip,
          "x-session-id": sess,
        },
        body: JSON.stringify({
          rating: 2,
          name: "Honest Reviewer",
        }),
      })
    );
    expect(submit2.status).toBe(201);
    const s2Data = await submit2.json();
    createdFeedbackIds.push(s2Data.feedback.id);

    // 3. Submit 3rd & 4th from same session -> 4th hits rate limit (429)
    const submit3 = await publicFeedbackPost(
      new Request("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
          "x-forwarded-for": ip,
          "x-session-id": sess,
        },
        body: JSON.stringify({ rating: 4, name: "Third Buyer" }),
      })
    );
    expect(submit3.status).toBe(201);
    const s3Data = await submit3.json();
    createdFeedbackIds.push(s3Data.feedback.id);

    const submit4Spam = await publicFeedbackPost(
      new Request("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
          "x-forwarded-for": ip,
          "x-session-id": sess,
        },
        body: JSON.stringify({ rating: 5, name: "Spam Bot" }),
      })
    );
    expect(submit4Spam.status).toBe(429);

    // 4. Non-admin customer & anonymous requests rejected on /api/admin/feedback
    const unauthAdminGet = await adminFeedbackGet(
      new Request("http://localhost:3000/api/admin/feedback")
    );
    expect(unauthAdminGet.status).toBe(401);

    const custAdminPatch = await adminFeedbackPatch(
      new Request("http://localhost:3000/api/admin/feedback", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: customerCookie,
          "x-district19-client": "web",
        },
        body: JSON.stringify({ id: s1Data.feedback.id, status: "APPROVED" }),
      })
    );
    expect([401, 403]).toContain(custAdminPatch.status);

    // 5. Admin approves feedback 1 (5★) & feedback 2 (2★), hides/deletes feedback 3
    for (const id of [s1Data.feedback.id, s2Data.feedback.id]) {
      const appRes = await adminFeedbackPatch(
        new Request("http://localhost:3000/api/admin/feedback", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminCookie,
            "x-district19-client": "web",
          },
          body: JSON.stringify({ id, status: "APPROVED" }),
        })
      );
      expect(appRes.status).toBe(200);
    }

    const pubAfterApprove = await (await publicFeedbackGet()).json();
    expect(pubAfterApprove.feedbacks.some((f: any) => f.id === s1Data.feedback.id)).toBe(true);
    expect(pubAfterApprove.feedbacks.some((f: any) => f.id === s2Data.feedback.id)).toBe(true);
    expect(pubAfterApprove.totalRatings).toBeGreaterThanOrEqual(2);
    expect(pubAfterApprove.breakdown?.["5"]).toBeGreaterThanOrEqual(1);
    expect(pubAfterApprove.breakdown?.["2"]).toBeGreaterThanOrEqual(1);

    // Hide s2Data
    const hideRes = await adminFeedbackPatch(
      new Request("http://localhost:3000/api/admin/feedback", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
          "x-district19-client": "web",
        },
        body: JSON.stringify({ id: s2Data.feedback.id, status: "HIDDEN" }),
      })
    );
    expect(hideRes.status).toBe(200);

    const pubAfterHide = await (await publicFeedbackGet()).json();
    expect(pubAfterHide.feedbacks.some((f: any) => f.id === s2Data.feedback.id)).toBe(false);

    // Delete s3Data
    const delRes = await adminFeedbackDelete(
      new Request(`http://localhost:3000/api/admin/feedback?id=${s3Data.feedback.id}`, {
        method: "DELETE",
        headers: {
          Cookie: adminCookie,
          "x-district19-client": "web",
        },
      })
    );
    expect(delRes.status).toBe(200);
    const deletedCheck = await prisma.customerFeedback.findUnique({
      where: { id: s3Data.feedback.id },
    });
    expect(deletedCheck).toBeNull();
  });
});
