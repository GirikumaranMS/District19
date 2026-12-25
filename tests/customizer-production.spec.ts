import { test, expect } from "@playwright/test";
import path from "node:path";

const emptyOptions = {
  success: true,
  garments: [],
  printPricing: [],
  bulkTiers: [],
  printMethods: [],
};

const studioOptions = {
  success: true,
  garments: [
    {
      id: "oversized-tee",
      name: "Oversized Tee",
      slug: "oversized-tee",
      basePrice: 350,
      thumbnail: "/images/garments/tee-black.png",
      colors: [
        { name: "Black", hex: "#111111" },
        { name: "White", hex: "#F8F9FA" },
      ],
      sizes: [
        { size: "M", available: 8, inStock: true },
        { size: "L", available: 8, inStock: true },
      ],
      gsms: [240],
      defaultWeightGsm: 240,
      fabricWeights: [
        {
          gsm: 240,
          enabled: true,
          priceDelta: 0,
          description: "Structured cotton jersey.",
          isDefault: true,
        },
      ],
      sleevePrints: {
        enabled: true,
        maxWidthCm: 7,
        maxHeightCm: 7,
        bundlePrice: null,
        leftPrintArea: { x: 0.435, y: 0.315, w: 0.11, h: 0.11 },
        rightPrintArea: { x: 0.455, y: 0.315, w: 0.11, h: 0.11 },
      },
      exclusions: [],
    },
  ],
  printPricing: [
    {
      placementKey: "front_custom",
      placementName: "Front Custom Print",
      price: 0,
      isIncluded: true,
      isActive: true,
    },
  ],
  bulkTiers: [],
  printMethods: [],
};

test("Custom Studio separates request failure from empty catalog and supports retry", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/customizer/options", async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Catalog unavailable" }),
      });
      return;
    }
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(emptyOptions) });
  });

  await page.goto("/customize");
  await expect(page.getByRole("heading", { name: "CUSTOM STUDIO COULDN'T LOAD" })).toBeVisible();
  await page.getByRole("button", { name: "RETRY" }).click();
  await expect(page.getByRole("heading", { name: "NO CUSTOM GARMENTS AVAILABLE" })).toBeVisible();
  expect(attempts).toBeGreaterThanOrEqual(2);
});

test("Custom Studio accepts a garment, colour, size, artwork upload, and bag add", async ({ page }) => {
  await page.route("**/api/customizer/options", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(studioOptions) })
  );
  await page.route("**/api/upload", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ url: "/api/artwork/studio-test.png", filename: "studio-test.png" }),
    })
  );

  await page.goto("/customize");
  await expect(page.locator('[data-model-ready="true"]')).toBeVisible({ timeout: 15000 });
  if (test.info().project.name === "Desktop Chrome") {
    await page.screenshot({ path: "test-results/custom-studio-tee-front.png", fullPage: false });
    for (const viewAngle of [90, 180, 270, 0]) {
      await page.getByRole("button", { name: `Set tee angle ${viewAngle} degrees` }).click();
      await expect(page.getByRole("img", { name: `Oversized tee, rotated ${viewAngle} degrees. Drag horizontally to rotate around the vertical axis.` })).toBeVisible();
      await page.screenshot({ path: `test-results/custom-studio-tee-${viewAngle}.png`, fullPage: false });
    }
  } else if (test.info().project.name === "Mobile Safari") {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.screenshot({ path: "test-results/custom-studio-tee-mobile-360.png", fullPage: false });
  }
  await expect(page.getByRole("radio", { name: "Black" })).toBeVisible();
  await page.getByRole("radio", { name: "White" }).click();
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles(
    path.resolve("public/images/garments/tee-black.png")
  );

  await expect(page.getByRole("button", { name: "Replace artwork" })).toBeVisible();
  const addToBag = page.getByRole("button", { name: /ADD CUSTOM PIECE TO BAG/ });
  await expect(addToBag).toBeEnabled();
  await addToBag.click();
  await expect(page.getByText("Added to bag with your design preview.")).toBeVisible();
});
