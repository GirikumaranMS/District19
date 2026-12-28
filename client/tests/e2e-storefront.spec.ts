import { expect, test } from "@playwright/test";

test.describe("District19 Full-Stack Storefront & Studio Smoke Flow", () => {
  test("navigates storefront homepage -> shop filters -> product detail -> studio -> cart", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText(/DISTRICT19/i).first()).toBeVisible();

    await page.goto("/shop");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.goto("/design/oversized-custom-blank");
    await expect(page.getByText(/Print Area:/i)).toBeVisible();

    await page.goto("/cart");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
