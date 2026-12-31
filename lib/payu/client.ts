import crypto from "crypto";

export type PayuMode = "test" | "live";

export interface PayuConfig {
  merchantKey: string;
  salt: string;
  mode: PayuMode;
}

export interface PayuRequestHashInput {
  key: string;
  txnid: string;
  amount: string;
  productinfo: string;
  firstname: string;
  email: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
  udf4?: string;
  udf5?: string;
  salt: string;
}

export interface PayuResponseHashInput {
  salt: string;
  status: string;
  key: string;
  txnid: string;
  amount: string;
  productinfo: string;
  firstname: string;
  email: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
  udf4?: string;
  udf5?: string;
  additionalCharges?: string;
}

export interface PayuVerifyApiResult {
  verified: boolean;
  status?: string;
  amt?: string;
  mihpayid?: string;
  mode?: string;
  txnid?: string;
  errorMessage?: string;
  raw?: unknown;
}

export function getPayuMode(): PayuMode {
  const raw = (process.env.PAYU_MODE || process.env.PAYU_ENV || "")
    .trim()
    .toLowerCase();
  return raw === "test" || raw === "sandbox" ? "test" : "live";
}

export function getPayuConfig(): PayuConfig | null {
  const merchantKey = process.env.PAYU_MERCHANT_KEY?.trim();
  const salt = (process.env.PAYU_SALT || process.env.PAYU_MERCHANT_SALT)?.trim();
  if (!merchantKey || !salt) {
    return null;
  }
  return {
    merchantKey,
    salt,
    mode: getPayuMode(),
  };
}

export function isPayuConfigured(): boolean {
  return Boolean(getPayuConfig());
}

export function getPayuPaymentUrl(mode: PayuMode = getPayuMode()): string {
  return mode === "live"
    ? "https://secure.payu.in/_payment"
    : "https://test.payu.in/_payment";
}

export function getPayuVerifyUrl(mode: PayuMode = getPayuMode()): string {
  return mode === "live"
    ? "https://info.payu.in/merchant/postservice?form=2"
    : "https://test.payu.in/merchant/postservice?form=2";
}

/**
 * Formats an INR amount consistently to 2 decimal places (PayU standard).
 */
export function formatPayuAmount(amountInr: number): string {
  return Math.max(0, amountInr).toFixed(2);
}

/**
 * Generates a unique PayU-safe alphanumeric transaction ID (<= 25 chars).
 */
export function generatePayuTxnid(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `D19${ts}${rand}`.slice(0, 25);
}

/**
 * Removes pipe delimiters and line breaks so PayU hash segments stay strictly aligned.
 */
export function sanitizePayuField(value?: string | null, maxLen = 100): string {
  return String(value ?? "")
    .replace(/[|\r\n]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function mapMethodToPayuEnforce(method: "UPI" | "CARD" | "NETBANKING"): string {
  if (method === "CARD") return "creditcard|debitcard";
  if (method === "NETBANKING") return "netbanking";
  return "upi";
}

function sha512LowerHex(payload: string): string {
  return crypto.createHash("sha512").update(payload, "utf8").digest("hex").toLowerCase();
}

function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  try {
    const a = Buffer.from(expectedHex.trim().toLowerCase(), "hex");
    const b = Buffer.from(actualHex.trim().toLowerCase(), "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * PayU Official Hosted Checkout Request Hash (SHA-512):
 * sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT)
 */
export function computePayuRequestHash(input: PayuRequestHashInput): string {
  const u1 = input.udf1 ?? "";
  const u2 = input.udf2 ?? "";
  const u3 = input.udf3 ?? "";
  const u4 = input.udf4 ?? "";
  const u5 = input.udf5 ?? "";

  const raw = `${input.key}|${input.txnid}|${input.amount}|${input.productinfo}|${input.firstname}|${input.email}|${u1}|${u2}|${u3}|${u4}|${u5}||||||${input.salt}`;
  return sha512LowerHex(raw);
}

/**
 * PayU Official Reverse Hash (Response / Webhook SHA-512):
 * Standard:           sha512(SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key)
 * Additional Charges: sha512(additionalCharges|SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key)
 */
export function computePayuResponseHash(input: PayuResponseHashInput): string {
  const u1 = input.udf1 ?? "";
  const u2 = input.udf2 ?? "";
  const u3 = input.udf3 ?? "";
  const u4 = input.udf4 ?? "";
  const u5 = input.udf5 ?? "";

  const base = `${input.salt}|${input.status}||||||${u5}|${u4}|${u3}|${u2}|${u1}|${input.email}|${input.firstname}|${input.productinfo}|${input.amount}|${input.txnid}|${input.key}`;
  const full = input.additionalCharges?.trim()
    ? `${input.additionalCharges.trim()}|${base}`
    : base;

  return sha512LowerHex(full);
}

export function verifyPayuResponseHash(
  payload: Record<string, string | undefined>,
  config?: PayuConfig | null
): boolean {
  const resolved = config ?? getPayuConfig();
  if (!resolved) return false;

  const incomingHash = String(payload.hash || "").trim();
  const txnid = String(payload.txnid || "").trim();
  const status = String(payload.status || "").trim();
  if (!incomingHash || !txnid || !status) return false;

  if (payload.key && payload.key.trim() !== resolved.merchantKey) {
    return false;
  }

  const additionalCharges =
    payload.additionalCharges?.trim() || payload.additional_charges?.trim() || "";

  const expectedHash = computePayuResponseHash({
    salt: resolved.salt,
    status,
    key: payload.key?.trim() || resolved.merchantKey,
    txnid,
    amount: String(payload.amount || ""),
    productinfo: String(payload.productinfo || ""),
    firstname: String(payload.firstname || ""),
    email: String(payload.email || ""),
    udf1: String(payload.udf1 || ""),
    udf2: String(payload.udf2 || ""),
    udf3: String(payload.udf3 || ""),
    udf4: String(payload.udf4 || ""),
    udf5: String(payload.udf5 || ""),
    additionalCharges: additionalCharges || undefined,
  });

  return timingSafeHexEqual(expectedHash, incomingHash);
}

/**
 * Queries PayU's server-to-server `verify_payment` API before marking an order paid.
 * Hash formula: sha512(key|command|var1|SALT)
 */
export async function verifyPayuPaymentWithApi(
  txnid: string,
  expectedAmountInr?: number
): Promise<PayuVerifyApiResult> {
  const config = getPayuConfig();
  if (!config) {
    return { verified: false, errorMessage: "PayU is not configured on the server." };
  }

  const command = "verify_payment";
  const var1 = txnid.trim();
  const hash = sha512LowerHex(`${config.merchantKey}|${command}|${var1}|${config.salt}`);

  const body = new URLSearchParams({
    key: config.merchantKey,
    command,
    var1,
    hash,
  });

  try {
    const res = await fetch(getPayuVerifyUrl(config.mode), {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        verified: false,
        errorMessage: `PayU verify_payment HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      status?: number;
      msg?: string;
      transaction_details?: Record<string, Record<string, unknown>>;
    };

    const txnRecord = data?.transaction_details?.[var1];
    if (Number(data?.status) !== 1 || !txnRecord || typeof txnRecord !== "object") {
      return {
        verified: false,
        errorMessage: data?.msg || "Transaction not verified by PayU.",
        raw: data,
      };
    }

    const txnStatus = String(txnRecord.status || "").trim().toLowerCase();
    const txnAmtStr = String(txnRecord.amt ?? txnRecord.amount ?? "").trim();
    const txnAmt = Number(txnAmtStr);
    const mihpayid = txnRecord.mihpayid ? String(txnRecord.mihpayid) : undefined;
    const mode = txnRecord.mode ? String(txnRecord.mode) : undefined;
    const returnedTxnid = txnRecord.txnid ? String(txnRecord.txnid) : var1;

    if (returnedTxnid !== var1 || txnStatus !== "success") {
      return {
        verified: false,
        status: txnStatus,
        amt: txnAmtStr,
        mihpayid,
        mode,
        txnid: returnedTxnid,
        errorMessage: `PayU returned transaction status '${txnStatus || "unknown"}'.`,
        raw: data,
      };
    }

    if (
      typeof expectedAmountInr === "number" &&
      (!Number.isFinite(txnAmt) || Math.abs(txnAmt - expectedAmountInr) > 0.01)
    ) {
      return {
        verified: false,
        status: txnStatus,
        amt: txnAmtStr,
        mihpayid,
        mode,
        txnid: returnedTxnid,
        errorMessage: "Verified PayU amount does not match order total.",
        raw: data,
      };
    }

    return {
      verified: true,
      status: txnStatus,
      amt: txnAmtStr,
      mihpayid,
      mode,
      txnid: returnedTxnid,
      raw: data,
    };
  } catch (err) {
    return {
      verified: false,
      errorMessage: err instanceof Error ? err.message : "Failed calling PayU verify_payment API.",
    };
  }
}

export function getRequestOrigin(req: Request): string {
  const explicitBase = process.env.APP_BASE_URL?.trim();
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

/**
 * Parses PayU form-urlencoded or JSON callback/webhook payloads uniformly.
 */
export async function parsePayuCallbackPayload(
  req: Request
): Promise<Record<string, string>> {
  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  const raw = await req.text();
  const out: Record<string, string> = {};

  if (!raw.trim()) return out;

  if (contentType.includes("application/json") || raw.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        if (v !== null && v !== undefined) {
          out[k] = String(v);
        }
      }
      return out;
    } catch {
      /* fallback to URLSearchParams */
    }
  }

  const params = new URLSearchParams(raw);
  params.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}
