import nodemailer, { type Transporter } from "nodemailer";
import { getStoreSettings } from "@/lib/db/settings-service";

export interface SmtpConfigResolved {
  host: string;
  port: number;
  user: string;
  pass: string;
  secure: boolean;
  from: string;
  replyTo?: string;
}

export async function resolveSmtpConfig(): Promise<SmtpConfigResolved | null> {
  const settings = await getStoreSettings().catch(() => null);

  const host = (settings?.smtpHost || process.env.SMTP_HOST || "").trim();
  const port = Number(settings?.smtpPort || process.env.SMTP_PORT || 587);
  const user = (settings?.smtpUser || process.env.SMTP_USER || "").trim();
  const pass = (settings?.smtpPassword || process.env.SMTP_PASS || "").trim();

  if (!host || !user || !pass) {
    return null;
  }

  const fromName = (settings?.mailFromName || process.env.NEXT_PUBLIC_STORE_NAME || "District19").trim();
  const fromAddress = (
    settings?.mailFromAddress ||
    process.env.SMTP_USER ||
    process.env.NEXT_PUBLIC_CONTACT_EMAIL ||
    "district19official@gmail.com"
  ).trim();
  const from =
    process.env.EMAIL_FROM ||
    (fromAddress.includes("<") ? fromAddress : `${fromName} <${fromAddress}>`);

  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 587,
    user,
    pass,
    secure: port === 465 || Boolean(settings?.smtpSecure && port === 465),
    from,
    replyTo: settings?.mailReplyTo || undefined,
  };
}

let cachedSig = "";
let cachedTransporter: Transporter | null = null;

async function getTransporter(): Promise<{ transporter: Transporter; config: SmtpConfigResolved } | null> {
  const config = await resolveSmtpConfig();
  if (!config) return null;

  const sig = `${config.host}:${config.port}:${config.user}:${config.pass.length}:${config.secure}`;
  if (!cachedTransporter || cachedSig !== sig) {
    cachedTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      connectionTimeout: 4000,
      greetingTimeout: 4000,
      socketTimeout: 6000,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    });
    cachedSig = sig;
  }

  return { transporter: cachedTransporter, config };
}

export async function isSmtpConfigured(): Promise<boolean> {
  const cfg = await resolveSmtpConfig();
  return cfg !== null;
}

export interface SendEmailResult {
  sent: boolean;
  skipped?: boolean;
  messageId?: string;
  error?: string;
}

export async function sendTransactionalEmail({
  to,
  subject,
  html,
  text,
}: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<SendEmailResult> {
  const resolved = await getTransporter();
  if (!resolved) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[Email Dev Preview] To: ${to} | Subject: ${subject}`);
    } else {
      console.warn(`[Email] SMTP credentials missing; skipped transactional email to ${to}`);
    }
    return { sent: false, skipped: true };
  }

  try {
    const info = await resolved.transporter.sendMail({
      from: resolved.config.from,
      replyTo: resolved.config.replyTo,
      to,
      subject,
      html,
      text,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err: any) {
    console.error("[Email] Failed sending transactional email:", err?.message || err);
    return { sent: false, error: err?.message || "SMTP send error" };
  }
}

export async function verifySmtpConnection(testRecipient?: string): Promise<{
  ok: boolean;
  message: string;
}> {
  const resolved = await getTransporter();
  if (!resolved) {
    return {
      ok: false,
      message: "SMTP host, user, and password must all be configured before verifying.",
    };
  }

  try {
    await resolved.transporter.verify();
    if (testRecipient) {
      await resolved.transporter.sendMail({
        from: resolved.config.from,
        to: testRecipient,
        subject: "District19 SMTP Test Email",
        html: "<p>Your District19 Nodemailer SMTP configuration is verified and working.</p>",
        text: "Your District19 Nodemailer SMTP configuration is verified and working.",
      });
      return { ok: true, message: `SMTP verified and test email dispatched to ${testRecipient}.` };
    }
    return { ok: true, message: `SMTP connection to ${resolved.config.host}:${resolved.config.port} verified.` };
  } catch (err: any) {
    return { ok: false, message: err?.message || "SMTP connection failed." };
  }
}
