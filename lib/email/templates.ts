export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const SUPPORT_EMAIL = "district19official@gmail.com";

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getBaseAppUrl(): string {
  return (
    process.env.APP_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.SITE_URL ||
    "https://district19.in"
  ).replace(/\/$/, "");
}

export function formatInr(amount: number): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return "₹0";
  const rounded = Math.round(num * 100) / 100;
  return `₹${rounded.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatOrderNumber(orderNumber: string): string {
  const clean = String(orderNumber || "").trim().replace(/^#+/, "");
  return clean ? `#${clean}` : "#Order";
}

export function formatShippingAddressLine(rawAddress: unknown): string {
  if (!rawAddress) return "Address on file";
  let parsed: Record<string, unknown> | null = null;
  if (typeof rawAddress === "string") {
    try {
      const obj = JSON.parse(rawAddress);
      if (obj && typeof obj === "object") parsed = obj as Record<string, unknown>;
    } catch {
      return rawAddress.trim() || "Address on file";
    }
  } else if (typeof rawAddress === "object") {
    parsed = rawAddress as Record<string, unknown>;
  }

  if (!parsed) return "Address on file";

  const street = [parsed.addressLine1, parsed.street, parsed.addressLine2, parsed.apartment]
    .filter((v) => typeof v === "string" && v.trim())
    .map((v) => String(v).trim())
    .join(", ");
  const city = typeof parsed.city === "string" ? parsed.city.trim() : "";
  const district = typeof parsed.district === "string" ? parsed.district.trim() : "";
  const state = typeof parsed.state === "string" ? parsed.state.trim() : "";
  const pincode = typeof (parsed.pincode ?? parsed.postalCode) === "string"
    ? String(parsed.pincode ?? parsed.postalCode).trim()
    : "";

  const locality = [
    street,
    city || district,
    [state, pincode].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");

  return locality || "Address on file";
}

export interface DetailRow {
  label: string;
  value: string;
  emphasize?: boolean;
}

function renderCardEmail({
  preheader,
  heading,
  leadParagraphs,
  progressBarHtml,
  heroImageHtml,
  detailRows,
  postCardParagraphs,
  ctaLabel,
  ctaHref,
  unsubscribeUrl,
}: {
  preheader: string;
  heading: string;
  leadParagraphs?: string[];
  progressBarHtml?: string;
  heroImageHtml?: string;
  detailRows?: DetailRow[];
  postCardParagraphs?: string[];
  ctaLabel?: string;
  ctaHref?: string;
  unsubscribeUrl?: string;
}): string {
  const leadHtml = (leadParagraphs || [])
    .map(
      (line) =>
        `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#D4D4D4;font-family:${FONT_STACK};">${escapeHtml(
          line
        )}</p>`
    )
    .join("");

  const rowsHtml =
    detailRows && detailRows.length > 0
      ? `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#1A1A1A;border-radius:8px;border:1px solid #262626;margin:4px 0 22px;">
        <tr>
          <td style="padding:16px 20px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
              ${detailRows
                .map((row, idx) => {
                  const isLast = idx === detailRows.length - 1;
                  const padBottom = isLast ? "0" : "12px";
                  const labelColor = row.emphasize ? "#FFFFFF" : "#A3A3A3";
                  const labelWeight = row.emphasize ? "700" : "400";
                  return `
                  <tr>
                    <td align="left" valign="top" style="padding:0 12px ${padBottom} 0;font-size:14px;line-height:1.5;color:${labelColor};font-weight:${labelWeight};font-family:${FONT_STACK};">
                      ${escapeHtml(row.label)}
                    </td>
                    <td align="right" valign="top" style="padding:0 0 ${padBottom} 12px;font-size:14px;line-height:1.5;color:#FFFFFF;font-weight:${
                      row.emphasize ? "700" : "500"
                    };font-family:${FONT_STACK};word-break:break-word;">
                      ${escapeHtml(row.value)}
                    </td>
                  </tr>`;
                })
                .join("")}
            </table>
          </td>
        </tr>
      </table>`
      : "";

  const postCardHtml = (postCardParagraphs || [])
    .map(
      (line) =>
        `<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#E5E5E5;font-family:${FONT_STACK};white-space:pre-line;">${escapeHtml(
          line
        )}</p>`
    )
    .join("");

  const ctaHtml =
    ctaLabel && ctaHref
      ? `
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 0;">
        <tr>
          <td align="center" bgcolor="#FBBF24" style="border-radius:8px;background-color:#FBBF24;">
            <a href="${escapeHtml(
              ctaHref
            )}" target="_blank" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;line-height:1.2;color:#000000;text-decoration:none;border-radius:8px;font-family:${FONT_STACK};">
              ${escapeHtml(ctaLabel)}
            </a>
          </td>
        </tr>
      </table>`
      : "";

  const unsubscribeHtml = unsubscribeUrl
    ? ` &middot; <a href="${escapeHtml(
        unsubscribeUrl
      )}" target="_blank" style="color:#A3A3A3;text-decoration:underline;">Unsubscribe</a>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>${escapeHtml(heading)} — District19</title>
</head>
<body style="margin:0;padding:0;background-color:#000000;color:#FFFFFF;font-family:${FONT_STACK};-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    ${escapeHtml(preheader)}
  </div>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#000000;">
    <tr>
      <td align="center" style="padding:28px 14px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:580px;background-color:#111111;border:1px solid #262626;border-radius:12px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:26px 28px 20px;">
              <div style="font-size:21px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;line-height:1;font-family:${FONT_STACK};">
                <span style="color:#FFFFFF;">DISTRICT</span><span style="color:#FBBF24;">19</span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="height:2px;line-height:2px;font-size:0;background-color:#FBBF24;">&nbsp;</td>
          </tr>
          <!-- Main Body -->
          <tr>
            <td style="padding:28px 28px 30px;">
              <h1 style="margin:0 0 14px;font-size:26px;font-weight:800;line-height:1.25;letter-spacing:-0.01em;color:#FFFFFF;font-family:${FONT_STACK};">
                ${escapeHtml(heading)}
              </h1>
              ${leadHtml}
              ${progressBarHtml || ""}
              ${heroImageHtml || ""}
              ${rowsHtml}
              ${postCardHtml}
              ${ctaHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:20px 28px 24px;border-top:1px solid #262626;background-color:#111111;">
              <p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#A3A3A3;font-family:${FONT_STACK};">
                Need help? <a href="mailto:${SUPPORT_EMAIL}" style="color:#A3A3A3;text-decoration:none;">${SUPPORT_EMAIL}</a>
              </p>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#737373;font-family:${FONT_STACK};">
                District19 &middot; <a href="${escapeHtml(
                  getBaseAppUrl()
                )}" target="_blank" style="color:#737373;text-decoration:none;">district19.in</a>${unsubscribeHtml}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// 1. Welcome Email
// ---------------------------------------------------------------------------
export function buildWelcomeEmail(params: { name: string }): RenderedEmailTemplate {
  const firstName = (params.name || "there").trim().split(/\s+/)[0] || "there";
  const shopUrl = `${getBaseAppUrl()}/shop`;
  const heading = "Welcome to District19";
  const subject = "Welcome to District19";
  const lines = [
    `Hi ${firstName}, your account is ready.`,
    "Save your wishlist, track orders and check out faster.",
  ];

  return {
    subject,
    html: renderCardEmail({
      preheader: `Hi ${firstName}, your District19 account is ready.`,
      heading,
      leadParagraphs: lines,
      ctaLabel: "Start shopping",
      ctaHref: shopUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      ...lines,
      "",
      `Start shopping: ${shopUrl}`,
      "",
      `Need help? ${SUPPORT_EMAIL}`,
      "District19 · district19.in",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// 2. Password Reset Email (30-min expiry, single use)
// ---------------------------------------------------------------------------
export function buildPasswordResetEmail(params: {
  name?: string;
  resetUrl: string;
  expiryMinutes?: number;
}): RenderedEmailTemplate {
  const mins = params.expiryMinutes ?? 30;
  const heading = "Reset your password";
  const subject = "Reset your District19 password";
  const lines = [
    "We received a request to reset your password.",
    `This link works once and expires in ${mins} minutes.`,
    "Did not ask for this? Ignore this email. Your password stays the same.",
  ];

  return {
    subject,
    html: renderCardEmail({
      preheader: `Reset your District19 password (expires in ${mins} minutes).`,
      heading,
      leadParagraphs: lines,
      ctaLabel: "Reset password",
      ctaHref: params.resetUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      ...lines,
      "",
      `Reset password: ${params.resetUrl}`,
      "",
      `Need help? ${SUPPORT_EMAIL}`,
      "District19 · district19.in",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// 3. Order Placed (Confirmed after Payment Verified)
// ---------------------------------------------------------------------------
export interface OrderEmailLineItem {
  productName: string;
  color?: string | null;
  size?: string | null;
  quantity: number;
  price?: number | null;
  unitPrice?: number | null;
  total?: number | null;
  totalPrice?: number | null;
}

function resolveLineItemTotal(item: OrderEmailLineItem): number {
  if (item.totalPrice != null) return Number(item.totalPrice);
  if (item.total != null) return Number(item.total);
  return Number(item.unitPrice ?? item.price ?? 0) * Number(item.quantity || 1);
}

export function formatOrderItemLabel(item: OrderEmailLineItem): string {
  const attrs = [item.color, item.size].filter((x) => typeof x === "string" && x.trim());
  const variant = attrs.length === 2
    ? `, ${attrs[0]} (${attrs[1]})`
    : attrs.length === 1
      ? ` (${attrs[0]})`
      : "";
  return `${item.productName}${variant} × ${item.quantity}`;
}

export function buildOrderConfirmedEmail(params: {
  orderNumber: string;
  customerName: string;
  items: OrderEmailLineItem[];
  shippingFee?: number;
  discount?: number;
  total: number;
  shippingAddress: unknown;
}): RenderedEmailTemplate {
  const displayNo = formatOrderNumber(params.orderNumber);
  const firstName = (params.customerName || "Customer").trim().split(/\s+/)[0] || "Customer";
  const orderUrl = `${getBaseAppUrl()}/track-order?order=${encodeURIComponent(params.orderNumber.replace(/^#+/, ""))}`;
  const addrLine = formatShippingAddressLine(params.shippingAddress);
  const shippingFee = Number(params.shippingFee || 0);
  const discount = Number(params.discount || 0);

  const detailRows: DetailRow[] = params.items.map((item) => {
    const lineAmount = resolveLineItemTotal(item);
    return {
      label: formatOrderItemLabel(item),
      value: formatInr(lineAmount),
    };
  });

  if (discount > 0) {
    detailRows.push({
      label: "Discount",
      value: `-${formatInr(discount)}`,
    });
  }

  detailRows.push({
    label: "Shipping",
    value: shippingFee > 0 ? formatInr(shippingFee) : "Free",
  });

  detailRows.push({
    label: "Total",
    value: formatInr(params.total),
    emphasize: true,
  });

  detailRows.push({
    label: "Deliver to",
    value: addrLine,
  });

  const heading = "Order confirmed";
  const subtitle = `Order ${displayNo} · Thank you, ${firstName}.`;
  const subject = `Order ${displayNo} confirmed — District19`;

  return {
    subject,
    html: renderCardEmail({
      preheader: `Order ${displayNo} confirmed — Total ${formatInr(params.total)}`,
      heading,
      leadParagraphs: [subtitle],
      detailRows,
      ctaLabel: "View order",
      ctaHref: orderUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      subtitle,
      "",
      ...detailRows.map((r) => `${r.label}: ${r.value}`),
      "",
      `View order: ${orderUrl}`,
      "",
      `Need help? ${SUPPORT_EMAIL}`,
      "District19 · district19.in",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// 4. Order Status Update (PACKED, SHIPPED, OUT_FOR_DELIVERY, DELIVERED)
// ---------------------------------------------------------------------------
export function buildOrderStatusEmail(params: {
  orderNumber: string;
  customerName?: string;
  status: string;
  trackingNumber?: string | null;
  courierName?: string | null;
  note?: string | null;
}): RenderedEmailTemplate {
  const displayNo = formatOrderNumber(params.orderNumber);
  const normalized = String(params.status || "").toUpperCase().trim();
  const trackUrl = `${getBaseAppUrl()}/track-order?order=${encodeURIComponent(params.orderNumber.replace(/^#+/, ""))}`;

  let heading = "Order status update";
  let subtitle = `Order ${displayNo} status updated to ${normalized}.`;
  let subject = `Order ${displayNo} update — District19`;
  let activeStep = 1; // 1=Placed, 2=Packed, 3=Shipped, 4=Delivered

  if (normalized === "PACKED") {
    heading = "Your order has packed";
    subtitle = `Order ${displayNo} is packed and ready for dispatch.`;
    subject = `Order ${displayNo} has been packed — District19`;
    activeStep = 2;
  } else if (normalized === "SHIPPED") {
    heading = "Your order has shipped";
    subtitle = `Order ${displayNo} is on its way.`;
    subject = `Order ${displayNo} has shipped — District19`;
    activeStep = 3;
  } else if (normalized === "OUT_FOR_DELIVERY") {
    heading = "Your order is out for delivery";
    subtitle = `Order ${displayNo} is out for delivery today.`;
    subject = `Order ${displayNo} is out for delivery — District19`;
    activeStep = 3;
  } else if (normalized === "DELIVERED") {
    heading = "Your order has been delivered";
    subtitle = `Order ${displayNo} has been delivered.`;
    subject = `Order ${displayNo} delivered — District19`;
    activeStep = 4;
  }

  const steps = ["Placed", "Packed", "Shipped", "Delivered"];
  const progressBarHtml = `
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:6px 0 20px;">
      <tr>
        ${steps
          .map((label, idx) => {
            const done = idx + 1 <= activeStep;
            const barColor = done ? "#FBBF24" : "#2A2A2A";
            const textColor = done ? "#F5F5F5" : "#A3A3A3";
            const padRight = idx === steps.length - 1 ? "0" : "8px";
            return `
            <td width="25%" valign="top" style="padding-right:${padRight};">
              <div style="height:4px;line-height:4px;font-size:0;background-color:${barColor};border-radius:2px;margin-bottom:8px;">&nbsp;</div>
              <div style="font-size:12px;line-height:1.3;color:${textColor};font-family:${FONT_STACK};">${escapeHtml(
                label
              )}</div>
            </td>`;
          })
          .join("")}
      </tr>
    </table>`;

  const detailRows: DetailRow[] = [];
  if (normalized === "OUT_FOR_DELIVERY") {
    detailRows.push({ label: "Delivery status", value: "Out for delivery" });
  }
  if (params.courierName) {
    detailRows.push({ label: "Courier", value: params.courierName });
  }
  if (params.trackingNumber) {
    detailRows.push({ label: "Tracking number", value: params.trackingNumber });
  }
  if (detailRows.length === 0) {
    detailRows.push({
      label: "Status",
      value: normalized === "PACKED"
        ? "Packed at warehouse"
        : normalized === "DELIVERED"
          ? "Delivered"
          : normalized === "SHIPPED"
            ? "In transit"
            : normalized,
    });
  }
  if (params.note) {
    detailRows.push({ label: "Note", value: params.note });
  }

  return {
    subject,
    html: renderCardEmail({
      preheader: subtitle,
      heading,
      leadParagraphs: [subtitle],
      progressBarHtml,
      detailRows,
      ctaLabel: "Track order",
      ctaHref: trackUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      subtitle,
      `Progress: ${steps.map((s, i) => (i + 1 <= activeStep ? `[x] ${s}` : `[ ] ${s}`)).join("  ")}`,
      "",
      ...detailRows.map((r) => `${r.label}: ${r.value}`),
      "",
      `Track order: ${trackUrl}`,
      "",
      `Need help? ${SUPPORT_EMAIL}`,
      "District19 · district19.in",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// 5. Order Cancelled & Refund Completed
// ---------------------------------------------------------------------------
export function buildOrderCancelledOrRefundEmail(params: {
  orderNumber: string;
  items: OrderEmailLineItem[];
  refundAmount: number;
  refundMethod?: string | null;
  refundStatus: string; // e.g. "Initiated", "Completed", "Not charged"
  isRefundCompletionNotice?: boolean;
}): RenderedEmailTemplate {
  const displayNo = formatOrderNumber(params.orderNumber);
  const viewUrl = `${getBaseAppUrl()}/track-order?order=${encodeURIComponent(params.orderNumber.replace(/^#+/, ""))}`;

  const heading = params.isRefundCompletionNotice ? "Refund completed" : "Order cancelled";
  const subtitle = params.isRefundCompletionNotice
    ? `Your refund for order ${displayNo} has been completed.`
    : `Order ${displayNo} has been cancelled.`;
  const subject = params.isRefundCompletionNotice
    ? `Refund completed for order ${displayNo} — District19`
    : `Order ${displayNo} cancelled — District19`;

  const detailRows: DetailRow[] = params.items.map((item) => {
    const lineAmount = resolveLineItemTotal(item);
    return {
      label: formatOrderItemLabel(item),
      value: formatInr(lineAmount),
    };
  });

  detailRows.push({
    label: "Refund amount",
    value: formatInr(params.refundAmount),
  });
  detailRows.push({
    label: "Refund to",
    value: params.refundMethod || "Original payment method",
  });
  detailRows.push({
    label: "Refund status",
    value: params.refundStatus || "Initiated",
  });

  return {
    subject,
    html: renderCardEmail({
      preheader: `${subtitle} Refund status: ${params.refundStatus}`,
      heading,
      leadParagraphs: [subtitle],
      detailRows,
      ctaLabel: "View refund",
      ctaHref: viewUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      subtitle,
      "",
      ...detailRows.map((r) => `${r.label}: ${r.value}`),
      "",
      `View refund: ${viewUrl}`,
      "",
      `Need help? ${SUPPORT_EMAIL}`,
      "District19 · district19.in",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// 6. Payment Failed (with Retry Link)
// ---------------------------------------------------------------------------
export function buildPaymentFailedEmail(params: {
  orderNumber: string;
  customerName?: string;
  amount: number;
  reason?: string | null;
  retryUrl?: string;
}): RenderedEmailTemplate {
  const displayNo = formatOrderNumber(params.orderNumber);
  const retryUrl =
    params.retryUrl ||
    `${getBaseAppUrl()}/checkout?retryOrder=${encodeURIComponent(params.orderNumber.replace(/^#+/, ""))}`;
  const heading = "Payment failed";
  const subtitle = `Payment for order ${displayNo} did not go through.`;
  const subject = `Payment failed for order ${displayNo} — District19`;

  const detailRows: DetailRow[] = [
    { label: "Order", value: displayNo },
    { label: "Amount", value: formatInr(params.amount), emphasize: true },
    {
      label: "Reason",
      value: (params.reason || "Payment was cancelled or declined by your bank.").slice(0, 140),
    },
  ];

  return {
    subject,
    html: renderCardEmail({
      preheader: `Payment failed for order ${displayNo}. Retry your payment anytime.`,
      heading,
      leadParagraphs: [
        subtitle,
        "Your items are not charged. You can retry checkout safely below.",
      ],
      detailRows,
      ctaLabel: "Retry payment",
      ctaHref: retryUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      subtitle,
      "Your items are not charged. You can retry checkout safely using the link below.",
      "",
      ...detailRows.map((r) => `${r.label}: ${r.value}`),
      "",
      `Retry payment: ${retryUrl}`,
      "",
      `Need help? ${SUPPORT_EMAIL}`,
      "District19 · district19.in",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// 7. Query Received & Query Reply (with Ticket Number)
// ---------------------------------------------------------------------------
export function buildQueryReceivedEmail(params: {
  ticketNumber: string;
  customerName: string;
  subject: string;
  question: string;
}): RenderedEmailTemplate {
  const ticket = params.ticketNumber.startsWith("#") ? params.ticketNumber : `#${params.ticketNumber}`;
  const cleanTicket = ticket.replace(/^#+/, "");
  const viewUrl = `${getBaseAppUrl()}/contact?ticket=${encodeURIComponent(cleanTicket)}`;
  const firstName = (params.customerName || "there").trim().split(/\s+/)[0] || "there";
  const heading = "We received your query";
  const lead = `Ticket ${ticket} · ${params.subject}`;
  const bodyNote = `Hi ${firstName}, thanks for reaching out. Our support team has logged your query and will reply shortly.`;

  return {
    subject: `Query received (${ticket}) — District19`,
    html: renderCardEmail({
      preheader: `Ticket ${ticket} received — ${params.subject}`,
      heading,
      leadParagraphs: [lead],
      detailRows: [{ label: "You asked", value: params.question }],
      postCardParagraphs: [bodyNote],
      ctaLabel: "View conversation",
      ctaHref: viewUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      lead,
      `You asked: ${params.question}`,
      "",
      bodyNote,
      "",
      `View conversation: ${viewUrl}`,
      "",
      `Need help? ${SUPPORT_EMAIL}`,
      "District19 · district19.in",
    ].join("\n"),
  };
}

export function buildQueryReplyEmail(params: {
  ticketNumber: string;
  customerName: string;
  subject: string;
  question: string;
  replyText: string;
}): RenderedEmailTemplate {
  const ticket = params.ticketNumber.startsWith("#") ? params.ticketNumber : `#${params.ticketNumber}`;
  const cleanTicket = ticket.replace(/^#+/, "");
  const viewUrl = `${getBaseAppUrl()}/contact?ticket=${encodeURIComponent(cleanTicket)}`;
  const heading = "We replied to your query";
  const lead = `Ticket ${ticket} · ${params.subject}`;

  return {
    subject: `Re: ${params.subject} (${ticket}) — District19`,
    html: renderCardEmail({
      preheader: `District19 replied to ticket ${ticket}: ${params.subject}`,
      heading,
      leadParagraphs: [lead],
      detailRows: [{ label: "You asked", value: params.question }],
      postCardParagraphs: [params.replyText],
      ctaLabel: "View conversation",
      ctaHref: viewUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      lead,
      `You asked: ${params.question}`,
      "",
      params.replyText,
      "",
      `View conversation: ${viewUrl}`,
      "",
      `Need help? ${SUPPORT_EMAIL}`,
      "District19 · district19.in",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// 8. New Arrivals ("Just dropped" — opted-in customers + unsubscribe link)
// ---------------------------------------------------------------------------
export function buildNewArrivalEmail(params: {
  productName: string;
  price: number;
  productUrl: string;
  imageUrl?: string | null;
  unsubscribeUrl: string;
}): RenderedEmailTemplate {
  const heading = "Just dropped";
  const subtitle = "A new tee has landed.";
  const priceDisplay = formatInr(params.price);

  const heroImageHtml = params.imageUrl
    ? `
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#1A1A1A;border-radius:8px;overflow:hidden;border:1px solid #262626;margin:4px 0 12px;">
      <tr>
        <td align="center" style="padding:0;">
          <img src="${escapeHtml(params.imageUrl)}" alt="${escapeHtml(
            params.productName
          )}" width="524" style="display:block;width:100%;max-width:524px;height:auto;max-height:360px;object-fit:cover;border:0;border-radius:8px;" />
        </td>
      </tr>
    </table>`
    : `
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#1A1A1A;border-radius:8px;border:1px solid #262626;margin:4px 0 12px;">
      <tr>
        <td align="center" style="padding:48px 20px;color:#A3A3A3;font-size:14px;font-family:${FONT_STACK};">
          ${escapeHtml(params.productName)}
        </td>
      </tr>
    </table>`;

  return {
    subject: `Just dropped: ${params.productName} — District19`,
    html: renderCardEmail({
      preheader: `${params.productName} (${priceDisplay}) just dropped on District19.`,
      heading,
      leadParagraphs: [subtitle],
      heroImageHtml,
      detailRows: [{ label: params.productName, value: priceDisplay }],
      ctaLabel: "Shop now",
      ctaHref: params.productUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      subtitle,
      "",
      `${params.productName} — ${priceDisplay}`,
      `Shop now: ${params.productUrl}`,
      "",
      `Unsubscribe from new arrival emails: ${params.unsubscribeUrl}`,
      `Need help? ${SUPPORT_EMAIL}`,
      "District19 · district19.in",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// Test Email & Verification Helpers (Admin Console + Legacy Exports)
// ---------------------------------------------------------------------------
export function buildTestEmail(params: { recipientEmail: string }): RenderedEmailTemplate {
  const heading = "SMTP test email";
  return {
    subject: "District19 Email Test — Gmail SMTP Verified",
    html: renderCardEmail({
      preheader: "Your District19 Gmail SMTP notification system is ready.",
      heading,
      leadParagraphs: [
        "Your District19 email delivery pipeline is connected and active.",
      ],
      detailRows: [
        { label: "Sender", value: `District19 <${SUPPORT_EMAIL}>` },
        { label: "Recipient", value: params.recipientEmail },
        { label: "Transport", value: "smtp.gmail.com:587 (STARTTLS)" },
      ],
      ctaLabel: "Open storefront",
      ctaHref: getBaseAppUrl(),
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      "Your District19 email delivery pipeline is connected and active.",
      `Sender: District19 <${SUPPORT_EMAIL}>`,
      `Recipient: ${params.recipientEmail}`,
      `Storefront: ${getBaseAppUrl()}`,
    ].join("\n"),
  };
}

export function buildEmailVerificationEmail(params: {
  name: string;
  verifyUrl: string;
}): RenderedEmailTemplate {
  const firstName = (params.name || "there").trim().split(/\s+/)[0] || "there";
  const heading = "Verify your email";
  const lines = [
    `Hi ${firstName}, verify your email address to secure your District19 account.`,
    "This verification link expires in 24 hours.",
  ];
  return {
    subject: "Verify your District19 email address",
    html: renderCardEmail({
      preheader: "Verify your District19 email address.",
      heading,
      leadParagraphs: lines,
      ctaLabel: "Verify email",
      ctaHref: params.verifyUrl,
    }),
    text: [
      "DISTRICT19",
      "",
      heading,
      ...lines,
      "",
      `Verify email: ${params.verifyUrl}`,
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// Backwards-compatible HTML exports used across existing callers/tests
// ---------------------------------------------------------------------------
export function getWelcomeEmailHtml(params: { name?: string; customerName?: string }): string {
  return buildWelcomeEmail({ name: params.name || params.customerName || "there" }).html;
}

export function getPasswordResetEmailHtml(params: {
  name?: string;
  customerName?: string;
  resetUrl: string;
  expiresMinutes?: number;
}): string {
  return buildPasswordResetEmail({
    name: params.name || params.customerName,
    resetUrl: params.resetUrl,
    expiryMinutes: params.expiresMinutes ?? 30,
  }).html;
}

export function getEmailVerificationHtml(params: {
  name?: string;
  customerName?: string;
  verifyUrl: string;
}): string {
  return buildEmailVerificationEmail({
    name: params.name || params.customerName || "there",
    verifyUrl: params.verifyUrl,
  }).html;
}

export function getOrderConfirmationEmailHtml(params: {
  orderNumber: string;
  customerName: string;
  items: OrderEmailLineItem[];
  shippingFee?: number;
  discount?: number;
  total: number;
  shippingAddress?: unknown;
}): string {
  return buildOrderConfirmedEmail({
    orderNumber: params.orderNumber,
    customerName: params.customerName,
    items: params.items,
    shippingFee: params.shippingFee,
    discount: params.discount,
    total: params.total,
    shippingAddress: params.shippingAddress,
  }).html;
}

export function getOrderStatusUpdateEmailHtml(params: {
  orderNumber: string;
  customerName: string;
  status: string;
  trackingNumber?: string | null;
  courierName?: string | null;
  note?: string | null;
}): string {
  const upper = String(params.status || "").toUpperCase();
  if (upper === "CANCELLED") {
    return buildOrderCancelledOrRefundEmail({
      orderNumber: params.orderNumber,
      items: [],
      refundAmount: 0,
      refundMethod: "Original payment method",
      refundStatus: "Initiated",
    }).html;
  }
  return buildOrderStatusEmail(params).html;
}
