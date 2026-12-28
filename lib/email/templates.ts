import { formatPlacementDisplayLabel } from "@/lib/customizer/config";

export function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getBaseAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );
}

export function getOrderConfirmationEmailHtml({
  orderNumber,
  customerName,
  items,
  total,
  shippingAddress,
  estimatedDelivery: _estimatedDelivery,
}: {
  orderNumber: string;
  customerName: string;
  items: Array<{
    productName: string;
    size: string;
    color: string;
    gsm?: number | null;
    weightLabel?: string | null;
    weightDelta?: number | null;
    quantity: number;
    price: number;
    customNotes?: string | null;
    placementBreakdownJson?: string | null;
    priceSnapshotJson?: string | null;
  }>;
  total: number;
  shippingAddress: string;
  estimatedDelivery?: string;
}) {
  const parsedAddress = typeof shippingAddress === "string" ? JSON.parse(shippingAddress) : shippingAddress;
  const safeOrderNumber = escapeHtml(orderNumber);
  const safeCustomerName = escapeHtml(customerName);

  const itemRows = items
    .map((item) => {
      let snap: any = null;
      let breakdown: any[] | null = null;
      try {
        if (item.priceSnapshotJson) snap = JSON.parse(item.priceSnapshotJson);
      } catch {}
      try {
        if (item.placementBreakdownJson) breakdown = JSON.parse(item.placementBreakdownJson);
      } catch {}
      const rawPlacements: any[] = Array.isArray(breakdown)
        ? breakdown
        : Array.isArray(snap?.placements)
          ? snap.placements
          : [];
      const placementSummaryText =
        rawPlacements.length > 0
          ? `<br/><span style="color: #999999; font-size: 11px;">Placements: ${rawPlacements
              .map((pl: any) => {
                const label = escapeHtml(formatPlacementDisplayLabel(pl.id || pl.key || "", pl.label));
                const amt = Number(pl.amount ?? pl.price ?? 0);
                return `${label} (${amt > 0 ? `+₹${amt}` : "Included"})`;
              })
              .join(", ")}</span>`
          : "";
      const gsm = item.gsm ?? snap?.gsm ?? null;
      const weightLabel = item.weightLabel ?? snap?.weightLabel ?? null;
      const weightDelta = item.weightDelta ?? snap?.weightDelta ?? snap?.weightSurcharge ?? 0;
      const weightText = gsm
        ? `${escapeHtml(gsm)} GSM${weightLabel ? ` (${escapeHtml(weightLabel)})` : ""}${
            weightDelta !== 0
              ? ` ${weightDelta < 0 ? `-₹${Math.abs(weightDelta)}` : `+₹${weightDelta}`}`
              : ""
          }`
        : "Standard";

      return `
      <tr>
        <td style="padding: 12px 0; border-bottom: 1px solid #262626; color: #FFFFFF; font-size: 14px;">
          <strong>${escapeHtml(item.productName)}</strong><br/>
          <span style="color: #737373; font-size: 12px;">Size: ${escapeHtml(item.size)} | Weight: ${weightText} | Color: ${escapeHtml(item.color)} | Qty: ${Number(item.quantity)}</span>${placementSummaryText}
        </td>
        <td style="padding: 12px 0; border-bottom: 1px solid #262626; color: #FFFFFF; font-size: 14px; text-align: right;">
          ₹${(Number(item.price) * Number(item.quantity)).toLocaleString("en-IN")}
        </td>
      </tr>
    `;
    })
    .join("");

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>District19 Order Confirmation</title>
</head>
<body style="background-color: #0A0A0A; color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 30px;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #121212; border: 1px solid #262626; padding: 32px;">
    <tr>
      <td style="text-align: center; padding-bottom: 24px;">
        <h1 style="font-size: 28px; font-weight: 900; letter-spacing: -1px; margin: 0; color: #FFFFFF; text-transform: uppercase;">DISTRICT19</h1>
        <p style="color: #737373; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; margin-top: 4px;">WEAR YOUR DISTRICT</p>
      </td>
    </tr>
    <tr>
      <td style="padding-bottom: 20px;">
        <div style="background-color: #181818; padding: 20px; border-left: 3px solid #FFFFFF;">
          <h2 style="font-size: 18px; margin: 0 0 8px 0; color: #FFFFFF;">ORDER CONFIRMED</h2>
          <p style="color: #A3A3A3; font-size: 14px; margin: 0;">Hey ${safeCustomerName}, your order <strong>#${safeOrderNumber}</strong> has been placed and is being prepared in our district.</p>
        </div>
      </td>
    </tr>
    <tr>
      <td>
        <h3 style="font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #737373; margin-bottom: 12px;">Order Summary</h3>
        <table width="100%" cellpadding="0" cellspacing="0">
          ${itemRows}
          <tr>
            <td style="padding: 16px 0 8px; color: #A3A3A3; font-size: 14px;">Total</td>
            <td style="padding: 16px 0 8px; color: #FFFFFF; font-size: 18px; font-weight: bold; text-align: right;">₹${Number(total).toLocaleString("en-IN")}</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding-top: 24px; border-top: 1px solid #262626; margin-top: 24px;">
        <h3 style="font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #737373; margin-bottom: 8px;">Delivery To</h3>
        <p style="color: #A3A3A3; font-size: 13px; line-height: 1.6; margin: 0;">
          ${escapeHtml(parsedAddress?.fullName)}<br/>
          ${escapeHtml(parsedAddress?.addressLine1)} ${escapeHtml(parsedAddress?.addressLine2 || "")}<br/>
          ${escapeHtml(parsedAddress?.city)}, ${escapeHtml(parsedAddress?.state)} - ${escapeHtml(parsedAddress?.postalCode)}<br/>
          Phone: ${escapeHtml(parsedAddress?.phone)}
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding-top: 30px; text-align: center;">
        <a href="${getBaseAppUrl()}/track-order?order=${encodeURIComponent(orderNumber)}" style="display: inline-block; background-color: #FFFFFF; color: #0A0A0A; font-weight: bold; font-size: 13px; text-decoration: none; padding: 14px 28px; text-transform: uppercase; letter-spacing: 1px;">TRACK YOUR ORDER</a>
      </td>
    </tr>
    <tr>
      <td style="padding-top: 40px; text-align: center; color: #737373; font-size: 11px;">
        © 2026 District19. All rights reserved.<br/>
        Need help? Contact ${escapeHtml(process.env.NEXT_PUBLIC_CONTACT_EMAIL || "district19official@gmail.com")}
      </td>
    </tr>
  </table>
</body>
</html>
`;
}

export function getWelcomeEmailHtml({ customerName }: { customerName: string }) {
  const safeName = escapeHtml(customerName || "Member").toUpperCase();
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Welcome to District19</title></head>
<body style="background-color: #0A0A0A; color: #FFFFFF; font-family: sans-serif; margin: 0; padding: 30px;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #121212; border: 1px solid #262626; padding: 32px; text-align: center;">
    <h1 style="font-size: 28px; font-weight: 900; letter-spacing: -1px; text-transform: uppercase;">DISTRICT19</h1>
    <p style="color: #737373; font-size: 12px; letter-spacing: 2px;">WEAR YOUR DISTRICT</p>
    <div style="margin: 30px 0; padding: 24px; background-color: #181818; text-align: left;">
      <h2 style="font-size: 20px; color: #FFFFFF; margin-top: 0;">WELCOME TO THE DISTRICT, ${safeName}.</h2>
      <p style="color: #A3A3A3; font-size: 14px; line-height: 1.6;">
        Your account is ready. Design custom heavyweight essentials in Custom Studio or shop our latest drops.
      </p>
    </div>
    <a href="${getBaseAppUrl()}/shop" style="display: inline-block; background-color: #FFFFFF; color: #0A0A0A; font-weight: bold; font-size: 13px; text-decoration: none; padding: 14px 28px; text-transform: uppercase; letter-spacing: 1px;">EXPLORE COLLECTION</a>
  </div>
</body>
</html>
`;
}

export function getPasswordResetEmailHtml({
  customerName,
  resetUrl,
  expiresMinutes = 60,
}: {
  customerName?: string | null;
  resetUrl: string;
  expiresMinutes?: number;
}) {
  const safeName = escapeHtml(customerName || "Member");
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Reset Your District19 Password</title></head>
<body style="background-color: #0A0A0A; color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 30px;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #121212; border: 1px solid #262626; padding: 32px;">
    <h1 style="font-size: 24px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 8px 0;">DISTRICT19</h1>
    <p style="color: #A3A3A3; font-size: 14px; line-height: 1.6;">Hi ${safeName},</p>
    <p style="color: #D4D4D4; font-size: 14px; line-height: 1.6;">
      We received a request to reset the password for your District19 account. This link is valid for ${expiresMinutes} minutes and can only be used once.
    </p>
    <div style="margin: 28px 0; text-align: center;">
      <a href="${escapeHtml(resetUrl)}" style="display: inline-block; background-color: #FFFFFF; color: #0A0A0A; font-weight: bold; font-size: 13px; text-decoration: none; padding: 14px 28px; text-transform: uppercase; letter-spacing: 1px;">RESET PASSWORD</a>
    </div>
    <p style="color: #737373; font-size: 12px; line-height: 1.5;">
      If you did not request this reset, you can safely ignore this email — your password will remain unchanged.
    </p>
  </div>
</body>
</html>
`;
}

export function getEmailVerificationHtml({
  customerName,
  verifyUrl,
}: {
  customerName?: string | null;
  verifyUrl: string;
}) {
  const safeName = escapeHtml(customerName || "Member");
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Verify Your Email — District19</title></head>
<body style="background-color: #0A0A0A; color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 30px;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #121212; border: 1px solid #262626; padding: 32px;">
    <h1 style="font-size: 24px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 8px 0;">DISTRICT19</h1>
    <p style="color: #A3A3A3; font-size: 14px; line-height: 1.6;">Hi ${safeName},</p>
    <p style="color: #D4D4D4; font-size: 14px; line-height: 1.6;">
      Please confirm your email address to verify your District19 account and sync any guest orders placed under this email.
    </p>
    <div style="margin: 28px 0; text-align: center;">
      <a href="${escapeHtml(verifyUrl)}" style="display: inline-block; background-color: #FFFFFF; color: #0A0A0A; font-weight: bold; font-size: 13px; text-decoration: none; padding: 14px 28px; text-transform: uppercase; letter-spacing: 1px;">VERIFY EMAIL ADDRESS</a>
    </div>
    <p style="color: #737373; font-size: 12px;">Link expires in 24 hours.</p>
  </div>
</body>
</html>
`;
}

export function getOrderStatusUpdateEmailHtml({
  orderNumber,
  customerName,
  status,
  trackingCode,
  carrier,
}: {
  orderNumber: string;
  customerName: string;
  status: string;
  trackingCode?: string | null;
  carrier?: string | null;
}) {
  const safeOrder = escapeHtml(orderNumber);
  const safeStatus = escapeHtml(status.replace(/_/g, " "));
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Order #${safeOrder} Update — District19</title></head>
<body style="background-color: #0A0A0A; color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 30px;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #121212; border: 1px solid #262626; padding: 32px;">
    <h1 style="font-size: 24px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 8px 0;">DISTRICT19</h1>
    <p style="color: #A3A3A3; font-size: 14px;">Hey ${escapeHtml(customerName)},</p>
    <p style="color: #D4D4D4; font-size: 14px; line-height: 1.6;">
      Your order <strong>#${safeOrder}</strong> status has updated to <strong>${safeStatus}</strong>.
    </p>
    ${
      trackingCode
        ? `<p style="color: #D4D4D4; font-size: 13px;">Carrier: <strong>${escapeHtml(carrier || "Express")}</strong><br/>Tracking Number: <strong>${escapeHtml(trackingCode)}</strong></p>`
        : ""
    }
    <div style="margin: 24px 0; text-align: center;">
      <a href="${getBaseAppUrl()}/track-order?order=${encodeURIComponent(orderNumber)}" style="display: inline-block; background-color: #FFFFFF; color: #0A0A0A; font-weight: bold; font-size: 13px; text-decoration: none; padding: 14px 28px; text-transform: uppercase; letter-spacing: 1px;">VIEW ORDER TIMELINE</a>
    </div>
  </div>
</body>
</html>
`;
}
