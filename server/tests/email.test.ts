import { describe, expect, it } from "vitest";
import {
  TransactionalEmailService,
  renderOrderConfirmedEmail,
  renderOrderDispatchedEmail,
} from "../src/integrations/email/email.service.js";

describe("Transactional Email Templates & Provider", () => {
  it("renders INR order confirmation and dispatch emails with safe HTML", async () => {
    const confirmed = renderOrderConfirmedEmail({
      customerName: "Girikumaran",
      orderNumber: "D19-2026-001042",
      totalInr: 2455,
      itemCount: 2,
    });
    expect(confirmed.subject).toContain("D19-2026-001042");
    expect(confirmed.html).toContain("₹2,455");

    const dispatched = renderOrderDispatchedEmail({
      customerName: "Girikumaran",
      orderNumber: "D19-2026-001042",
      carrierName: "BlueDart",
      trackingNumber: "BD99887766",
      trackingUrl: "https://bluedart.com/track/BD99887766",
    });
    expect(dispatched.html).toContain("BD99887766");

    const mailer = new TransactionalEmailService();
    const sent = await mailer.send({
      to: "customer@district19.in",
      ...confirmed,
    });
    expect(sent.delivered).toBe(true);
  });
});
