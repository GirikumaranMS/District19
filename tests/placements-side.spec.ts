import { test, expect } from "@playwright/test";

test.describe("Custom Studio 04 PRINTS (Back uncheck bug & SIDE sleeves)", () => {
  test.beforeEach(async () => {
    test.setTimeout(120000);
  });

  test("tee, hoodie, and sweatshirt support unchecking Back down to 0 selected, SIDE sleeves, confirm-undo, and Space toggle", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/customize", { waitUntil: "networkidle" });
    await expect(page.getByText("04 PRINTS")).toBeVisible({ timeout: 25000 });

    // Locate the 04 PRINTS card container
    const printsSection = page
      .locator("div.bg-white.rounded-2xl")
      .filter({ has: page.getByRole("heading", { name: "04 PRINTS" }) });
    await expect(printsSection.locator("span", { hasText: /^FRONT$/ })).toBeVisible();
    await expect(printsSection.locator("span", { hasText: /^BACK$/ })).toBeVisible();
    await expect(printsSection.locator("span", { hasText: /^SIDE$/ })).toBeVisible();

    // Check pricing labels for Chest print and Brand logo (no "Included" text)
    const chestBtn = printsSection.getByRole("button", { name: /Chest print/i });
    const brandBtn = printsSection.getByRole("button", { name: /Brand logo/i });
    await expect(chestBtn).not.toContainText("Included");
    await expect(brandBtn).not.toContainText("Included");

    // Loop through tee, hoodie, sweatshirt:
    for (const garmentName of ["Oversized Tee", "Oversized Hoodie", "Oversized Sweatshirt"]) {
      await page.getByRole("button", { name: new RegExp(garmentName, "i") }).click();

      // (a) Uncheck everything -> select only Back -> uncheck Back -> 0 selected
      const frontCustomBtn = printsSection.getByRole("button", { name: /Custom size/i });
      if ((await frontCustomBtn.getAttribute("aria-pressed")) === "true") {
        await frontCustomBtn.click();
      }
      const backBtn = printsSection.getByRole("button", { name: /Back print/i });
      if ((await backBtn.getAttribute("aria-pressed")) === "false") {
        await backBtn.click();
      }
      await expect(backBtn).toHaveAttribute("aria-pressed", "true");
      await backBtn.click();
      await expect(backBtn).toHaveAttribute("aria-pressed", "false");

      await expect(printsSection.getByText("0 selected")).toBeVisible();
      await expect(
        printsSection.getByText(/No customization selected — your garment will be delivered plain/i)
      ).toBeVisible();
      await expect(printsSection.getByText("Choose a standard size")).toBeVisible();
      await expect(page.getByText("Plain (0 prints)", { exact: true })).toBeVisible();
      await expect(page.getByTestId("customize-place-order-btn")).toBeEnabled();

      // (b) Select Left sleeve -> price line, 7 × 7 cm size, and 360 hint appear
      const leftSleeveBtn = printsSection.getByRole("button", { name: /Left sleeve print/i });
      await leftSleeveBtn.click();
      await expect(leftSleeveBtn).toHaveAttribute("aria-pressed", "true");
      await expect(leftSleeveBtn).toContainText(/up to 7 × 7 cm/i);
      await expect(printsSection.getByRole("button", { name: /Preview on the 360° tab/i })).toBeVisible();
      await expect(page.getByText("1 print", { exact: true })).toBeVisible();

      // (c) Select Back plus Left sleeve, uncheck Back -> totals and "1 print" chip update
      await backBtn.click();
      await expect(page.getByText("2 prints", { exact: true })).toBeVisible();
      await expect(page.getByText(/Back Print.*:/i)).toBeVisible();
      await expect(page.getByText(/Left sleeve print:/i)).toBeVisible();

      await backBtn.click();
      await expect(backBtn).toHaveAttribute("aria-pressed", "false");
      await expect(page.getByText("1 print", { exact: true })).toBeVisible();

      // Reset Back/Left before next garment iteration
      await leftSleeveBtn.click();
      await frontCustomBtn.click();
    }

    // (d) Keyboard: focus a placement card and press Space to toggle
    const rightSleeveBtn = printsSection.getByRole("button", { name: /Right sleeve print/i });
    await rightSleeveBtn.focus();
    await page.keyboard.press("Space");
    await expect(rightSleeveBtn).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Space");
    await expect(rightSleeveBtn).toHaveAttribute("aria-pressed", "false");

    // (e) Confirm + Undo when placement has text artwork
    const backBtnFinal = printsSection.getByRole("button", { name: /Back print/i });
    await backBtnFinal.click();
    await page.getByRole("button", { name: /Add text/i }).click();
    await page.getByLabel("Print text").fill("D19 TEST");
    await backBtnFinal.click();
    const confirmDialog = printsSection.getByRole("alertdialog", { name: /Confirm remove Back print/i });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole("button", { name: "Undo" }).click();
    await expect(confirmDialog).toBeHidden();
    await expect(backBtnFinal).toHaveAttribute("aria-pressed", "true");
    await backBtnFinal.click();
    await confirmDialog.getByRole("button", { name: "Remove" }).click();
    await expect(backBtnFinal).toHaveAttribute("aria-pressed", "false");

    expect(consoleErrors).toEqual([]);
  });

  test("unticking all options prompts for standard size and confirms plain order via popup", async ({
    page,
  }) => {
    await page.goto("/customize", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/04 PRINTS/i)).toBeVisible({ timeout: 25000 });

    const printsSection = page
      .locator("div.bg-white.rounded-2xl")
      .filter({ has: page.getByRole("heading", { name: /04 PRINTS/i }) });

    // Untick default Custom size -> asks for standard size and drops placements to 0
    const customSizeBtn = printsSection.getByRole("button", { name: /Custom size/i });
    await customSizeBtn.click();
    await expect(customSizeBtn).toHaveAttribute("aria-pressed", "false");
    await expect(printsSection.getByText("Choose a standard size")).toBeVisible();

    // Pick standard size M inside the Step 04 standard size prompt
    await printsSection.getByRole("button", { name: "M", exact: true }).click();
    await expect(page.getByText(/Standard size: Size M/i)).toBeVisible();

    // Click main CTA with all options unticked -> popup appears
    await page.getByTestId("customize-place-order-btn").click();
    const dialog = page.getByRole("dialog", { name: "No customization selected" });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText("You are proceeding with no customization. Your tee will be delivered plain.")
    ).toBeVisible();

    // "Go back" closes popup and keeps selections unchanged
    await dialog.getByRole("button", { name: "Go back" }).click();
    await expect(dialog).toBeHidden();
    await expect(customSizeBtn).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText(/Standard size: Size M/i)).toBeVisible();
  });

  test("deep links resolve left-sleeve, right-sleeve, outer-sleeve legacy, and ignore invalid", async ({
    page,
  }) => {
    const printsSection = page
      .locator("div.bg-white.rounded-2xl")
      .filter({ has: page.getByRole("heading", { name: "04 PRINTS" }) });

    await page.goto("/customize?placement=outer-sleeve", { waitUntil: "networkidle" });
    const leftBtn = printsSection.getByRole("button", { name: /Left sleeve print/i });
    await expect(leftBtn).toHaveAttribute("aria-pressed", "true", { timeout: 25000 });
    await expect(printsSection.getByText("1 selected")).toBeVisible();

    await page.goto("/customize?placement=left-sleeve,right-sleeve", { waitUntil: "networkidle" });
    await expect(printsSection.getByRole("button", { name: /Left sleeve print/i })).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 25000 }
    );
    await expect(printsSection.getByRole("button", { name: /Right sleeve print/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(page.getByText("Mirror for other sleeve")).toBeVisible();

    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const req = indexedDB.deleteDatabase("district19_studio_db");
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
          req.onblocked = () => resolve();
        })
    );
    await page.goto("/customize?placement=unknown-invalid", { waitUntil: "networkidle" });
    await expect(printsSection.getByRole("button", { name: /Custom size/i })).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 25000 }
    );
  });
});
