import { randomInt } from "node:crypto";

import { expect, test } from "@playwright/test";

import { main, saveStatus } from "./support/notes";

/** Phase 5: the daily journal. */

test.skip(({ isMobile }) => isMobile, "Covered on desktop; the flows are identical on mobile");

/** A random day, so parallel runs sharing one user never write on the same page. */
function randomDay(): string {
  const date = new Date(Date.UTC(1950, 0, 1) + randomInt(0, 36_000) * 86_400_000);
  return date.toISOString().slice(0, 10);
}

test("a journal page is started, written, and found again from the next day", async ({ page }) => {
  const day = randomDay();
  await page.goto(`/journal/${day}`);
  await expect(main(page).getByText("No page for this day")).toBeVisible();

  await main(page).getByRole("button", { name: "Start writing" }).click();
  const content = page.getByRole("textbox", { name: "Note content" });
  await content.click();
  await content.pressSequentially("Walked by the river.");
  await expect(saveStatus(page)).toHaveText(/Saved/, { timeout: 10_000 });

  await main(page).getByRole("link", { name: "Next day" }).click();
  await expect(page).not.toHaveURL(new RegExp(`/journal/${day}$`));
  await main(page).getByRole("link", { name: "Previous day" }).click();
  await expect(page).toHaveURL(new RegExp(`/journal/${day}$`));
  await expect(page.getByRole("textbox", { name: "Note content" })).toContainText(
    "Walked by the river.",
  );
});

test("the journal opens on today and the dashboard links to it", async ({ page }) => {
  await page.goto("/journal");
  await expect(main(page).getByText("Today", { exact: true })).toBeVisible();

  await page.goto("/dashboard");
  const card = main(page).getByRole("region", { name: "Today's journal" });
  await expect(
    card
      .getByRole("button", { name: "Start writing" })
      .or(card.getByRole("link", { name: "Continue writing" })),
  ).toBeVisible();
});

test("an invalid day is not found", async ({ page }) => {
  // notFound() runs inside a streamed Suspense boundary, after the 200 status was sent,
  // so check the page rather than the status code.
  await page.goto("/journal/2026-02-30");
  await expect(page.getByText("Page not found")).toBeVisible();
});
