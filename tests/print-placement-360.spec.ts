import { expect, test } from "@playwright/test";

test("homepage placement story rotates the oversized GLB from scroll without loading legacy tee frames", async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1280, height: 860 });
  const legacyFrameRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/images/tee-360/")) legacyFrameRequests.push(request.url());
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const section = page.locator("#know-your-print");
  const model = section.getByTestId("print-story-oversized-model").locator('[data-model-ready="true"]');
  await expect(model).toBeVisible({ timeout: 20000 });

  const targetY = await page.evaluate(() => {
    const wrapper = document.querySelector('[data-testid="print-story-wrapper"]') as HTMLElement;
    const stage = document.querySelector('[data-testid="print-story-stage"]') as HTMLElement;
    const wrapperTop = wrapper.getBoundingClientRect().top + window.scrollY;
    const headerTop = parseFloat(window.getComputedStyle(stage).top || "0") || 0;
    const scrollable = Math.max(1, wrapper.offsetHeight - stage.clientHeight);
    return Math.round(wrapperTop - headerTop + scrollable * 0.5);
  });
  await page.evaluate((y) => window.scrollTo(0, y), targetY);
  await expect(model).toHaveAttribute("aria-label", /rotated 17[5-9] degrees|rotated 180 degrees/, { timeout: 10000 });
  expect(legacyFrameRequests).toEqual([]);
});
