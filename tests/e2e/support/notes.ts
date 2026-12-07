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

/**
 * Waits for a server action call whose arguments contain every one of `parts`.
 * Matching on the arguments tells a position save apart from, say, a link that
 * is still being saved.
 */
export function waitForAction(page: Page, ...parts: string[]) {
  return page.waitForResponse(
    (response) => {
      const request = response.request();
      const body = request.postData() ?? "";
      return (
        request.method() === "POST" &&
        request.headers()["next-action"] !== undefined &&
        parts.every((part) => body.includes(part)) &&
        response.ok()
      );
    },
    { timeout: 10_000 },
  );
}
