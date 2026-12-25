import { test, expect } from "@playwright/test";

test.describe("Custom Studio Fabric Weights", () => {
  test.beforeEach(async () => {
    test.setTimeout(120000);
  });

  test("each garment renders its own weights, supports keyboard, updates summary & cart line, and garment switch resets weight", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/customize", { waitUntil: "networkidle" });

    // 1. Oversized Tee weights: 180, 220, 240 (default), 280
    const weightGroup = page.getByRole("radiogroup", { name: /Fabric weight options/i });
    await expect(weightGroup).toBeVisible({ timeout: 25000 });
    await expect(weightGroup.getByRole("radio", { name: /^240 GSM/ })).toHaveAttribute(
      "aria-checked",
      "true"
    );

    for (const gsm of [180, 220, 240, 280]) {
      const radio = weightGroup.getByRole("radio", { name: new RegExp(`^${gsm} GSM`) });
      await expect(radio).toBeVisible();
      await radio.click();
      await expect(radio).toHaveAttribute("aria-checked", "true");
      await expect(page.locator(`text=Fabric weight (${gsm} GSM`)).toBeVisible();
    }

    // Keyboard navigation: ArrowLeft from 280 -> 240
    const radio280 = weightGroup.getByRole("radio", { name: /^280 GSM/ });
    await radio280.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(weightGroup.getByRole("radio", { name: /^240 GSM/ })).toHaveAttribute(
      "aria-checked",
      "true"
    );

    // 2. Accordion "Not sure which weight?"
    const guideBtn = page.getByRole("button", { name: /Not sure which weight\?/i });
    await expect(guideBtn).toHaveAttribute("aria-expanded", "false");
    await guideBtn.click();
    await expect(guideBtn).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#fabric-weight-guide-panel")).toBeVisible();

    // 3. Switch to Oversized Hoodie -> resets to 320 GSM with notice
    await page.getByRole("button", { name: /Oversized Hoodie/i }).click();
    await expect(page.locator("text=Fabric weight reset for this garment")).toBeVisible();
    await expect(weightGroup.getByRole("radio", { name: /^320 GSM/ })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    for (const gsm of [280, 320, 350, 400]) {
      const radio = weightGroup.getByRole("radio", { name: new RegExp(`^${gsm} GSM`) });
      await expect(radio).toBeVisible();
      await radio.click();
      await expect(radio).toHaveAttribute("aria-checked", "true");
      await expect(page.locator(`text=Fabric weight (${gsm} GSM`)).toBeVisible();
    }

    // 4. Switch to Oversized Sweatshirt -> resets to 300 GSM with notice
    await page.getByRole("button", { name: /Oversized Sweatshirt/i }).click();
    await expect(page.locator("text=Fabric weight reset for this garment")).toBeVisible();
    await expect(weightGroup.getByRole("radio", { name: /^300 GSM/ })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    for (const gsm of [260, 300, 330, 360]) {
      const radio = weightGroup.getByRole("radio", { name: new RegExp(`^${gsm} GSM`) });
      await expect(radio).toBeVisible();
      await radio.click();
      await expect(radio).toHaveAttribute("aria-checked", "true");
      await expect(page.locator(`text=Fabric weight (${gsm} GSM`)).toBeVisible();
    }

    // 5. Add text design and add 360 GSM sweatshirt to cart, verify cart line shows 360 GSM
    await page.getByRole("button", { name: /Add text/i }).click();
    await page.getByLabel("Print text").fill("D19 TEST");
    await page.getByRole("button", { name: /ADD CUSTOM PIECE TO BAG/i }).click();
    await expect(page.locator("text=Added to bag with your design preview")).toBeVisible({ timeout: 10000 });

    await page.goto("/cart", { waitUntil: "networkidle" });
    await expect(page.locator("text=360 GSM · Extra heavy")).toBeVisible();

    expect(consoleErrors.filter((e) => !e.includes("favicon"))).toEqual([]);
  });
});
