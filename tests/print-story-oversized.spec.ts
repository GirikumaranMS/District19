import { expect, test } from "@playwright/test";

test("homepage placement showcase displays front, side, and back views on reduced motion", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const story = page.locator("#know-your-print");
  const model = story.getByTestId("print-story-oversized-model").locator('[data-model-ready="true"]');
  await model.scrollIntoViewIfNeeded();
  await expect(model).toBeVisible({ timeout: 25000 });
  await page.waitForTimeout(1500);

  const controls = story.getByTestId("reduced-motion-controls");
  for (const [label, angle] of [
    ["Front", 0],
    ["Side", 90],
    ["Back", 180],
  ] as const) {
    await controls.getByRole("button", { name: label }).click();
    await expect(model).toHaveAttribute(
      "aria-label",
      `Oversized tee, rotated ${angle} degrees. Drag horizontally to rotate around the vertical axis.`
    );
  }
});
