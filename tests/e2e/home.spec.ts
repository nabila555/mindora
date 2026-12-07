import { expect, test } from "@playwright/test";

test("landing page shows the product and opens the app", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Second Brain/);
  await expect(page.getByRole("heading", { level: 1, name: "Second Brain" })).toBeVisible();
  await expect(
    page.getByText("Your mind is for having ideas, not remembering everything."),
  ).toBeVisible();

  await page.getByRole("link", { name: /open your second brain/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
});

test("unknown routes show a helpful not-found page", async ({ page }) => {
  const response = await page.goto("/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("Page not found")).toBeVisible();
  await page.getByRole("link", { name: "Go to dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});
