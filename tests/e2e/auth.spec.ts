import { expect, test, type Page } from "@playwright/test";

import {
  createConfirmedUser,
  TEST_PASSWORD,
  uniqueEmail,
  waitForAuthLink,
  waitForEmailCount,
} from "./support/supabase";

// These flows start signed out.
test.use({ storageState: { cookies: [], origins: [] } });

async function signInWith(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("signed-out visitors are sent to login and returned afterwards", async ({ page }) => {
  const user = await createConfirmedUser("redirect");

  await page.goto("/notes?view=recent");
  await expect(page).toHaveURL(/\/login\?next=%2Fnotes%3Fview%3Drecent$/);

  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/notes\?view=recent$/);
});

test("sign up, confirm by email, land on the dashboard", async ({ page }) => {
  const email = uniqueEmail("signup");

  await page.goto("/signup");
  await page.getByLabel("Name", { exact: true }).fill("Ada Lovelace");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  // Unconfirmed accounts cannot sign in yet.
  await signInWith(page, email, TEST_PASSWORD);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Confirm your email address first",
  );

  await page.goto(await waitForAuthLink(email, /Confirm your Mindora account/));
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
});

test("an unconfirmed user can have the confirmation email sent again", async ({ page }) => {
  const email = uniqueEmail("resend");
  const subject = /Confirm your Mindora account/;

  await page.goto("/signup");
  await page.getByLabel("Name", { exact: true }).fill("Resend Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  // The resend cooldown starts with the first email.
  await expect(page.getByRole("button", { name: /^Resend in \d+s$/ })).toBeDisabled();
  await waitForEmailCount(email, subject, 1);

  // From sign-in, which says the email isn't confirmed and offers to resend it.
  await signInWith(page, email, TEST_PASSWORD);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Confirm your email address first",
  );
  // The local stack allows one email a second per address, and this can run
  // within a second of sign-up; a rate-limited attempt is simply tried again.
  await expect(async () => {
    await page.getByRole("button", { name: "Resend confirmation email" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      "We sent a new confirmation link.",
      { timeout: 2_000 },
    );
  }).toPass({ timeout: 15_000 });
  await waitForEmailCount(email, subject, 2);

  // The newest link confirms the account.
  await page.goto(await waitForAuthLink(email, subject));
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("the resend page doesn't reveal whether an account exists", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Send it again" }).click();
  await expect(page).toHaveURL(/\/resend-confirmation$/);

  // A role, not a label: Next keeps a hidden copy of the login form after navigating.
  await page.getByRole("textbox", { name: "Email" }).fill(uniqueEmail("nobody"));
  await page.getByRole("button", { name: "Send confirmation link" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText(
    "is waiting to be confirmed",
  );
});

test("wrong password shows an error and keeps the email", async ({ page }) => {
  const user = await createConfirmedUser("wrongpw");
  await signInWith(page, user.email, "not-the-password-1");

  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Email or password is incorrect.",
  );
  await expect(page.getByLabel("Email")).toHaveValue(user.email);
  await expect(page).toHaveURL(/\/login$/);
});

test("signed-in users skip the login page and can sign out", async ({ page, isMobile }) => {
  const user = await createConfirmedUser("signout", "Grace Hopper");
  await signInWith(page, user.email, user.password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/login");
  await expect(page).toHaveURL(/\/dashboard$/);

  if (isMobile) await page.getByRole("button", { name: "Toggle sidebar", exact: true }).click();
  await page.getByRole("button", { name: /Grace Hopper/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
});

test("forgot password sends a link that lets the user choose a new one", async ({ page }) => {
  const user = await createConfirmedUser("reset");
  const newPassword = "brand-new-pass-2";

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText(
    "link to reset your password",
  );

  await page.goto(await waitForAuthLink(user.email, /Reset your Mindora password/));
  await expect(page).toHaveURL(/\/reset-password$/);

  await page.getByLabel("New password", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirm new password").fill(newPassword);
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText(
    "Your password has been updated.",
  );
  await page.getByRole("link", { name: "Continue to dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.context().clearCookies();
  await signInWith(page, user.email, user.password);
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Email or password is incorrect.",
  );
  await signInWith(page, user.email, newPassword);
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("an invalid email link explains what happened", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=not-a-real-token&type=email");
  await expect(page).toHaveURL(/\/login\?error=link_invalid$/);
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
});

test("users can edit their profile", async ({ page }) => {
  const user = await createConfirmedUser("profile", "Before Name");
  await signInWith(page, user.email, user.password);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/profile");
  // Roles, not labels: getByLabel also matches a hidden copy of the form that
  // React can keep while it re-renders the page.
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(user.email);
  const save = page.getByRole("button", { name: "Save changes" });
  await expect(save).toBeDisabled();

  await page.getByRole("textbox", { name: "Name", exact: true }).fill("After Name");
  await page.getByRole("combobox", { name: "Time zone" }).selectOption("Asia/Tokyo");
  await save.click();
  await expect(page.getByText("Profile saved")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("After Name");
  await expect(page.getByRole("combobox", { name: "Time zone" })).toHaveValue("Asia/Tokyo");
});
