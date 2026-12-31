import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

function verifySvixSignature(params: {
  rawBody: string;
  svixId: string;
  svixTimestamp: string;
  svixSignature: string;
  secret: string;
}): boolean {
  const secretBody = params.secret.startsWith("whsec_")
    ? params.secret.slice("whsec_".length)
    : params.secret;
  const secretBytes = Buffer.from(secretBody, "base64");
  const signedPayload = `${params.svixId}.${params.svixTimestamp}.${params.rawBody}`;
  const expected = crypto
    .createHmac("sha256", secretBytes)
    .update(signedPayload)
    .digest("base64");

  const candidates = params.svixSignature.split(" ");
  for (const candidate of candidates) {
    const [, sigValue] = candidate.split(",");
    if (!sigValue) continue;
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(sigValue, "utf8");
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }
  return false;
}

export async function POST(req: Request) {
  const secret = process.env.CLERK_WEBHOOK_SECRET;
  const svixId = req.headers.get("svix-id") || "";
  const svixTimestamp = req.headers.get("svix-timestamp") || "";
  const svixSignature = req.headers.get("svix-signature") || "";

  if (!secret || !svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json(
      { message: "Missing Clerk webhook secret or Svix verification headers." },
      { status: 400 }
    );
  }

  const rawBody = await req.text();
  const valid = verifySvixSignature({
    rawBody,
    svixId,
    svixTimestamp,
    svixSignature,
    secret,
  });

  if (!valid) {
    return NextResponse.json({ message: "Invalid Clerk webhook signature." }, { status: 400 });
  }

  let event: { type: string; data: any };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ message: "Malformed JSON body." }, { status: 400 });
  }

  const clerkId = String(event.data?.id || "");
  if (!clerkId) {
    return NextResponse.json({ received: true });
  }

  if (event.type === "user.created" || event.type === "user.updated") {
    const primaryEmailObj =
      (event.data.email_addresses || []).find(
        (e: any) => e.id === event.data.primary_email_address_id
      ) || event.data.email_addresses?.[0];

    const email = primaryEmailObj?.email_address
      ? String(primaryEmailObj.email_address).toLowerCase().trim()
      : null;

    if (!email) {
      return NextResponse.json({ received: true, skipped: "No email address" });
    }

    const name =
      [event.data.first_name, event.data.last_name].filter(Boolean).join(" ").trim() ||
      event.data.username ||
      email.split("@")[0];
    const avatar = event.data.image_url ? String(event.data.image_url) : null;
    const roleMeta =
      typeof event.data.public_metadata?.role === "string"
        ? String(event.data.public_metadata.role).toUpperCase()
        : undefined;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ clerkId }, { email }] },
    });

    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          clerkId,
          email,
          name: existing.name || name,
          avatar: avatar ?? existing.avatar,
          emailVerified: true,
          ...(roleMeta && ["SUPER_ADMIN", "MANAGER", "STAFF", "CUSTOMER"].includes(roleMeta)
            ? { role: roleMeta }
            : {}),
        },
      });
    } else {
      await prisma.user.create({
        data: {
          clerkId,
          email,
          name,
          avatar,
          emailVerified: true,
          role:
            roleMeta && ["SUPER_ADMIN", "MANAGER", "STAFF", "CUSTOMER"].includes(roleMeta)
              ? roleMeta
              : "CUSTOMER",
        },
      });
    }
  } else if (event.type === "user.deleted") {
    await prisma.user.updateMany({
      where: { clerkId },
      data: { isActive: false },
    });
  }

  return NextResponse.json({ received: true, type: event.type });
}
