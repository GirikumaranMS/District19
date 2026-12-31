import crypto from "crypto";

export type CashfreeEnv = "sandbox" | "production";

export interface CashfreeConfig {
  clientId: string;
  clientSecret: string;
  webhookSecret: string;
  env: CashfreeEnv;
  apiVersion: string;
}

export interface CashfreeCreateOrderResponse {
  cf_order_id: string | number;
  order_id: string;
  order_status: string;
  order_amount: number;
  order_currency: string;
  payment_session_id: string;
}

export interface CashfreeOrderDetails {
  cf_order_id?: string | number;
  order_id: string;
  order_status: string;
  order_amount: number;
  order_currency: string;
  payment_session_id?: string;
}

export interface CashfreePaymentAttempt {
  cf_payment_id?: string | number;
  order_id?: string;
  payment_status?: string;
  payment_amount?: number;
  payment_currency?: string;
  payment_group?: string;
  payment_message?: string;
  payment_method?: Record<string, unknown>;
}

const CASHFREE_API_VERSION = "2023-08-01";

export function getCashfreeEnv(): CashfreeEnv {
  const base = process.env.CASHFREE_BASE?.trim().toLowerCase();
  if (base?.includes("sandbox")) return "sandbox";
  if (base?.includes("api.cashfree.com")) return "production";

  const raw = (process.env.CASHFREE_ENV || process.env.CASHFREE_MODE || "")
    .trim()
    .toLowerCase();
  return raw === "sandbox" || raw === "test" ? "sandbox" : "production";
}

export function getCashfreeConfig(): CashfreeConfig | null {
  const clientId = (process.env.CASHFREE_CLIENT_ID || process.env.CASHFREE_APP_ID)?.trim();
  const clientSecret = (
    process.env.CASHFREE_CLIENT_SECRET || process.env.CASHFREE_SECRET_KEY
  )?.trim();

  if (!clientId || !clientSecret) {
    return null;
  }

  const webhookSecret = process.env.CASHFREE_WEBHOOK_SECRET?.trim() || clientSecret;

  return {
    clientId,
    clientSecret,
    webhookSecret,
    env: getCashfreeEnv(),
    apiVersion: CASHFREE_API_VERSION,
  };
}

export function isCashfreeConfigured(): boolean {
  return Boolean(getCashfreeConfig());
}

export function getCashfreeBaseUrl(env: CashfreeEnv = getCashfreeEnv()): string {
  const explicitBase = process.env.CASHFREE_BASE?.trim();
  if (explicitBase) {
    return explicitBase.replace(/\/$/, "");
  }
  return env === "sandbox" ? "https://sandbox.cashfree.com/pg" : "https://api.cashfree.com/pg";
}

export function getRequestOrigin(req: Request): string {
  const explicitBase = (process.env.SITE_URL || process.env.APP_BASE_URL)?.trim();
  if (explicitBase) {
    return explicitBase.replace(/\/$/, "");
  }
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const fwdProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (fwdHost) {
    return `${fwdProto}://${fwdHost}`;
  }
  try {
    const parsed = new URL(req.url);
    if (parsed.origin && parsed.origin !== "null") {
      return parsed.origin;
    }
  } catch {
    /* ignore */
  }
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

function buildAuthHeaders(config: CashfreeConfig): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "x-api-version": config.apiVersion,
    "x-client-id": config.clientId,
    "x-client-secret": config.clientSecret,
  };
}

export async function createCashfreeOrder(params: {
  orderId: string;
  orderAmountInr: number;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  returnUrl: string;
  notifyUrl: string;
  orderNote?: string;
}): Promise<CashfreeCreateOrderResponse> {
  const config = getCashfreeConfig();
  if (!config) {
    throw new Error("CASHFREE_CLIENT_ID or CASHFREE_CLIENT_SECRET is missing on the server.");
  }

  const digits = params.customerPhone.replace(/\D/g, "");
  const cleanPhone = digits.length >= 10 ? digits.slice(-10) : digits || "9999999999";
  const cleanCustomerId =
    params.customerId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || `cust_${cleanPhone}`;

  const res = await fetch(`${getCashfreeBaseUrl(config.env)}/orders`, {
    method: "POST",
    headers: buildAuthHeaders(config),
    body: JSON.stringify({
      order_id: params.orderId.slice(0, 50),
      order_amount: Number(Math.max(1, params.orderAmountInr).toFixed(2)),
      order_currency: "INR",
      customer_details: {
        customer_id: cleanCustomerId,
        customer_name: params.customerName.trim().slice(0, 100) || "District19 Customer",
        customer_email: params.customerEmail.trim().slice(0, 100),
        customer_phone: cleanPhone,
      },
      order_meta: {
        return_url: params.returnUrl,
        notify_url: params.notifyUrl,
      },
      ...(params.orderNote ? { order_note: params.orderNote.slice(0, 200) } : {}),
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Cashfree create order failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as CashfreeCreateOrderResponse;
  if (!data?.payment_session_id) {
    throw new Error("Cashfree create order response missing payment_session_id.");
  }
  return data;
}

export async function fetchCashfreeOrder(orderId: string): Promise<CashfreeOrderDetails | null> {
  const config = getCashfreeConfig();
  if (!config || !orderId.trim()) return null;

  const res = await fetch(
    `${getCashfreeBaseUrl(config.env)}/orders/${encodeURIComponent(orderId.trim())}`,
    {
      method: "GET",
      headers: buildAuthHeaders(config),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    return null;
  }

  return (await res.json()) as CashfreeOrderDetails;
}

export async function fetchCashfreeOrderPayments(
  orderId: string
): Promise<CashfreePaymentAttempt[]> {
  const config = getCashfreeConfig();
  if (!config || !orderId.trim()) return [];

  const res = await fetch(
    `${getCashfreeBaseUrl(config.env)}/orders/${encodeURIComponent(orderId.trim())}/payments`,
    {
      method: "GET",
      headers: buildAuthHeaders(config),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    return [];
  }

  const parsed = await res.json().catch(() => []);
  return Array.isArray(parsed) ? (parsed as CashfreePaymentAttempt[]) : [];
}

/**
 * Verifies Cashfree Webhook Signature (PG v2023-08-01):
 * Base64(HMAC_SHA256(webhookSecret, x-webhook-timestamp + rawBody))
 */
export function verifyCashfreeWebhookSignature(params: {
  rawBody: string;
  timestamp: string | null | undefined;
  signature: string | null | undefined;
  secret?: string | null;
}): boolean {
  const ts = params.timestamp?.trim();
  const sig = params.signature?.trim();
  const rawBody = params.rawBody;
  if (!ts || !sig || !rawBody) return false;

  const resolvedSecret =
    params.secret?.trim() ||
    getCashfreeConfig()?.webhookSecret ||
    process.env.CASHFREE_WEBHOOK_SECRET?.trim() ||
    process.env.CASHFREE_CLIENT_SECRET?.trim() ||
    process.env.CASHFREE_SECRET_KEY?.trim();

  if (!resolvedSecret) return false;

  const expected = crypto
    .createHmac("sha256", resolvedSecret)
    .update(`${ts}${rawBody}`, "utf8")
    .digest("base64");

  try {
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(sig, "utf8");
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
