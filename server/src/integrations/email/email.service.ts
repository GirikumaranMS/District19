import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<{ delivered: boolean; provider: string; id?: string }>;
}

export function renderOrderConfirmedEmail(params: {
  customerName: string;
  orderNumber: string;
  totalInr: number;
  itemCount: number;
}): { subject: string; html: string; text: string } {
  const formatted = `₹${params.totalInr.toLocaleString("en-IN")}`;
  const subject = `Order Confirmed · ${params.orderNumber} — DISTRICT19`;
  const text = `Hi ${params.customerName}, your District19 order ${params.orderNumber} (${params.itemCount} item(s), ${formatted}) is confirmed and queued for fulfillment.`;
  const html = `
  <div style="background:#0A0A0A;color:#F5F5F5;padding:32px;font-family:Arial,sans-serif;">
    <div style="max-width:560px;margin:0 auto;border:1px solid #262626;border-radius:12px;padding:24px;background:#111111;">
      <p style="color:#FBBF24;font-size:11px;letter-spacing:2px;text-transform:uppercase;margin:0 0 8px;">DISTRICT19 // WEAR YOUR IDENTITY</p>
      <h1 style="font-size:22px;margin:0 0 12px;color:#FFFFFF;">Order Confirmed: ${params.orderNumber}</h1>
      <p style="color:#A3A3A3;font-size:14px;line-height:1.5;">Hi ${params.customerName}, we received your payment of <strong style="color:#FBBF24;">${formatted}</strong> for ${params.itemCount} item(s).</p>
      <p style="color:#A3A3A3;font-size:13px;">Custom studio items enter design review & DTG production right away. Track live status anytime in your District19 account.</p>
    </div>
  </div>`;
  return { subject, html, text };
}

export function renderOrderDispatchedEmail(params: {
  customerName: string;
  orderNumber: string;
  carrierName: string;
  trackingNumber: string;
  trackingUrl?: string | null;
}): { subject: string; html: string; text: string } {
  const subject = `Order Dispatched · ${params.orderNumber} — DISTRICT19`;
  const text = `Hi ${params.customerName}, your District19 order ${params.orderNumber} has shipped via ${params.carrierName} (Tracking: ${params.trackingNumber}).`;
  const linkBlock = params.trackingUrl
    ? `<p style="margin-top:16px;"><a href="${params.trackingUrl}" style="background:#FBBF24;color:#0A0A0A;padding:10px 18px;text-decoration:none;border-radius:8px;font-weight:bold;">Track Shipment</a></p>`
    : "";
  const html = `
  <div style="background:#0A0A0A;color:#F5F5F5;padding:32px;font-family:Arial,sans-serif;">
    <div style="max-width:560px;margin:0 auto;border:1px solid #262626;border-radius:12px;padding:24px;background:#111111;">
      <p style="color:#FBBF24;font-size:11px;letter-spacing:2px;text-transform:uppercase;margin:0 0 8px;">DISTRICT19 // DISPATCH NOTICE</p>
      <h1 style="font-size:22px;margin:0 0 12px;color:#FFFFFF;">On The Way: ${params.orderNumber}</h1>
      <p style="color:#A3A3A3;font-size:14px;">Courier: <strong style="color:#FFFFFF;">${params.carrierName}</strong></p>
      <p style="color:#A3A3A3;font-size:14px;">Tracking ID: <strong style="color:#FBBF24;">${params.trackingNumber}</strong></p>
      ${linkBlock}
    </div>
  </div>`;
  return { subject, html, text };
}

export class TransactionalEmailService implements EmailProvider {
  async send(message: EmailMessage): Promise<{ delivered: boolean; provider: string; id?: string }> {
    if (env.EMAIL_PROVIDER === "resend" && env.EMAIL_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.EMAIL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "District19 <orders@district19.in>",
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
      });
      if (!res.ok) {
        logger.warn({ status: res.status, to: message.to }, "Resend email delivery failed");
        return { delivered: false, provider: "resend" };
      }
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      return { delivered: true, provider: "resend", id: data.id };
    }

    logger.info(
      { to: message.to, subject: message.subject, provider: env.EMAIL_PROVIDER },
      "Transactional email logged (console provider)"
    );
    return { delivered: true, provider: env.EMAIL_PROVIDER };
  }
}
