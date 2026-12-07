import { expect, test as setup } from "@playwright/test";

import { createConfirmedUser } from "./support/supabase";

export const AUTH_STATE = "playwright/.auth/user.json";

/**
 * Signs a fresh, confirmed user in through the real login form and saves the
 * session, so the other specs start signed in.
 */
setup("sign in a shared test user", async ({ page }) => {
  const user = await createConfirmedUser("shared", "Shared Tester");

  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await page.context().storageState({ path: AUTH_STATE });
});
