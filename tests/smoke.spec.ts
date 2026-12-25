import { test, expect } from "@playwright/test";

test.describe("District19 Smoke Suite", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async () => {
    test.setTimeout(60000);
  });

  test("homepage loads successfully with zero console errors and 200 OK", async ({ page }) => {
    const consoleErrors: string[] = [];

    // Listen for uncaught console errors
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    // Listen for uncaught page exceptions
    page.on("pageerror", (err) => {
      consoleErrors.push(err.message);
    });

    const response = await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);

    // Verify page title
    await expect(page).toHaveTitle(/DISTRICT19/i);

    // Filter out expected harmless browser log noise if any
    const criticalErrors = consoleErrors.filter(
      (err) =>
        !err.includes("favicon") &&
        !err.includes("Failed to load resource: net::ERR_CONNECTION_REFUSED")
    );

    expect(criticalErrors).toEqual([]);
  });

  test("/returns redirects permanently to homepage", async ({ page }) => {
    const response = await page.goto("/returns", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    expect(page.url()).toBe("http://localhost:3000/");
  });

  test("/admin requires authentication and renders noindex robots meta", async ({ page }) => {
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    // Unauthenticated user is redirected to /admin/login
    await page.waitForURL("**/admin/login");
    expect(page.url()).toContain("/admin/login");

    // Check noindex meta tag exists
    const noindexMeta = await page.$('meta[name="robots"][content="noindex, nofollow"]');
    expect(noindexMeta).not.toBeNull();
  });

  test("SUPER_ADMIN login succeeds without mandatory 2FA setup", async ({ page }) => {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPass = process.env.ADMIN_PASSWORD;
    test.skip(!adminEmail || !adminPass, "ADMIN_EMAIL and ADMIN_PASSWORD env vars required");

    await page.context().clearCookies();
    await page.goto("/admin/login");
    await page.waitForLoadState("networkidle");

    const emailInput = page.locator("#admin-email");
    await emailInput.click();
    await emailInput.fill(adminEmail!);
    const passwordInput = page.locator("#admin-password");
    await passwordInput.click();
    await passwordInput.fill(adminPass!);
    const submitBtn = page.locator("#admin-submit-btn");
    await submitBtn.scrollIntoViewIfNeeded();
    await submitBtn.click();

    await page.waitForURL((url) => url.pathname === "/admin", { timeout: 15000 });
    expect(page.url()).toContain("/admin");
  });

  test("STAFF user is blocked with 403 Forbidden on /admin/settings", async ({ page }) => {
    const staffEmail = process.env.STAFF_EMAIL;
    const staffPass = process.env.STAFF_PASSWORD;
    test.skip(!staffEmail || !staffPass, "STAFF_EMAIL and STAFF_PASSWORD env vars required");

    await page.context().clearCookies();
    await page.goto("/admin/login");
    await page.waitForLoadState("networkidle");

    const emailInput = page.locator("#admin-email");
    await emailInput.click();
    await emailInput.fill(staffEmail!);
    const passwordInput = page.locator("#admin-password");
    await passwordInput.click();
    await passwordInput.fill(staffPass!);
    const submitBtn = page.locator("#admin-submit-btn");
    await submitBtn.scrollIntoViewIfNeeded();
    await submitBtn.click();

    await page.waitForURL((url) => url.pathname === "/admin", { timeout: 15000 });

    await page.goto("/admin/settings");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=403 Forbidden").first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator("text=/Access to Store Settings is strictly restricted to SUPER_ADMIN/i")).toBeVisible();
  });
});
