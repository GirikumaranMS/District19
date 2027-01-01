import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { buildQueryReceivedEmail, escapeHtml } from "@/lib/email/templates";
import { EMAIL_PRIORITY, enqueueEmail } from "@/lib/email/queue";

const contactSchema = z.object({
  fullName: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Valid email required").max(160),
  phone: z.string().trim().max(30).optional().nullable(),
  subject: z.string().trim().min(2, "Subject is required").max(160),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(4000),
});

function generateTicketNumber(): string {
  const num = crypto.randomInt(100, 999);
  const suffix = crypto.randomBytes(1).toString("hex").toUpperCase();
  return `Q-${num}${suffix}`;
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const ip = getClientIp(req);
  const rate = await checkEndpointRateLimit(`contact:ip:${ip}`, 5, 15);
  if (!rate.allowed) {
    return NextResponse.json(
      { message: "Too many support requests submitted. Please wait before sending another." },
      { status: 429 }
    );
  }

  try {
    const parsed = contactSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Please complete all required fields." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const customerEmail = d.email.toLowerCase();

    let ticketNumber = generateTicketNumber();
    for (let i = 0; i < 4; i++) {
      const exists = await prisma.contactMessage.findUnique({
        where: { ticketNumber },
        select: { id: true },
      });
      if (!exists) break;
      ticketNumber = generateTicketNumber();
    }

    const msg = await prisma.contactMessage.create({
      data: {
        ticketNumber,
        fullName: d.fullName,
        email: customerEmail,
        phone: d.phone || null,
        subject: d.subject,
        message: d.message,
        status: "UNREAD",
      },
    });

    const queryReceivedEmail = buildQueryReceivedEmail({
      ticketNumber,
      customerName: d.fullName,
      subject: d.subject,
      question: d.message,
    });

    await enqueueEmail({
      idempotencyKey: `query-received:${msg.id}`,
      type: "QUERY_RECEIVED",
      category: "SUPPORT",
      priority: EMAIL_PRIORITY.TRANSACTIONAL,
      recipient: customerEmail,
      subject: queryReceivedEmail.subject,
      html: queryReceivedEmail.html,
      text: queryReceivedEmail.text,
      payloadMeta: { ticketNumber, subject: d.subject },
      relatedEntity: "ContactMessage",
      relatedEntityId: msg.id,
    }).catch(() => {});

    const supportInbox = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "district19official@gmail.com";
    void sendTransactionalEmail({
      to: supportInbox,
      subject: `[District19 Support · #${ticketNumber}] ${d.subject}`,
      html: `<p><strong>Ticket:</strong> #${escapeHtml(ticketNumber)}</p><p><strong>From:</strong> ${escapeHtml(
        d.fullName
      )} (${escapeHtml(customerEmail)})</p><p>${escapeHtml(d.message)}</p>`,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      id: msg.id,
      ticketNumber,
      message: `Your message has been logged under ticket #${ticketNumber}. Our support team will reply within 24 hours.`,
    });
  } catch (error) {
    console.error("Contact submission error:", error);
    return NextResponse.json({ message: "Failed to submit message" }, { status: 500 });
  }
}
