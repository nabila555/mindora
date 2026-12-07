import { expect, test } from "@playwright/test";

import { createNote, details, main, unique } from "./support/notes";

/** Phase 5: archive, trash, restore and delete for good. */

test.skip(({ isMobile }) => isMobile, "Covered on desktop; the flows are identical on mobile");

test("an archived note leaves the notes list and can be brought back", async ({ page }) => {
  const title = unique("Shelved");
  const id = await createNote(page, title, "Old plans");

  await details(page).getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Note archived")).toBeVisible();
  await expect(main(page).getByText("This note is archived")).toBeVisible();

  await page.goto("/notes");
  await expect(main(page).getByRole("link", { name: new RegExp(title) })).toBeHidden();

  await page.goto("/archive");
  await main(page)
    .getByRole("link", { name: new RegExp(title) })
    .click();
  await expect(page).toHaveURL(new RegExp(`/notes/${id}$`));
  await details(page).getByRole("button", { name: "Unarchive" }).click();
  await expect(main(page).getByText("This note is archived")).toBeHidden();

  await page.goto("/notes");
  await expect(main(page).getByRole("link", { name: new RegExp(title) })).toBeVisible();
});

test("a trashed note can be undone, restored, and deleted for good", async ({ page }) => {
  const title = unique("Binned");
  const id = await createNote(page, title, "Maybe later");

  // Undo straight from the toast.
  await details(page).getByRole("button", { name: "Move to trash" }).click();
  await expect(page).toHaveURL(/\/notes$/);
  // The toast's Undo, not the editor toolbar's.
  await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
  await expect(page).toHaveURL(new RegExp(`/notes/${id}$`));
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(title);

  // Restore from the trash page.
  await details(page).getByRole("button", { name: "Move to trash" }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await page.goto("/trash");
  const trash = main(page).getByRole("list", { name: "Trash" });
  await trash.getByRole("button", { name: `Restore ${title}` }).click();
  await expect(page.getByText(`Restored “${title}”`)).toBeVisible();
  await expect(trash.getByText(title)).toBeHidden();

  await page.goto("/notes");
  await expect(main(page).getByRole("link", { name: new RegExp(title) })).toBeVisible();

  // Trash again, then delete for good.
  await page.goto(`/notes/${id}`);
  await details(page).getByRole("button", { name: "Move to trash" }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await page.goto("/trash");
  await main(page)
    .getByRole("button", { name: `Delete ${title} forever` })
    .click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete forever" }).click();
  await expect(main(page).getByText(title)).toBeHidden();

  // Streamed notFound(): the page says so, though the status code is already 200.
  await page.goto(`/notes/${id}`);
  await expect(main(page).getByText("Note not found")).toBeVisible();
});
