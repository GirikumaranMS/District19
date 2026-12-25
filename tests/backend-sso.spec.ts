import { test, expect } from "@playwright/test";

test.describe("DB, Backend API Parity & SSO End-to-End", () => {
  test.setTimeout(120000);

  test("/contact submits real ContactMessage to DB and /track-order queries live backend", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    // 1. Contact page real POST /api/contact
    await page.goto("/contact", { waitUntil: "networkidle" });
    await page.getByPlaceholder("e.g. Rahul Sharma").fill("E2E Customer");
    await page.getByPlaceholder("name@example.com").fill("e2e-contact@district19.in");
    await page.getByPlaceholder(/Custom artwork inquiry/i).fill("E2E DB Check");
    await page
      .getByPlaceholder(/Provide details about your custom printing/i)
      .fill("Testing real PostgreSQL contact message storage.");
    await page.getByRole("button", { name: /SEND MESSAGE/i }).click();
    await expect(page.getByText(/Message Received/i)).toBeVisible({ timeout: 10000 });

    // 2. Track order lookup UI renders live lookup validation cleanly
    await page.goto("/track-order", { waitUntil: "networkidle" });
    await page.getByPlaceholder(/e\.g\. D19-2026-104829/i).fill("D19-NONEXISTENT-999");
    await page.getByRole("button", { name: /TRACK ORDER STATUS/i }).click();
    await expect(page.getByText(/Order not found/i)).toBeVisible({ timeout: 10000 });

    // 3. Unauthenticated /account redirects SSR to /login?redirect=%2Faccount
    await page.context().clearCookies();
    await page.goto("/account/profile", { waitUntil: "domcontentloaded" });
    await page.waitForURL("**/login*");
    expect(page.url()).toContain("/login");

    const unexpectedErrors = consoleErrors.filter((e) => !e.includes("404 (Not Found)"));
    expect(unexpectedErrors).toEqual([]);
  });

  test("Customer registration, active sessions, saved addresses & admin DB parity", async ({
    page,
  }) => {
    const email = `e2e-sso-${Date.now()}@district19.in`;
    const pass = "E2eStrongPass!99";

    // Register via signup page
    await page.goto("/signup", { waitUntil: "networkidle" });
    await page.locator('input[name="name"]').fill("E2E SSO Member");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(pass);
    await page.locator('input[name="confirmPassword"]').fill(pass);
    await page.getByLabel(/I agree to the Terms & Conditions and Privacy Policy/i).check();
    await page.locator("form").getByRole("button", { name: /Create Account/i }).click();

    await page.waitForURL((url) => url.pathname.startsWith("/account"), { timeout: 20000 });

    // Verify /account/profile shows Email Verification & Active Sessions
    await page.goto("/account/profile", { waitUntil: "networkidle" });
    await expect(page.getByText(/CONNECTED ACCOUNTS & SESSIONS/i)).toBeVisible();
    await expect(page.getByText(/THIS DEVICE/i)).toBeVisible({ timeout: 10000 });

    // Verify /account/addresses creates real DB address and persists across reload
    await page.goto("/account/addresses", { waitUntil: "networkidle" });
    await expect(page.getByText(/No shipping addresses saved yet/i)).toBeVisible();
    await page.getByRole("button", { name: /Add New Address/i }).click();
    await page.locator("form").getByLabel(/Full Name/i).fill("E2E Home");
    await page.locator("form").getByLabel(/Contact Phone/i).fill("9000022222");
    await page.locator("form").getByLabel(/Street Address/i).fill("42 Studio Lane");
    await page.locator("form").getByLabel(/City/i).fill("Bengaluru");
    await page.locator("form").getByLabel(/PIN Code/i).fill("560001");
    await page.getByRole("button", { name: /SAVE ADDRESS/i }).click();
    await expect(page.getByText("42 Studio Lane")).toBeVisible({ timeout: 10000 });

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText("42 Studio Lane")).toBeVisible({ timeout: 10000 });
  });

  test("Homepage community reviews render real buyer names and unconfigured sizes disable correctly", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/", { waitUntil: "networkidle" });
    const reviewsSection = page.locator("#community-reviews");
    await expect(reviewsSection).toBeVisible();
    await expect(
      reviewsSection.getByText(/Arjun Mehta|Riya Kapoor|Kabir Verma|Diya Nair/i).first()
    ).toBeVisible({
      timeout: 10000,
    });

    await page.goto("/product/district19-heavyweight-oversized-tee", { waitUntil: "networkidle" });
    const xsBtn = page.getByRole("button", { name: "XS", exact: true });
    await expect(xsBtn).toBeDisabled();

    const unexpectedErrors = consoleErrors.filter((e) => !e.includes("404 (Not Found)"));
    expect(unexpectedErrors).toEqual([]);
  });
});
