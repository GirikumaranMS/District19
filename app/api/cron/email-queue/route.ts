import crypto from "crypto";
import { NextResponse } from "next/server";
import { processEmailQueue } from "@/lib/email/queue";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { success: false, message: "Method not allowed. Use POST with x-cron-secret." },
    { status: 405 }
  );
}

export async function POST(req: Request) {
  const configuredSecret = process.env.CRON_SECRET;
  if (!configuredSecret || configuredSecret.length < 16) {
    return NextResponse.json(
      { success: false, message: "CRON_SECRET is not configured on the server." },
      { status: 503 }
    );
  }

  const authHeader =
    req.headers.get("x-cron-secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";

  const expectedBuf = Buffer.from(configuredSecret, "utf8");
  const actualBuf = Buffer.from(authHeader, "utf8");
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return NextResponse.json({ success: false, message: "Unauthorized cron trigger." }, { status: 401 });
  }

  const stats = await processEmailQueue({ limit: 50 });
  return NextResponse.json({ success: true, ...stats });
}
