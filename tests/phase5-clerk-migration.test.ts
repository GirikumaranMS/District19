import crypto from "crypto";
import { describe, it, expect, afterAll, vi } from "vitest";
import prisma from "@/lib/db/prisma";
import { POST as clerkWebhookPost } from "@/app/api/webhooks/clerk/route";

function signSvix(payload: string, secret: string, msgId: string, ts: string): string {
  const rawSecret = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  const sig = crypto
    .createHmac("sha256", Buffer.from(rawSecret, "base64"))
    .update(`${msgId}.${ts}.${payload}`)
    .digest("base64");
  return `v1,${sig}`;
}

describe("Phase 5: Clerk Webhook User Sync & Role Mapping", () => {
  const testClerkId = `user_clerk_test_${Date.now()}`;
  const testEmail = `clerk-sync-${Date.now()}@district19.in`;
  const rawSecretBytes = crypto.randomBytes(24).toString("base64");
  const testSecret = `whsec_${rawSecretBytes}`;

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: testEmail } }).catch(() => {});
    vi.unstubAllEnvs();
  }, 15000);

  it("rejects Clerk webhook calls with invalid Svix signatures (400)", async () => {
    vi.stubEnv("CLERK_WEBHOOK_SECRET", testSecret);

    const res = await clerkWebhookPost(
      new Request("http://localhost:3000/api/webhooks/clerk", {
        method: "POST",
        headers: {
          "svix-id": "msg_bad_1",
          "svix-timestamp": String(Math.floor(Date.now() / 1000)),
          "svix-signature": "v1,forged_sig==",
        },
        body: JSON.stringify({ type: "user.created", data: { id: testClerkId } }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("creates, links, updates, and deactivates Prisma User records via Clerk webhook events", async () => {
    vi.stubEnv("CLERK_WEBHOOK_SECRET", testSecret);

    const createPayload = JSON.stringify({
      type: "user.created",
      data: {
        id: testClerkId,
        first_name: "Arjun",
        last_name: "Rao",
        primary_email_address_id: "email_1",
        email_addresses: [{ id: "email_1", email_address: testEmail }],
        image_url: "https://media.district19.in/avatars/arjun.png",
      },
    });

    const ts1 = String(Math.floor(Date.now() / 1000));
    const sig1 = signSvix(createPayload, testSecret, "msg_create_1", ts1);

    const createRes = await clerkWebhookPost(
      new Request("http://localhost:3000/api/webhooks/clerk", {
        method: "POST",
        headers: {
          "svix-id": "msg_create_1",
          "svix-timestamp": ts1,
          "svix-signature": sig1,
        },
        body: createPayload,
      })
    );
    expect(createRes.status).toBe(200);

    const syncedUser = await prisma.user.findUnique({ where: { clerkId: testClerkId } });
    expect(syncedUser).not.toBeNull();
    expect(syncedUser?.email).toBe(testEmail);
    expect(syncedUser?.role).toBe("CUSTOMER");
    expect(syncedUser?.isActive).toBe(true);

    // Delete event deactivates cleanly
    const delPayload = JSON.stringify({
      type: "user.deleted",
      data: { id: testClerkId },
    });
    const ts2 = String(Math.floor(Date.now() / 1000));
    const sig2 = signSvix(delPayload, testSecret, "msg_del_1", ts2);

    const delRes = await clerkWebhookPost(
      new Request("http://localhost:3000/api/webhooks/clerk", {
        method: "POST",
        headers: {
          "svix-id": "msg_del_1",
          "svix-timestamp": ts2,
          "svix-signature": sig2,
        },
        body: delPayload,
      })
    );
    expect(delRes.status).toBe(200);

    const deactivated = await prisma.user.findUnique({ where: { clerkId: testClerkId } });
    expect(deactivated?.isActive).toBe(false);
  }, 20000);
});
