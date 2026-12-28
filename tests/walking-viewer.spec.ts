import { expect, test } from "@playwright/test";

// Minimal 1x1 transparent PNG buffer
const TINY_TRANSPARENT_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test.describe("Walking T-Shirt R3F Viewer", () => {
  test("handles missing /assets/walking-tshirt.glb cleanly, loads studio fallback, toggles color, accepts PNG upload, and reports missing animation clips", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/walking-viewer", { waitUntil: "domcontentloaded" });

    // Since /assets/walking-tshirt.glb is not yet supplied, clear fallback alert should appear
    const errAlert = page.getByTestId("glb-load-error");
    await expect(errAlert).toBeVisible({ timeout: 15000 });

    // Load bundled studio GLB to verify R3F scene, no-animation-clip fallback, color toggle, & PNG upload
    await errAlert.getByRole("button", { name: /Test with Studio Tee/i }).click();

    await expect(page.locator("canvas")).toBeVisible({ timeout: 25000 });
    await expect(page.getByTestId("no-animation-fallback-banner")).toBeVisible({ timeout: 15000 });

    // Toggle fabric color
    const blackSwatch = page.getByRole("button", { name: "Select Obsidian Black" });
    await blackSwatch.click();
    await expect(blackSwatch).toHaveAttribute("aria-pressed", "true");

    // Upload transparent PNG
    const fileInput = page.locator('input[type="file"][accept="image/png,.png"]');
    await fileInput.setInputFiles({
      name: "logo-transparent.png",
      mimeType: "image/png",
      buffer: Buffer.from(TINY_TRANSPARENT_PNG_BASE64, "base64"),
    });
    await expect(page.getByText(/Loaded: logo-transparent\.png/i)).toBeVisible();
    await expect(page.getByText("Graphic Scale")).toBeVisible();
  });
});
