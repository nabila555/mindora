import { expect, test, type Page } from "@playwright/test";

const sidebar = (page: Page) => page.locator('[data-slot="sidebar"]').first();

test.describe("desktop shell", () => {
  test.skip(({ isMobile }) => isMobile, "Desktop-only layout");

  test("sidebar navigation moves between sections and marks the current page", async ({ page }) => {
    await page.goto("/dashboard");
    const nav = page.getByRole("navigation", { name: "Main" });

    await nav.getByRole("link", { name: "Notes" }).click();
    await expect(page).toHaveURL(/\/notes$/);
    await expect(page.getByRole("heading", { level: 1, name: "Notes" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Notes" })).toHaveAttribute("aria-current", "page");

    await nav.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  });

  test("Ctrl+B collapses the sidebar and the choice survives a reload", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(sidebar(page)).toHaveAttribute("data-state", "expanded");

    // The shortcut listener attaches on hydration; retry until the app responds.
    await expect(async () => {
      await page.keyboard.press("Control+b");
      await expect(sidebar(page)).toHaveAttribute("data-state", "collapsed", { timeout: 1000 });
    }).toPass();

    await page.reload();
    await expect(sidebar(page)).toHaveAttribute("data-state", "collapsed");

    await page.getByRole("button", { name: "Toggle sidebar", exact: true }).click();
    await expect(sidebar(page)).toHaveAttribute("data-state", "expanded");
  });
});

test.describe("mobile shell", () => {
  test.skip(({ isMobile }) => !isMobile, "Mobile-only layout");

  test("navigation opens in a sheet and closes after choosing a page", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Toggle sidebar", exact: true }).click();

    const sheet = page.getByRole("dialog", { name: "Navigation" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("link", { name: "Bookmarks" }).click();

    await expect(page).toHaveURL(/\/bookmarks$/);
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Bookmarks" })).toBeVisible();
  });
});
