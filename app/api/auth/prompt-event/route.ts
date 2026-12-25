import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getClientIp, checkEndpointRateLimit } from "@/lib/auth/rate-limiter";

const VALID_TRIGGERS = new Set([
  "add_to_cart",
  "wishlist",
  "checkout",
  "open_cart",
  "custom_studio_save",
  "account",
]);

const VALID_OUTCOMES = new Set(["prompted", "completed", "abandoned"]);

export async function POST(req: Request) {
  try {
    const csrf = validateCsrf(req);
    if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

    const ip = getClientIp(req);
    const limit = await checkEndpointRateLimit(`prompt-event:ip:${ip}`, 60, 5);
    if (!limit.allowed) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }

    const body = await req.json();
    const trigger = String(body?.trigger || "");
    const outcome = String(body?.outcome || "");

    if (!VALID_TRIGGERS.has(trigger) || !VALID_OUTCOMES.has(outcome)) {
      return NextResponse.json({ ok: false, message: "Invalid event" }, { status: 400 });
    }

    await prisma.authPromptEvent.create({
      data: { trigger, outcome },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
