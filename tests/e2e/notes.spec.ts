import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

/**
 * Phase 3 journeys against the real stack. The desktop and mobile projects share
 * one signed-in user, so every name here is unique to its test run.
 */

test.skip(({ isMobile }) => isMobile, "Covered on desktop; the flows are identical on mobile");

const unique = (label: string) => `${label} ${randomUUID().slice(0, 6)}`;
const main = (page: Page) => page.getByRole("main");
const details = (page: Page) => page.getByRole("complementary", { name: "Note details" });
const saveStatus = (page: Page) =>
  page.getByRole("status").filter({ hasText: /Saved|Saving|Unsaved|Not saved/ });

async function createNote(page: Page, title: string, body: string) {
  await page.goto("/notes");
  await main(page).getByRole("button", { name: "New note" }).first().click();
  await expect(page).toHaveURL(/\/notes\/[0-9a-f-]{36}$/);

  await page.getByRole("textbox", { name: "Title" }).fill(title);
  const content = page.getByRole("textbox", { name: "Note content" });
  await content.click();
  await content.pressSequentially(body);
  await expect(saveStatus(page)).toHaveText(/Saved/, { timeout: 10_000 });
  return page.url();
}

test("a new note autosaves and survives a reload", async ({ page }) => {
  const title = unique("Autosave");
  const url = await createNote(page, title, "Remember the milk");

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(title);
  await expect(page.getByRole("textbox", { name: "Note content" })).toContainText(
    "Remember the milk",
  );

  await page.goto("/notes");
  const link = main(page).getByRole("link", { name: new RegExp(title) });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(url);
});

test("quick capture saves an idea that shows on the dashboard and in ideas", async ({ page }) => {
  const idea = unique("Idea");
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Capture" }).click();

  const dialog = page.getByRole("dialog", { name: "Capture an idea" });
  await dialog.getByRole("textbox", { name: "Idea" }).fill(`${idea}\nmore detail`);
  await dialog.getByRole("button", { name: "Save idea" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText("Idea captured")).toBeVisible();
  await expect(
    main(page)
      .getByRole("region", { name: "Ideas inbox" })
      .getByRole("link", { name: new RegExp(idea) }),
  ).toBeVisible();

  await page.goto("/notes");
  await expect(main(page).getByRole("link", { name: new RegExp(idea) })).toBeVisible();
});

test("tags can be added to a note, renamed and deleted", async ({ page }) => {
  const title = unique("Tagged");
  const tag = unique("topic").replace(" ", "-");
  await createNote(page, title, "Body");

  await details(page).getByRole("button", { name: "Add tag" }).click();
  const search = page.getByRole("textbox", { name: "Find or create a tag" });
  await search.fill(tag);
  await search.press("Enter");
  await expect(
    details(page).getByRole("list", { name: "Tags on this note" }).getByText(tag),
  ).toBeVisible();

  await page.reload();
  await expect(details(page).getByRole("list", { name: "Tags on this note" })).toContainText(tag);

  await page.goto("/tags");
  await main(page)
    .getByRole("button", { name: `Rename #${tag}` })
    .click();
  const renamed = `${tag}-x`;
  const input = main(page).getByRole("textbox", { name: `New name for #${tag}` });
  await input.fill(renamed);
  await input.press("Enter");
  await expect(page.getByText("Tag renamed")).toBeVisible();

  await main(page)
    .getByRole("button", { name: `Delete #${renamed}` })
    .click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete tag" }).click();
  await expect(main(page).getByText(`#${renamed}`)).toBeHidden();
});

test("a note can join a collection, be pinned, and be deleted", async ({ page }) => {
  const collection = unique("Project");
  await page.goto("/collections");
  await main(page)
    .getByRole("button", { name: /New collection|Create a collection/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "New collection" });
  await dialog.getByLabel("Name").fill(collection);
  await dialog.getByRole("button", { name: "Create collection" }).click();
  await expect(dialog).toBeHidden();

  const title = unique("Filed");
  await createNote(page, title, "Belongs somewhere");
  await details(page).getByLabel("Collection").selectOption({ label: collection });
  await details(page).getByRole("button", { name: "Pin to dashboard" }).click();
  await expect(details(page).getByRole("button", { name: "Unpin from dashboard" })).toBeVisible();

  await page.goto("/collections");
  await main(page)
    .getByRole("link", { name: new RegExp(collection) })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: collection })).toBeVisible();
  await expect(main(page).getByRole("link", { name: new RegExp(title) })).toBeVisible();

  await page.goto("/dashboard");
  const pinned = main(page).getByRole("region", { name: "Pinned" });
  await pinned.getByRole("link", { name: new RegExp(title) }).click();

  await details(page).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(main(page).getByRole("link", { name: new RegExp(title) })).toBeHidden();

  await page.goto("/collections");
  await main(page)
    .getByRole("link", { name: new RegExp(collection) })
    .click();
  await expect(main(page).getByText("This collection is empty")).toBeVisible();
  await main(page).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete collection" }).click();
  await expect(page).toHaveURL(/\/collections$/);
});

test("a bookmark is saved even when its page can't be fetched", async ({ page }) => {
  // .test never resolves, so this exercises the no-metadata path without the network.
  const host = `${randomUUID().slice(0, 8)}.example.test`;
  await page.goto("/bookmarks");
  await main(page).getByLabel("Save a link").fill(`${host}/article`);
  await main(page).getByRole("button", { name: "Save bookmark" }).click();

  await expect(main(page).getByRole("link", { name: new RegExp(host) })).toBeVisible();
});

test("bookmarks refuse addresses that are not web links", async ({ page }) => {
  await page.goto("/bookmarks");
  await main(page).getByLabel("Save a link").fill("javascript:alert(1)");
  await main(page).getByRole("button", { name: "Save bookmark" }).click();
  await expect(main(page).getByLabel("Save a link")).toHaveAttribute("aria-invalid", "true");
});
