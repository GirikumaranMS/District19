import { expect, test } from "@playwright/test";

test("homepage placement story uses the upright oversized GLB for all six chapters and key angles", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const story = page.locator("#know-your-print");
  const stage = story.getByTestId("print-story-oversized-model");
  await stage.scrollIntoViewIfNeeded();
  await expect(stage.locator('[data-model-ready="true"]')).toBeVisible({ timeout: 20000 });
  // Wait for the cotton maps and artwork texture to finish loading before visual checks.
  await page.waitForTimeout(2000);

  const chapterIds = ["intro", "front-chest", "outer-sleeve", "full-back", "print-methods", "cta"];
  for (const chapterId of chapterIds) {
    await story.getByTestId(`story-chip-${chapterId}`).click();
    await expect(story.getByTestId(`story-chip-${chapterId}`)).toHaveAttribute("aria-current", "step");
    await page.screenshot({ path: `verification-screenshots/placement-story-${chapterId}.png`, fullPage: false });
  }

  const angleInput = story.getByRole("slider", { name: "Manual tee rotation angle" });
  for (const angle of [0, 90, 180, 270]) {
    await angleInput.evaluate((element, value) => {
      const input = element as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, String(value));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, angle);
    await expect(story.getByTestId("story-degree-readout")).toHaveText(`${String(angle).padStart(3, "0")}°`);
    await expect(stage.locator('[data-model-ready="true"]')).toHaveAccessibleName(
      `Oversized tee, rotated ${angle} degrees. Drag horizontally to rotate around the vertical axis.`
    );
    await page.screenshot({ path: `verification-screenshots/placement-story-${angle}.png`, fullPage: false });
  }
});
