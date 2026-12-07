import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { createNote, main, unique } from "./support/notes";

/** Phase 5: full-text search and the command palette. */

test.skip(({ isMobile }) => isMobile, "Covered on desktop; the flows are identical on mobile");

/** A made-up word that only this test run's note contains. */
const keyword = () => `zq${randomUUID().replaceAll("-", "").slice(0, 10)}`;

test("the command palette finds a note by a word in its body", async ({ page }) => {
  const word = keyword();
  const title = unique("Findable");
  const id = await createNote(page, title, `Somewhere in here is ${word} hiding`);

  await page.goto("/dashboard");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  // Retried: the shortcut only works once the page has hydrated.
  await expect(async () => {
    await page.keyboard.press("ControlOrMeta+k");
    await expect(palette).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
  await palette.getByRole("combobox").fill(word.slice(0, 8));

  const option = palette.getByRole("option", { name: new RegExp(title) });
  await expect(option).toBeVisible();
  await option.click();
  await expect(page).toHaveURL(new RegExp(`/notes/${id}$`));
});

test("the search page highlights matches and links to the note", async ({ page }) => {
  const word = keyword();
  const title = unique("Highlighted");
  const id = await createNote(page, title, `Look for ${word} in the results`);

  await page.goto("/search");
  const form = main(page).getByRole("search");
  await form.getByRole("searchbox", { name: "Search your notes" }).fill(word);
  await form.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(new RegExp(`/search\\?q=${word}$`));

  const results = main(page).getByRole("list", { name: "Search results" });
  await expect(results.locator("mark")).toHaveText(word);
  await results.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page).toHaveURL(new RegExp(`/notes/${id}$`));
});

test("searching for nothing that exists says so", async ({ page }) => {
  await page.goto(`/search?q=${keyword()}`);
  await expect(main(page).getByText("No matches")).toBeVisible();
});
