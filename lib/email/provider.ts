import nodemailer, { type Transporter } from "nodemailer";
import { getStoreSettings } from "@/lib/db/settings-service";

export interface EmailSendMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export interface EmailSendResult {
  success: boolean;
  provider: string;
  messageId?: string;
  error?: string;
  retryable?: boolean;
  skipped?: boolean;
}

export interface EmailProvider {
  readonly name: string;
  isConfigured(): Promise<boolean>;
  send(message: EmailSendMessage): Promise<EmailSendResult>;
  verifyConnection(): Promise<{ ok: boolean; provider: string; error?: string }>;
}

export interface SmtpConfigResolved {
  host: string;
  port: number;
  user: string;
  pass: string;
  secure: boolean;
  requireTls: boolean;
  from: string;
  replyTo: string;
}

const DEFAULT_FROM_EMAIL = "district19official@gmail.com";
const DEFAULT_FROM_NAME = "District19";

export function formatSenderAddress(fromName: string, fromEmail: string): string {
  const cleanEmail = fromEmail.trim();
  const cleanName = fromName.trim();
  if (cleanEmail.includes("<") && cleanEmail.includes(">")) {
    return cleanEmail;
  }
  return cleanName ? `${cleanName} <${cleanEmail}>` : cleanEmail;
}

export function sanitizeEmailErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || "Unknown email error");
  return raw
    .replace(/https?:\/\/[^\s]*?(token|code|secret|pass|key)=[^\s&]*/gi, "[REDACTED_LINK]")
    .replace(/(token|password|pass|secret|app_password)[=:]\s*\S+/gi, "$1=[REDACTED]")
    .slice(0, 480);
}

function isRetryableSmtpError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err || "")).toLowerCase();
  const code = (err as { responseCode?: number })?.responseCode;
  if (code && code >= 400 && code < 500) return true;
  if (code && (code === 550 || code === 553)) return false;
  if (
    msg.includes("econnreset") ||
    msg.includes("etimedout") ||
    msg.includes("eai_again") ||
    msg.includes("socket") ||
    msg.includes("timeout") ||
    msg.includes("try again") ||
    msg.includes("rate") ||
    msg.includes("421") ||
    msg.includes("450") ||
    msg.includes("451")
  ) {
    return true;
  }
  return true;
}

export async function resolveSmtpConfig(): Promise<SmtpConfigResolved | null> {
  const settings = await getStoreSettings().catch(() => null);

  const host = (process.env.SMTP_HOST || settings?.smtpHost || "smtp.gmail.com").trim();
  const port = Number(process.env.SMTP_PORT || settings?.smtpPort || 587);
  const user = (process.env.SMTP_USER || settings?.smtpUser || "").trim();
  const rawPass = (process.env.SMTP_PASS || settings?.smtpPassword || "").trim();
  // Google App Passwords are often entered with spaces (e.g. "abcd efgh ijkl mnop")
  const pass = rawPass.replace(/\s+/g, "");

  if (!host || !user || !pass) {
    return null;
  }

  const fromName = (process.env.EMAIL_FROM_NAME || settings?.mailFromName || DEFAULT_FROM_NAME).trim();
  const fromAddress = (
    process.env.EMAIL_FROM ||
    settings?.mailFromAddress ||
    process.env.SMTP_USER ||
    DEFAULT_FROM_EMAIL
  ).trim();
  const from = formatSenderAddress(fromName, fromAddress);
  const replyTo = (settings?.mailReplyTo || DEFAULT_FROM_EMAIL).trim();
  const normalizedPort = Number.isFinite(port) && port > 0 ? port : 587;
  const secure = normalizedPort === 465;

  return {
    host,
    port: normalizedPort,
    user,
    pass,
    secure,
    requireTls: !secure, // Port 587 enforces STARTTLS
    from,
    replyTo,
  };
}

let cachedSig = "";
let cachedTransporter: Transporter | null = null;

export function resetEmailTransporterCache() {
  cachedSig = "";
  cachedTransporter = null;
}

async function getTransporter(): Promise<{ transporter: Transporter; config: SmtpConfigResolved } | null> {
  const config = await resolveSmtpConfig();
  if (!config) return null;

  const sig = `${config.host}:${config.port}:${config.user}:${config.pass.length}:${config.secure}`;
  if (!cachedTransporter || cachedSig !== sig) {
    cachedTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      requireTLS: config.requireTls,
      connectionTimeout: 6000,
      greetingTimeout: 6000,
      socketTimeout: 10000,
      auth: {
        user: config.user,
        pass: config.pass,
      },
      tls: {
        minVersion: "TLSv1.2",
      },
    });
    cachedSig = sig;
  }

  return { transporter: cachedTransporter, config };
}

export class GmailSmtpProvider implements EmailProvider {
  readonly name = "gmail";

  async isConfigured(): Promise<boolean> {
    const cfg = await resolveSmtpConfig();
    return cfg !== null;
  }

  async send(message: EmailSendMessage): Promise<EmailSendResult> {
    const resolved = await getTransporter();
    if (!resolved) {
      return {
        success: false,
        provider: this.name,
        skipped: true,
        retryable: false,
        error: "SMTP credentials missing (configure SMTP_USER and SMTP_PASS)",
      };
    }

    try {
      const info = await resolved.transporter.sendMail({
        from: resolved.config.from,
        replyTo: message.replyTo || resolved.config.replyTo,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
        headers: message.headers,
      });

      return {
        success: true,
        provider: this.name,
        messageId: info.messageId,
      };
    } catch (err) {
      return {
        success: false,
        provider: this.name,
        error: sanitizeEmailErrorMessage(err),
        retryable: isRetryableSmtpError(err),
      };
    }
  }

  async verifyConnection(): Promise<{ ok: boolean; provider: string; error?: string }> {
    const resolved = await getTransporter();
    if (!resolved) {
      return {
        ok: false,
        provider: this.name,
        error: "SMTP host, user, and app password must be configured first.",
      };
    }

    try {
      await resolved.transporter.verify();
      return { ok: true, provider: this.name };
    } catch (err) {
      return {
        ok: false,
        provider: this.name,
        error: sanitizeEmailErrorMessage(err),
      };
    }
  }
}

let customProviderOverride: EmailProvider | null = null;

/**
 * Swap the active EmailProvider implementation at runtime or in tests
 * without modifying queue dispatching, templates, or route handlers.
 */
export function setEmailProvider(provider: EmailProvider | null) {
  customProviderOverride = provider;
}

export function getEmailProvider(): EmailProvider {
  if (customProviderOverride) {
    return customProviderOverride;
  }
  const configured = (process.env.EMAIL_PROVIDER || "gmail").toLowerCase().trim();
  switch (configured) {
    case "gmail":
    case "smtp":
    default:
      return new GmailSmtpProvider();
  }
}
