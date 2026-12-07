import { expect, test } from "@playwright/test";

import { createNote, details, main, unique, waitForAction } from "./support/notes";

/** Phase 5: tag filtering and recently viewed notes. */

test.skip(({ isMobile }) => isMobile, "Covered on desktop; the flows are identical on mobile");

test("the notes list can be filtered by tag from the tags page", async ({ page }) => {
  const tag = unique("filter").replace(" ", "-");
  const tagged = unique("Tagged");
  const untagged = unique("Plain");
  await createNote(page, untagged, "No tag here");
  await createNote(page, tagged, "Has a tag");

  await details(page).getByRole("button", { name: "Add tag" }).click();
  const search = page.getByRole("textbox", { name: "Find or create a tag" });
  await search.fill(tag);
  // The tag shows at once; wait for the server to save it before leaving the page.
  const tagSaved = waitForAction(page, tag);
  await search.press("Enter");
  await tagSaved;
  await expect(
    details(page).getByRole("list", { name: "Tags on this note" }).getByText(tag),
  ).toBeVisible();

  await page.goto("/tags");
  await main(page)
    .getByRole("link", { name: `Show notes tagged #${tag}` })
    .click();
  await expect(page).toHaveURL(/\/notes\?tag=[0-9a-f-]{36}$/);

  const list = main(page).getByRole("list", { name: `Notes tagged #${tag}` });
  await expect(list.getByRole("link", { name: new RegExp(tagged) })).toBeVisible();
  await expect(list.getByRole("link", { name: new RegExp(untagged) })).toBeHidden();

  // The selected chip clears the filter.
  await main(page)
    .getByRole("navigation", { name: "Filter by tag" })
    .getByRole("link", { name: new RegExp(`#${tag}`) })
    .click();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(main(page).getByRole("link", { name: new RegExp(untagged) })).toBeVisible();
});

test("opened notes show up under recently viewed", async ({ page }) => {
  const title = unique("Visited");
  const id = await createNote(page, title, "Seen recently");
  await page.goto("/notes");
  await page.goto(`/notes/${id}`);
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(title);

  await expect(async () => {
    await page.goto("/dashboard");
    await expect(
      main(page)
        .getByRole("region", { name: "Recently viewed" })
        .getByRole("link", { name: new RegExp(title) }),
    ).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
});

test("keyboard shortcuts navigate, open help, and can be turned off", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(main(page).getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

  // Retried: the listener only exists once the page has hydrated.
  await expect(async () => {
    await page.keyboard.press("g");
    await page.keyboard.press("n");
    await expect(page).toHaveURL(/\/notes$/, { timeout: 1_000 });
  }).toPass({ timeout: 10_000 });

  await page.keyboard.press("?");
  const help = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(help).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(help).toBeHidden();

  await page.goto("/settings");
  const toggle = main(page).getByRole("checkbox", { name: "Single-key shortcuts" });
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await page.keyboard.press("g");
  await page.keyboard.press("d");
  await expect(page).toHaveURL(/\/settings$/);

  // Leave shortcuts on for other tests that share this browser storage.
  await toggle.click();
  await expect(toggle).toBeChecked();
});
