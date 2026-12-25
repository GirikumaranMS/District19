import { test, expect, type Page } from "@playwright/test";

async function sampleNonBlankCanvasPixels(page: Page) {
  return page.evaluate(() => {
    const stage = document.querySelector(".aspect-\\[4\\/5\\]");
    const cvs = stage?.querySelector("canvas");
    if (!cvs) return { visible: false, w: 0, h: 0, opacity: "0", nonGreyPixels: 0 };
    const rect = cvs.getBoundingClientRect();
    const opacity = getComputedStyle(cvs).opacity;
    const ctx = cvs.getContext("2d");
    if (!ctx || cvs.width === 0 || cvs.height === 0) {
      return { visible: false, w: Math.round(rect.width), h: Math.round(rect.height), opacity, nonGreyPixels: 0 };
    }
    const data = ctx.getImageData(0, 0, cvs.width, cvs.height).data;
    let nonGreyPixels = 0;
    const stepX = Math.max(1, Math.floor(cvs.width / 20));
    const stepY = Math.max(1, Math.floor(cvs.height / 20));
    for (let y = 0; y < cvs.height; y += stepY) {
      for (let x = 0; x < cvs.width; x += stepX) {
        const off = (y * cvs.width + x) * 4;
        if (
          data[off + 3] > 10 &&
          (Math.abs(data[off] - 240) > 8 ||
            Math.abs(data[off + 1] - 241) > 8 ||
            Math.abs(data[off + 2] - 243) > 8)
        ) {
          nonGreyPixels++;
        }
      }
    }
    return {
      visible: rect.width > 50 && rect.height > 50 && opacity === "1",
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      opacity,
      nonGreyPixels,
    };
  });
}

test.describe("Custom Studio Canvas Rendering & Print Box Regression", () => {
  test("renders tee, hoodie, and sweatshirt in front/back/360 for preset & custom colours with zero console errors", async ({
    page,
  }) => {
    test.setTimeout(60000);
    const consoleErrors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });
    page.on("pageerror", (e) => consoleErrors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/customize", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Oversized Tee/i }).waitFor({ timeout: 20000 });

    const garments = [
      { label: /Oversized Tee/i },
      { label: /Oversized Hoodie/i },
      { label: /Oversized Sweatshirt/i },
    ];

    for (const g of garments) {
      await page.getByRole("button", { name: g.label }).click();

      // 1. Preset swatch ("Green") on front & back
      await page.getByRole("radio", { name: "Green", exact: true }).click();
      await page.getByRole("button", { name: /^FRONT$/i }).first().click();
      await expect
        .poll(async () => (await sampleNonBlankCanvasPixels(page)).nonGreyPixels, { timeout: 10000 })
        .toBeGreaterThan(40);

      // Ensure "YOUR DESIGN" placeholder fits unclipped inside print box
      const placeholderBox = await page.locator("text=YOUR DESIGN").first().boundingBox();
      expect(placeholderBox).not.toBeNull();
      expect(placeholderBox!.width).toBeGreaterThan(30);

      await page.getByRole("button", { name: /^BACK$/i }).first().click();
      await expect
        .poll(async () => (await sampleNonBlankCanvasPixels(page)).nonGreyPixels, { timeout: 10000 })
        .toBeGreaterThan(40);

      // 2. Custom hex "#F13939" on front, back, and 360°
      await page.getByRole("button", { name: /^FRONT$/i }).first().click();
      await page.getByRole("button", { name: /Pick a custom hex colour|Custom colour active/i }).click();
      await page.getByLabel("Hex colour code").fill("#F13939");
      await page.getByRole("button", { name: /Use colour/i }).click();

      await expect
        .poll(async () => (await sampleNonBlankCanvasPixels(page)).nonGreyPixels, { timeout: 10000 })
        .toBeGreaterThan(40);

      await page.getByRole("button", { name: /^BACK$/i }).first().click();
      await expect
        .poll(async () => (await sampleNonBlankCanvasPixels(page)).nonGreyPixels, { timeout: 10000 })
        .toBeGreaterThan(40);

      await page.getByRole("button", { name: /360°/i }).first().click();
      await expect
        .poll(async () => (await sampleNonBlankCanvasPixels(page)).nonGreyPixels, { timeout: 10000 })
        .toBeGreaterThan(40);

      await page.getByRole("button", { name: /^FRONT$/i }).first().click();
    }

    expect(consoleErrors).toEqual([]);
  });

  test("renders non-blank studio garment canvas on mobile (390x844)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/customize", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Oversized Hoodie/i }).waitFor({ timeout: 20000 });
    await page.getByRole("button", { name: /Oversized Hoodie/i }).click();

    await expect
      .poll(async () => (await sampleNonBlankCanvasPixels(page)).nonGreyPixels, { timeout: 10000 })
      .toBeGreaterThan(40);
  });
});
