import { expect, test } from "@playwright/test";

test.describe("Homepage White Oversized Tee 360 Showcase", () => {
  test("pins and turns smoothly front -> side -> back -> side -> front with progress line, hides old chrome, reverses on scroll up, and unpins into CTA section", async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1280, height: 860 });
    const legacyFrameRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/images/tee-360/")) legacyFrameRequests.push(request.url());
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });

    const section = page.locator("#know-your-print");
    const wrapper = section.getByTestId("print-story-wrapper");
    const model = section.getByTestId("print-story-oversized-model").locator('[data-model-ready="true"]');
    await expect(model).toBeVisible({ timeout: 25000 });

    // Removed dark background, side panels, 6 tabs, dots, and degree readout box
    await expect(section.getByTestId("story-degree-readout")).toHaveCount(0);
    await expect(section.getByTestId("story-chip-overview")).toHaveCount(0);
    await expect(section.getByTestId("story-caption-intro")).toHaveCount(0);

    const scrollToProgress = async (p: number) => {
      const y = await page.evaluate((frac) => {
        const w = document.querySelector('[data-testid="print-story-wrapper"]') as HTMLElement;
        const s = document.querySelector('[data-testid="print-story-stage"]') as HTMLElement;
        const wTop = w.getBoundingClientRect().top + window.scrollY;
        const headerTop = parseFloat(window.getComputedStyle(s).top || "0") || 0;
        const scrollable = Math.max(1, w.offsetHeight - s.clientHeight);
        return Math.round(wTop - headerTop + frac * scrollable);
      }, p);
      await page.evaluate((dest) => window.scrollTo(0, dest), y);
    };

    // Start of section: "SCROLL TO TURN" hint visible, progress at 0
    await scrollToProgress(0);
    await expect(section.getByTestId("scroll-to-turn-hint")).toHaveText("SCROLL TO TURN");
    await expect(section.getByTestId("scroll-to-turn-hint")).toHaveAttribute("aria-hidden", "false");
    await expect(wrapper).toHaveCSS("background-image", /gradient/);

    // Mid turn (~180° back view): progress ~50%, hint faded out
    await scrollToProgress(0.5);
    await expect(section.getByTestId("scroll-to-turn-hint")).toHaveAttribute("aria-hidden", "true", { timeout: 5000 });
    await expect(model).toHaveAttribute("aria-label", /rotated (17[5-9]|18[0-5]) degrees/, { timeout: 10000 });
    await expect(section.getByTestId("turn-progress-track")).toHaveAttribute("aria-valuenow", /^(4[89]|5[0-2])$/);

    // Scroll back up reverses cleanly toward 90°
    await scrollToProgress(0.25);
    await expect(model).toHaveAttribute("aria-label", /rotated (8[5-9]|9[0-5]) degrees/, { timeout: 10000 });

    // Full turn p=1 completes back to front (~360° / 0°) and CTA section has both buttons
    await scrollToProgress(1);
    await expect(section.getByTestId("turn-progress-track")).toHaveAttribute("aria-valuenow", "100", { timeout: 10000 });
    const cta = section.getByTestId("print-story-cta-section");
    await cta.scrollIntoViewIfNeeded();
    await expect(cta.getByRole("link", { name: /Design your tee/i })).toHaveAttribute(
      "href",
      "/customize?garment=oversized-tee&colour=white"
    );
    await expect(cta.getByRole("link", { name: /Bulk orders/i })).toHaveAttribute("href", /wa\.me/);
    expect(legacyFrameRequests).toEqual([]);
  });

  test("supports touch mobile viewport and reduced-motion static view buttons", async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const section = page.locator("#know-your-print");
    const controls = section.getByTestId("reduced-motion-controls");
    await controls.scrollIntoViewIfNeeded();
    await expect(section.getByTestId("print-story-oversized-model").locator('[data-model-ready="true"]')).toBeVisible({
      timeout: 25000,
    });

    await controls.getByRole("button", { name: "Back" }).click();
    await expect(
      section.getByTestId("print-story-oversized-model").locator('[data-model-ready="true"]')
    ).toHaveAttribute("aria-label", /rotated 180 degrees/);

    await ctx.close();
  });
});
