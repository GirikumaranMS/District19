import { test, expect } from "@playwright/test";

const EXPECTED_MESSAGE =
  "I'm interested in your T-shirts and have an enquiry regarding an order. Could you please help me?";
const EXPECTED_IG_URL = "https://ig.me/m/district19_official_2";

test.describe("Instagram DM copy-and-open popup", () => {
  test("copies message and shows Open Instagram link when clipboard succeeds", async ({
    page,
    context,
    browserName,
  }) => {
    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    }

    await page.addInitScript(() => {
      (window as unknown as { __copiedText?: string }).__copiedText = undefined;
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            (window as unknown as { __copiedText?: string }).__copiedText = text;
          },
        },
      });
    });

    await page.goto("/contact", { waitUntil: "domcontentloaded" });

    const dmButton = page.getByRole("link", { name: /DM District19 on Instagram/i }).last();
    await dmButton.click();

    const dialog = page.getByRole("dialog", {
      name: /Ready to send|Copy your enquiry message/i,
    });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText("Message copied! Paste it in our Instagram DM and tap Send.")
    ).toBeVisible();

    const openLink = dialog.getByRole("link", { name: "Open Instagram" });
    await expect(openLink).toHaveAttribute("href", EXPECTED_IG_URL);
    await expect(openLink).toHaveAttribute("target", "_blank");

    const copiedText = await page.evaluate(
      () => (window as unknown as { __copiedText?: string }).__copiedText
    );
    expect(copiedText).toBe(EXPECTED_MESSAGE);

    await dialog.getByRole("button", { name: /Close Instagram DM dialog/i }).click();
    await expect(dialog).toBeHidden();
  });

  test("shows manual copy message box when clipboard copy fails", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error("Clipboard denied");
          },
        },
      });
      document.execCommand = () => false;
    });

    await page.goto("/contact", { waitUntil: "domcontentloaded" });

    await page.getByRole("link", { name: /DM District19 on Instagram/i }).first().click();

    const dialog = page.getByRole("dialog", {
      name: /Ready to send|Copy your enquiry message/i,
    });
    await expect(dialog).toBeVisible();

    const textarea = dialog.getByRole("textbox", { name: /Instagram DM enquiry message/i });
    await expect(textarea).toBeVisible();
    await expect(textarea).toHaveValue(EXPECTED_MESSAGE);

    const openLink = dialog.getByRole("link", { name: "Open Instagram" });
    await expect(openLink).toHaveAttribute("href", EXPECTED_IG_URL);
    await expect(openLink).toHaveAttribute("target", "_blank");
  });

  test("works on floating widget and mobile menu drawer", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __copiedText?: string }).__copiedText = undefined;
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            (window as unknown as { __copiedText?: string }).__copiedText = text;
          },
        },
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Floating Instagram DM icon button
    const floatingIg = page.getByTestId("whatsapp-floating").getByRole("link", {
      name: /DM us on Instagram/i,
    });
    await expect(floatingIg).toBeVisible();
    await floatingIg.click();

    const dialog = page.getByRole("dialog", {
      name: /Ready to send|Copy your enquiry message/i,
    });
    await expect(
      dialog.getByText("Message copied! Paste it in our Instagram DM and tap Send.")
    ).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Open Instagram" })).toHaveAttribute(
      "href",
      EXPECTED_IG_URL
    );
    await dialog.getByRole("button", { name: /Close Instagram DM dialog/i }).click();

    // Footer "DM on Instagram" link
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: /DM District19 on Instagram/i })
      .click();
    await expect(
      dialog.getByText("Message copied! Paste it in our Instagram DM and tap Send.")
    ).toBeVisible();
    await dialog.getByRole("button", { name: /Close Instagram DM dialog/i }).click();

    // Mobile drawer "DM on Instagram" button
    await page.getByRole("button", { name: /menu|open navigation/i }).first().click();
    await page
      .getByRole("navigation", { name: "Mobile primary" })
      .getByRole("link", { name: /DM District19 on Instagram/i })
      .click();
    await expect(
      dialog.getByText("Message copied! Paste it in our Instagram DM and tap Send.")
    ).toBeVisible();
  });
});
