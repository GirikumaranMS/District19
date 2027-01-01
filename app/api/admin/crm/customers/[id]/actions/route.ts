import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { getWhatsAppLink } from "@/config/site";

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  channel: z.enum(["WHATSAPP", "EMAIL", "COUPON"]),
  isMarketing: z.boolean().default(true),
  subject: z.string().trim().max(160).optional(),
  message: z.string().trim().min(1).max(2000),
  couponCode: z.string().trim().max(40).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Invalid CRM action payload." },
        { status: 400 }
      );
    }

    let targetUser: {
      id: string;
      name: string;
      email: string;
      phone: string | null;
      marketingOptIn: boolean;
    } | null = null;

    let recipientEmail = "";
    let recipientPhone = "";

    if (!id.startsWith("guest-")) {
      targetUser = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          marketingOptIn: true,
        },
      });
      if (!targetUser) {
        return NextResponse.json({ message: "Customer not found" }, { status: 404 });
      }
      recipientEmail = targetUser.email;
      recipientPhone = targetUser.phone || "";
    } else {
      const key = decodeURIComponent(id.slice("guest-".length));
      const guestOrder = await prisma.order.findFirst({
        where: {
          userId: null,
          OR: [{ guestEmail: key }, { guestPhone: key }],
        },
        select: { guestEmail: true, guestPhone: true, guestName: true },
        orderBy: { createdAt: "desc" },
      });
      if (!guestOrder) {
        return NextResponse.json({ message: "Guest customer not found" }, { status: 404 });
      }
      recipientEmail = guestOrder.guestEmail || "";
      recipientPhone = guestOrder.guestPhone || "";
    }

    const { channel, isMarketing, subject, message, couponCode } = parsed.data;
    const requiresMarketingConsent = isMarketing || channel === "COUPON";

    // Strict marketing opt-in enforcement
    if (requiresMarketingConsent) {
      const isOptedIn = targetUser ? targetUser.marketingOptIn : false;
      if (!isOptedIn) {
        return NextResponse.json(
          {
            success: false,
            code: "MARKETING_OPT_OUT",
            message:
              "This customer is not opted in to marketing messages. Promotional WhatsApp, email, and coupon blasts are blocked.",
          },
          { status: 403 }
        );
      }
    }

    let validCouponCode: string | null = null;
    if (channel === "COUPON") {
      const upper = (couponCode || "").toUpperCase();
      if (!upper) {
        return NextResponse.json(
          { message: "Please choose or enter a coupon code to send." },
          { status: 400 }
        );
      }
      const existingCoupon = await prisma.coupon.findUnique({ where: { code: upper } });
      if (!existingCoupon || !existingCoupon.isActive) {
        return NextResponse.json(
          { message: `Coupon '${upper}' is missing or inactive.` },
          { status: 400 }
        );
      }
      validCouponCode = existingCoupon.code;
    }

    const finalMessage = validCouponCode
      ? `${message}\n\nUse code: ${validCouponCode} at district19.in`
      : message;

    let emailDispatched = false;
    if ((channel === "EMAIL" || channel === "COUPON") && recipientEmail) {
      const sendRes = await sendTransactionalEmail({
        to: recipientEmail,
        subject:
          subject ||
          (validCouponCode
            ? `A District19 reward for you: ${validCouponCode}`
            : "Update from District19"),
        html: `<div style="font-family:sans-serif;line-height:1.5;color:#111;"><p>${finalMessage.replace(/\n/g, "<br/>")}</p></div>`,
        text: finalMessage,
      }).catch(() => ({ sent: false }));
      emailDispatched = Boolean(sendRes?.sent);
    }

    const cleanDigits = recipientPhone.replace(/[^0-9]/g, "");
    const whatsappUrl = cleanDigits ? getWhatsAppLink(finalMessage, cleanDigits) : null;

    const log = await prisma.crmCommunicationLog.create({
      data: {
        userId: targetUser?.id || null,
        channel,
        isMarketing: requiresMarketingConsent,
        recipient: channel === "WHATSAPP" ? recipientPhone || recipientEmail : recipientEmail || recipientPhone,
        subject: subject || null,
        messagePreview: finalMessage.slice(0, 300),
        couponCode: validCouponCode,
        sentBy: auth.user.name || auth.user.email,
      },
    });

    return NextResponse.json(
      {
        success: true,
        log,
        whatsappUrl,
        emailDispatched,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("CRM action error:", error);
    return NextResponse.json({ message: "Failed to run CRM action" }, { status: 500 });
  }
}
