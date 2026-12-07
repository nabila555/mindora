import { expect, test } from "@playwright/test";

test.describe("theme", () => {
  test.use({ colorScheme: "light" });

  test("follows the OS by default", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "dark" });
    const page = await context.newPage();
    await page.goto("/dashboard");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await context.close();
  });

  test("header menu switches to dark and it persists without a flash", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

    await page.getByRole("button", { name: "Change theme" }).click();
    await page.getByRole("menuitemradio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    // Record the class at the earliest moment of the next load, before React hydrates.
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        (window as unknown as { __initialDark: boolean }).__initialDark =
          document.documentElement.classList.contains("dark");
      });
    });
    await page.reload();
    expect(
      await page.evaluate(() => (window as unknown as { __initialDark: boolean }).__initialDark),
    ).toBe(true);
  });

  test("settings page changes the theme", async ({ page }) => {
    await page.goto("/settings");
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await page.getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  });
});
