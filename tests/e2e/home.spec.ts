import { expect, test } from "@playwright/test";

test("home page shows the product name and tagline", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Second Brain/);
  await expect(page.getByRole("heading", { level: 1, name: "Second Brain" })).toBeVisible();
  await expect(
    page.getByText("Your mind is for having ideas, not remembering everything."),
  ).toBeVisible();
});
