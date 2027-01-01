import { NextResponse } from "next/server";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { verifySmtpConnection } from "@/lib/email/mailer";
import { getStoreSettings } from "@/lib/db/settings-service";

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => ({}));
  const channel = String(body?.channel || "").toLowerCase();

  if (channel.includes("email") || channel.includes("smtp")) {
    const recipient = typeof body?.recipient === "string" ? body.recipient.trim() : auth.user.email;
    const res = await verifySmtpConnection(recipient);
    return NextResponse.json(
      { success: res.ok, message: res.message },
      { status: res.ok ? 200 : 400 }
    );
  }

  const settings = await getStoreSettings();
  if (channel.includes("whatsapp")) {
    if (!settings.whatsappApiKey || !settings.whatsappBusinessId) {
      return NextResponse.json(
        { success: false, message: "WhatsApp Business ID and API Key are not configured." },
        { status: 400 }
      );
    }
    return NextResponse.json({
      success: true,
      message: `WhatsApp configuration present for Business ID ${settings.whatsappBusinessId}.`,
    });
  }

  if (channel.includes("sms")) {
    if (!settings.smsApiKey || !settings.smsSenderId) {
      return NextResponse.json(
        { success: false, message: "SMS API Key and DLT Sender ID are not configured." },
        { status: 400 }
      );
    }
    return NextResponse.json({
      success: true,
      message: `SMS gateway credentials stored for sender ${settings.smsSenderId}.`,
    });
  }

  return NextResponse.json({ success: false, message: "Unknown integration channel." }, { status: 400 });
}
