import { randomUUID } from "node:crypto";

import { expect, type Page } from "@playwright/test";

export const unique = (label: string) => `${label} ${randomUUID().slice(0, 6)}`;
export const main = (page: Page) => page.getByRole("main");
export const details = (page: Page) => page.getByRole("complementary", { name: "Note details" });
export const saveStatus = (page: Page) =>
  page.getByRole("status").filter({ hasText: /Saved|Saving|Unsaved|Not saved/ });

/** Creates a note through the UI, waits for autosave, and returns its id. */
export async function createNote(page: Page, title: string, body: string): Promise<string> {
  await page.goto("/notes");
  await main(page).getByRole("button", { name: "New note" }).first().click();
  await expect(page).toHaveURL(/\/notes\/[0-9a-f-]{36}$/);

  await page.getByRole("textbox", { name: "Title" }).fill(title);
  const content = page.getByRole("textbox", { name: "Note content" });
  await content.click();
  await content.pressSequentially(body);
  await expect(saveStatus(page)).toHaveText(/Saved/, { timeout: 10_000 });
  return new URL(page.url()).pathname.split("/").pop()!;
}
