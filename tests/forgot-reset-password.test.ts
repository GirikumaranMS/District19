import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import prisma from "@/lib/db/prisma";
import * as mailer from "@/lib/email/mailer";
import { middleware } from "@/middleware";
import { createAuthenticatedSession } from "@/lib/auth/session-server";
import { createAdminSession } from "@/lib/auth/admin-auth";
import { POST as storeForgotPost } from "@/app/api/auth/forgot-password/route";
import { POST as storeResetPost } from "@/app/api/auth/reset-password/route";
import { POST as storeLoginPost } from "@/app/api/auth/login/route";
import { GET as storeMeGet } from "@/app/api/auth/me/route";
import { POST as adminForgotPost } from "@/app/api/admin/auth/forgot-password/route";
import {
  GET as adminResetGet,
  POST as adminResetPost,
} from "@/app/api/admin/auth/reset-password/route";
import { POST as adminLoginPost } from "@/app/api/admin/auth/login/route";
import { GET as adminMeGet } from "@/app/api/admin/auth/me/route";

describe("Forgot & Reset Password: Storefront Users, Admins & Managers", () => {
  const ts = Date.now();
  const initialPass = "InitialPass#123!";
  const customerEmail = `fp-cust-${ts}@district19.in`;
  const adminEmail = `fp-admin-${ts}@district19.in`;
  const managerEmail = `fp-mgr-${ts}@district19.in`;
  const testIp = "10.88.5.5";

  let customerUser: any;
  let adminUser: any;
  let managerUser: any;

  beforeAll(async () => {
    const hash = await bcrypt.hash(initialPass, 10);
    customerUser = await prisma.user.create({
      data: {
        name: "Forgot Cust",
        email: customerEmail,
        passwordHash: hash,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });
    adminUser = await prisma.adminUser.create({
      data: {
        name: "Forgot Admin",
        email: adminEmail,
        passwordHash: hash,
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
      },
    });
    managerUser = await prisma.adminUser.create({
      data: {
        name: "Forgot Manager",
        email: managerEmail,
        passwordHash: hash,
        role: "MANAGER",
        status: "ACTIVE",
        isActive: true,
      },
    });
  }, 30000);

  afterAll(async () => {
    if (customerUser?.id) {
      await prisma.session.deleteMany({ where: { userId: customerUser.id } });
      await prisma.auditLog.deleteMany({ where: { actorId: customerUser.id } });
      await prisma.user.deleteMany({ where: { id: customerUser.id } });
    }
    const adminIds = [adminUser?.id, managerUser?.id].filter(Boolean);
    if (adminIds.length > 0) {
      await prisma.adminInviteToken.deleteMany({ where: { adminUserId: { in: adminIds } } });
      await prisma.adminSession.deleteMany({ where: { adminUserId: { in: adminIds } } });
      await prisma.auditLog.deleteMany({ where: { adminActorId: { in: adminIds } } });
      await prisma.adminUser.deleteMany({ where: { id: { in: adminIds } } });
    }
    await prisma.rateLimitAttempt.deleteMany({
      where: {
        key: {
          in: [
            customerEmail,
            `email:${customerEmail}`,
            `reset_email:${customerEmail}`,
            `reset_ip:${testIp}`,
            `reset_submit:${testIp}`,
            `admin:${adminEmail}`,
            `admin:${managerEmail}`,
            `admin_ip:${testIp}`,
            `admin_reset_ip:${testIp}`,
            `admin_reset_submit:${testIp}`,
            `admin_reset_email:${adminEmail}`,
            `admin_reset_email:${managerEmail}`,
            `admin_reset_email:${customerEmail}`,
          ],
        },
      },
    });
  }, 30000);

  it("storefront user: requests reset link, revokes old session, prevents token reuse, and logs in with new password", async () => {
    const emailSpy = vi
      .spyOn(mailer, "sendTransactionalEmail")
      .mockResolvedValue({ sent: true, messageId: "test-cust-reset" });

    try {
      const existingSess = await createAuthenticatedSession({ user: customerUser });
      const oldCookie = `d19_token=${existingSess.token}`;

      const reqRes = await storeForgotPost(
        new Request("http://localhost:3000/api/auth/forgot-password", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "web",
            "x-forwarded-for": testIp,
          },
          body: JSON.stringify({ email: customerEmail }),
        })
      );
      expect(reqRes.status).toBe(200);
      expect(emailSpy).toHaveBeenCalledTimes(1);
      const sentHtml = emailSpy.mock.calls[0][0].html;
      const urlMatch = sentHtml.match(/https?:\/\/[^\s"']+\/forgot-password\?token=[^"'\s<]+/);
      expect(urlMatch).toBeTruthy();
      const token = new URL(urlMatch![0]).searchParams.get("token")!;

      const resetRes = await storeResetPost(
        new Request("http://localhost:3000/api/auth/reset-password", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "web",
            "x-forwarded-for": testIp,
          },
          body: JSON.stringify({ token, newPassword: "NewCustomerPass#9!" }),
        })
      );
      expect(resetRes.status).toBe(200);

      // Old session revoked
      const meOld = await storeMeGet(
        new Request("http://localhost:3000/api/auth/me", { headers: { cookie: oldCookie } })
      );
      expect(meOld.status).toBe(401);

      // Replay rejected
      const replayRes = await storeResetPost(
        new Request("http://localhost:3000/api/auth/reset-password", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "web",
            "x-forwarded-for": testIp,
          },
          body: JSON.stringify({ token, newPassword: "AnotherPass#9!" }),
        })
      );
      expect(replayRes.status).toBe(400);

      // Login works with new password
      const loginRes = await storeLoginPost(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "web",
            "x-forwarded-for": testIp,
          },
          body: JSON.stringify({ email: customerEmail, password: "NewCustomerPass#9!" }),
        })
      );
      expect(loginRes.status).toBe(200);
    } finally {
      emailSpy.mockRestore();
    }
  }, 30000);

  it("admin & manager: /admin/forgot-password is public, isolates from storefront customers, resets both Admin and Manager passwords, revokes old sessions, and allows re-login", async () => {
    const emailSpy = vi
      .spyOn(mailer, "sendTransactionalEmail")
      .mockResolvedValue({ sent: true, messageId: "test-admin-reset" });

    try {
      const mwRes = await middleware(
        new NextRequest("http://localhost:3000/admin/forgot-password", {
          headers: { host: "localhost:3000" },
        })
      );
      expect(mwRes.status).toBe(200);

      // Customer email submitted to admin forgot-password gets generic 200 without sending email or issuing resetUrl
      const custOnAdmin = await adminForgotPost(
        new Request("http://localhost:3000/api/admin/auth/forgot-password", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-district19-client": "admin",
            "x-forwarded-for": testIp,
          },
          body: JSON.stringify({ email: customerEmail }),
        })
      );
      expect(custOnAdmin.status).toBe(200);
      expect((await custOnAdmin.json()).resetUrl).toBeUndefined();
      expect(emailSpy).not.toHaveBeenCalled();

      // Test both ADMIN and MANAGER
      const adminAccounts = [adminUser, managerUser];
      for (let idx = 0; idx < adminAccounts.length; idx++) {
        const account = adminAccounts[idx];
        const existingSess = await createAdminSession({ adminUser: account });
        const oldAdminCookie = `d19_admin_token=${existingSess.token}`;
        const nextPassword = `ResetAdminPass#${idx + 20}!`;

        const reqRes = await adminForgotPost(
          new Request("http://localhost:3000/api/admin/auth/forgot-password", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-district19-client": "admin",
              "x-forwarded-for": testIp,
            },
            body: JSON.stringify({ email: account.email }),
          })
        );
        expect(reqRes.status).toBe(200);
        const lastCall = emailSpy.mock.calls[emailSpy.mock.calls.length - 1]?.[0];
        expect(lastCall?.to).toBe(account.email);
        const urlMatch = lastCall?.html.match(
          /https?:\/\/[^\s"']+\/admin\/forgot-password\?token=[^"'\s<]+/
        );
        expect(urlMatch).toBeTruthy();
        const token = new URL(urlMatch![0]).searchParams.get("token")!;

        const verifyRes = await adminResetGet(
          new Request(
            `http://localhost:3000/api/admin/auth/reset-password?token=${encodeURIComponent(token)}`
          )
        );
        expect(verifyRes.status).toBe(200);
        expect((await verifyRes.json()).user?.email).toBe(account.email);

        const resetRes = await adminResetPost(
          new Request("http://localhost:3000/api/admin/auth/reset-password", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-district19-client": "admin",
              "x-forwarded-for": testIp,
            },
            body: JSON.stringify({ token, newPassword: nextPassword }),
          })
        );
        expect(resetRes.status).toBe(200);

        // Old AdminSession revoked immediately
        const oldMe = await adminMeGet(
          new Request("http://localhost:3000/api/admin/auth/me", {
            headers: { cookie: oldAdminCookie },
          })
        );
        expect(oldMe.status).toBe(401);

        // Token replay blocked
        const replayRes = await adminResetPost(
          new Request("http://localhost:3000/api/admin/auth/reset-password", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-district19-client": "admin",
              "x-forwarded-for": testIp,
            },
            body: JSON.stringify({ token, newPassword: nextPassword }),
          })
        );
        expect(replayRes.status).toBe(400);

        // Re-login with new password succeeds
        const loginRes = await adminLoginPost(
          new Request("http://localhost:3000/api/admin/auth/login", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-district19-client": "admin",
              "x-forwarded-for": testIp,
            },
            body: JSON.stringify({ email: account.email, password: nextPassword }),
          })
        );
        expect(loginRes.status).toBe(200);
      }
    } finally {
      emailSpy.mockRestore();
    }
  }, 60000);
});
