import { getEmailProvider, resolveSmtpConfig, type SmtpConfigResolved } from "@/lib/email/provider";
import { buildTestEmail } from "@/lib/email/templates";

export type { SmtpConfigResolved };
export { resolveSmtpConfig };

export async function isSmtpConfigured(): Promise<boolean> {
  return getEmailProvider().isConfigured();
}

export interface SendEmailResult {
  sent: boolean;
  skipped?: boolean;
  messageId?: string;
  error?: string;
}

function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<\/(p|div|tr|h[1-6]|li)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export async function sendTransactionalEmail({
  to,
  subject,
  html,
  text,
  replyTo,
  headers,
}: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}): Promise<SendEmailResult> {
  const provider = getEmailProvider();
  const res = await provider.send({
    to,
    subject,
    html,
    text: text && text.trim() ? text : stripHtmlToPlainText(html),
    replyTo,
    headers,
  });

  if (res.skipped) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[Email Dev Preview] To: ${to} | Subject: ${subject}`);
    } else {
      console.warn(`[Email] Provider not configured; skipped transactional email to ${to}`);
    }
    return { sent: false, skipped: true, error: res.error };
  }

  if (!res.success) {
    console.error("[Email] Failed sending transactional email:", res.error);
    return { sent: false, error: res.error || "Email send error" };
  }

  return { sent: true, messageId: res.messageId };
}

export async function verifySmtpConnection(testRecipient?: string): Promise<{
  ok: boolean;
  message: string;
}> {
  const provider = getEmailProvider();
  const verified = await provider.verifyConnection();
  if (!verified.ok) {
    return {
      ok: false,
      message: verified.error || "SMTP connection failed.",
    };
  }

  if (testRecipient) {
    const email = buildTestEmail({ recipientEmail: testRecipient });
    const dispatched = await provider.send({
      to: testRecipient,
      subject: email.subject,
      html: email.html,
      text: email.text,
    });
    if (!dispatched.success) {
      return {
        ok: false,
        message: dispatched.error || "SMTP connected, but test email failed.",
      };
    }
    return { ok: true, message: `SMTP verified and test email dispatched to ${testRecipient}.` };
  }

  return { ok: true, message: `SMTP provider (${verified.provider}) connection verified.` };
}
