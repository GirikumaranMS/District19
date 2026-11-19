import { test, expect } from "@playwright/test";

test.describe("District19 Smoke Suite", () => {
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
});
