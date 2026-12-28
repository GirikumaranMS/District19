import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { checkEndpointRateLimit, getClientIp } from "@/lib/auth/rate-limiter";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { escapeHtml } from "@/lib/email/templates";

const bulkEnquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(30),
  company: z.string().trim().max(160).optional().nullable(),
  quantity: z.coerce.number().int().min(10, "Minimum bulk inquiry quantity is 10").max(100000),
  garmentsOfInterest: z.string().trim().max(400).optional().nullable(),
  printRequirements: z.string().trim().max(2000).optional().nullable(),
  estimatedBudget: z.coerce.number().finite().positive().optional().nullable(),
});

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const ip = getClientIp(req);
  const rate = await checkEndpointRateLimit(`bulk-enquiry:ip:${ip}`, 5, 15);
  if (!rate.allowed) {
    return NextResponse.json(
      { message: "Too many bulk enquiries submitted. Please try again later." },
      { status: 429 }
    );
  }

  const parsed = bulkEnquirySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid bulk enquiry payload" },
      { status: 400 }
    );
  }

  try {
    const d = parsed.data;
    const enquiry = await prisma.bulkEnquiry.create({
      data: {
        fullName: d.fullName,
        email: d.email.toLowerCase(),
        phone: d.phone,
        company: d.company || null,
        quantity: d.quantity,
        garmentsOfInterest: d.garmentsOfInterest || null,
        printRequirements: d.printRequirements || null,
        estimatedBudget: d.estimatedBudget ?? null,
        status: "NEW",
      },
    });

    const inbox = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "district19official@gmail.com";
    await sendTransactionalEmail({
      to: inbox,
      subject: `[Bulk Enquiry] ${d.quantity} pcs — ${d.company || d.fullName}`,
      html: `<p><strong>Name:</strong> ${escapeHtml(d.fullName)} (${escapeHtml(d.email)}, ${escapeHtml(d.phone)})</p><p><strong>Qty:</strong> ${d.quantity}</p><p>${escapeHtml(d.printRequirements || "")}</p>`,
    }).catch(() => {});

    return NextResponse.json({ success: true, id: enquiry.id });
  } catch (error) {
    console.error("Failed to submit bulk enquiry:", error);
    return NextResponse.json({ message: "Failed to submit bulk enquiry" }, { status: 500 });
  }
}
