export function getOrderConfirmationEmailHtml({
  orderNumber,
  customerName,
  items,
  total,
  shippingAddress,
  estimatedDelivery,
}: {
  orderNumber: string;
  customerName: string;
  items: Array<{ productName: string; size: string; color: string; quantity: number; price: number }>;
  total: number;
  shippingAddress: string;
  estimatedDelivery?: string;
}) {
  const parsedAddress = typeof shippingAddress === "string" ? JSON.parse(shippingAddress) : shippingAddress;

  const itemRows = items
    .map(
      (item) => `
      <tr>
        <td style="padding: 12px 0; border-bottom: 1px solid #262626; color: #FFFFFF; font-size: 14px;">
          <strong>${item.productName}</strong><br/>
          <span style="color: #737373; font-size: 12px;">Size: ${item.size} | Color: ${item.color} | Qty: ${item.quantity}</span>
        </td>
        <td style="padding: 12px 0; border-bottom: 1px solid #262626; color: #FFFFFF; font-size: 14px; text-align: right;">
          ₹${(item.price * item.quantity).toLocaleString("en-IN")}
        </td>
      </tr>
    `
    )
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
          <p style="color: #A3A3A3; font-size: 14px; margin: 0;">Hey ${customerName}, your order <strong>#${orderNumber}</strong> has been placed and is being prepared in our district.</p>
        </div>
      </td>
    </tr>
    <tr>
      <td>
        <h3 style="font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #737373; margin-bottom: 12px;">Order Summary</h3>
        <table width="100%" cellpadding="0" cellspacing="0">
          ${itemRows}
          <tr>
            <td style="padding: 16px 0 8px; color: #A3A3A3; font-size: 14px;">Total Paid</td>
            <td style="padding: 16px 0 8px; color: #FFFFFF; font-size: 18px; font-weight: bold; text-align: right;">₹${total.toLocaleString("en-IN")}</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding-top: 24px; border-top: 1px solid #262626; margin-top: 24px;">
        <h3 style="font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #737373; margin-bottom: 8px;">Delivery To</h3>
        <p style="color: #A3A3A3; font-size: 13px; line-height: 1.6; margin: 0;">
          ${parsedAddress.fullName}<br/>
          ${parsedAddress.addressLine1} ${parsedAddress.addressLine2 || ""}<br/>
          ${parsedAddress.city}, ${parsedAddress.state} - ${parsedAddress.postalCode}<br/>
          Phone: ${parsedAddress.phone}
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding-top: 30px; text-align: center;">
        <a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/account/orders" style="display: inline-block; background-color: #FFFFFF; color: #0A0A0A; font-weight: bold; font-size: 13px; text-decoration: none; padding: 14px 28px; text-transform: uppercase; letter-spacing: 1px;">TRACK YOUR ORDER</a>
      </td>
    </tr>
    <tr>
      <td style="padding-top: 40px; text-align: center; color: #737373; font-size: 11px;">
        © 2026 District19 Streetwear. All rights reserved.<br/>
        Need help? Contact support@district19.in
      </td>
    </tr>
  </table>
</body>
</html>
`;
}

export function getWelcomeEmailHtml({ customerName }: { customerName: string }) {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Welcome to District19</title></head>
<body style="background-color: #0A0A0A; color: #FFFFFF; font-family: sans-serif; margin: 0; padding: 30px;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #121212; border: 1px solid #262626; padding: 32px; text-align: center;">
    <h1 style="font-size: 28px; font-weight: 900; letter-spacing: -1px; text-transform: uppercase;">DISTRICT19</h1>
    <p style="color: #737373; font-size: 12px; letter-spacing: 2px;">WEAR YOUR DISTRICT</p>
    <div style="margin: 30px 0; padding: 24px; background-color: #181818; text-align: left;">
      <h2 style="font-size: 20px; color: #FFFFFF; margin-top: 0;">WELCOME TO THE DISTRICT, ${customerName.toUpperCase()}.</h2>
      <p style="color: #A3A3A3; font-size: 14px; line-height: 1.6;">
        You're now on the priority list. You have first access to limited batch drops, private vault sales, and member-only streetwear essentials.
      </p>
      <p style="color: #A3A3A3; font-size: 14px; line-height: 1.6;">
        Use promo code <strong style="color: #FFFFFF; background: #262626; padding: 4px 8px;">WELCOME10</strong> for 10% off your first order.
      </p>
    </div>
    <a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/shop" style="display: inline-block; background-color: #FFFFFF; color: #0A0A0A; font-weight: bold; font-size: 13px; text-decoration: none; padding: 14px 28px; text-transform: uppercase; letter-spacing: 1px;">EXPLORE COLLECTION</a>
  </div>
</body>
</html>
`;
}
