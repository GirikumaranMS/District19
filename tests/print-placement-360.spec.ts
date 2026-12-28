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

    // Start of section: "SCROLL TO TURN" hint visible, progress at 0, Step 1 visible to the left of the tee
    await scrollToProgress(0);
    await expect(section.getByTestId("scroll-to-turn-hint")).toHaveText("SCROLL TO TURN");
    await expect(section.getByTestId("scroll-to-turn-hint")).toHaveAttribute("aria-hidden", "false");
    await expect(wrapper).toHaveCSS("background-image", /gradient/);

    const textContainer = section.getByTestId("print-story-step-text");
    const step1 = section.getByTestId("print-story-step-1");
    await expect(step1).toContainText("01 | Pick Your Design");
    await expect(step1).toContainText("Choose from our designs or upload your own artwork.");
    await expect(step1).toHaveAttribute("aria-hidden", "false");
    await expect(step1).toHaveCSS("opacity", "1");

    const textBoxDesktop = await textContainer.boundingBox();
    const modelBoxDesktop = await section.getByTestId("print-story-oversized-model").boundingBox();
    expect(textBoxDesktop).not.toBeNull();
    expect(modelBoxDesktop).not.toBeNull();
    expect((textBoxDesktop?.x ?? 9999) + (textBoxDesktop?.width ?? 0)).toBeLessThanOrEqual(
      (modelBoxDesktop?.x ?? 0) + 12
    );

    // Step 2 (20-40%)
    await scrollToProgress(0.28);
    const step2 = section.getByTestId("print-story-step-2");
    await expect(step2).toHaveAttribute("aria-hidden", "false", { timeout: 5000 });
    await expect(step2).toHaveCSS("opacity", "1");
    await expect(step2).toContainText("02 | Choose Your Colour");
    await expect(step2).toContainText("Find the shade that matches your style.");
    await expect(step1).toHaveCSS("opacity", "0");

    // Step 3 (40-60%, ~180° back view): progress ~50%, hint faded out
    await scrollToProgress(0.5);
    await expect(section.getByTestId("scroll-to-turn-hint")).toHaveAttribute("aria-hidden", "true", { timeout: 5000 });
    await expect(model).toHaveAttribute("aria-label", /rotated (17[5-9]|18[0-5]) degrees/, { timeout: 10000 });
    await expect(section.getByTestId("turn-progress-track")).toHaveAttribute("aria-valuenow", /^(4[89]|5[0-2])$/);
    const step3 = section.getByTestId("print-story-step-3");
    await expect(step3).toHaveAttribute("aria-hidden", "false", { timeout: 5000 });
    await expect(step3).toContainText("03 | Select Material & Fit");
    await expect(step3).toContainText("Pick your fabric weight and size, from regular to oversized.");

    // Step 4 (60-80%)
    await scrollToProgress(0.7);
    const step4 = section.getByTestId("print-story-step-4");
    await expect(step4).toHaveAttribute("aria-hidden", "false", { timeout: 5000 });
    await expect(step4).toContainText("04 | Choose Print & Placement");
    await expect(step4).toContainText("Print or embroidery, on the front, back or sleeve.");

    // Step 5 (80-100%)
    await scrollToProgress(0.9);
    const step5 = section.getByTestId("print-story-step-5");
    await expect(step5).toHaveAttribute("aria-hidden", "false", { timeout: 5000 });
    await expect(step5).toContainText("05 | Place Your Order");
    await expect(step5).toContainText("Review your design and send us your enquiry.");

    // Scroll back up reverses cleanly toward 90° and shows Step 2 again
    await scrollToProgress(0.25);
    await expect(model).toHaveAttribute("aria-label", /rotated (8[5-9]|9[0-5]) degrees/, { timeout: 10000 });
    await expect(step2).toHaveAttribute("aria-hidden", "false", { timeout: 5000 });

    // Full turn p=1 completes back to front (~360° / 0°) and CTA section has both buttons
    await scrollToProgress(1);
    await expect(section.getByTestId("turn-progress-track")).toHaveAttribute("aria-valuenow", "100", { timeout: 10000 });
    await expect(step5).toHaveAttribute("aria-hidden", "false");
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

    // Verify step caption renders cleanly below the 3D tee on mobile (390px)
    const mobileTextBox = await section.getByTestId("print-story-step-text").boundingBox();
    const mobileModelBox = await section.getByTestId("print-story-oversized-model").boundingBox();
    expect(mobileTextBox).not.toBeNull();
    expect(mobileModelBox).not.toBeNull();
    expect(mobileTextBox!.y).toBeGreaterThanOrEqual(mobileModelBox!.y + mobileModelBox!.height - 4);

    await ctx.close();
  });
});
