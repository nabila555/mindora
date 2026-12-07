import { expect, test, type Locator, type Page } from "@playwright/test";

import { createNote, details } from "./support/notes";
import { createConfirmedUser } from "./support/supabase";

/**
 * Phase 4: the knowledge graph. Each run signs in a fresh user, so the graph
 * holds only the notes this test creates.
 */

test.skip(({ isMobile }) => isMobile, "Dragging on the graph is a desktop interaction");
test.use({ storageState: { cookies: [], origins: [] } });

const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
const edges = (page: Page) => page.locator(".react-flow__edge");

/**
 * The node's position in graph coordinates, from React Flow's transform,
 * rounded the way the app rounds positions before saving them.
 */
async function flowPosition(locator: Locator) {
  const transform = await locator.evaluate((element) => (element as HTMLElement).style.transform);
  const match = /translate\(([-\d.]+)px, ?([-\d.]+)px\)/.exec(transform);
  if (!match) throw new Error(`Unexpected transform: ${transform}`);
  return { x: Math.round(Number(match[1])), y: Math.round(Number(match[2])) };
}

async function center(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Element is not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Waits for a server action call whose arguments contain every one of `parts`.
 * Matching on the arguments tells a position save apart from, say, a link that
 * is still being saved.
 */
function waitForAction(page: Page, ...parts: string[]) {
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

test("notes can be linked, arranged and opened on the graph", async ({ page }, testInfo) => {
  const user = await createConfirmedUser("graph", "Graph Tester");
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  const alpha = await createNote(page, "Alpha", "First idea");
  const beta = await createNote(page, "Beta", "Second idea");
  const gamma = await createNote(page, "Gamma", "Third idea");

  // Link from the note page, without the graph.
  await page.goto(`/notes/${alpha}`);
  await details(page).getByRole("button", { name: "Link a note" }).click();
  await page.getByRole("textbox", { name: "Search notes to link" }).fill("Bet");
  await page.getByRole("button", { name: "Beta" }).click();
  const linked = details(page).getByRole("list", { name: "Linked notes" });
  await expect(linked.getByRole("link", { name: "Beta" })).toBeVisible();
  await page.reload();
  await expect(linked.getByRole("link", { name: "Beta" })).toBeVisible();

  // The graph shows all three notes and the link.
  // The automatic layout is saved once, for every note.
  const layoutSaved = waitForAction(page, '"noteId"', alpha, beta, gamma);
  await page.goto("/graph");
  await expect(page.locator(".react-flow__node")).toHaveCount(3);
  await expect(edges(page)).toHaveCount(1);
  await layoutSaved;
  await testInfo.attach("graph", { body: await page.screenshot(), contentType: "image/png" });

  // Drag from Gamma's dot onto Alpha to link them.
  const linkSaved = waitForAction(page, '"sourceId"', gamma, alpha);
  const handle = node(page, gamma).locator(".graph-handle");
  const from = await center(handle);
  const to = await center(node(page, alpha));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  await expect(edges(page)).toHaveCount(2);
  await linkSaved;

  // Drag Beta somewhere else; the position is saved.
  const before = await flowPosition(node(page, beta));
  const betaCenter = await center(node(page, beta));
  const saved = waitForAction(page, '"noteId"', beta);
  await page.mouse.move(betaCenter.x, betaCenter.y);
  await page.mouse.down();
  await page.mouse.move(betaCenter.x + 120, betaCenter.y + 80, { steps: 10 });
  await page.mouse.up();
  const moved = await flowPosition(node(page, beta));
  expect(moved).not.toEqual(before);
  await saved;

  await page.reload();
  await expect(edges(page)).toHaveCount(2);
  await expect.poll(() => flowPosition(node(page, beta))).toEqual(moved);
  await testInfo.attach("graph-after", { body: await page.screenshot(), contentType: "image/png" });

  // Remove a link with the keyboard.
  await edges(page).first().focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Delete");
  await expect(edges(page)).toHaveCount(1);
  await expect(page.getByText(/^Unlinked/)).toBeVisible();
  await page.reload();
  await expect(edges(page)).toHaveCount(1);

  // Find a note, then open it from the panel; double-click opens it too.
  await page.getByRole("combobox", { name: "Find a note" }).selectOption({ label: "Gamma" });
  await page.getByRole("link", { name: "Open note" }).click();
  await expect(page).toHaveURL(new RegExp(`/notes/${gamma}$`));

  await page.goto("/graph");
  await node(page, alpha).dblclick();
  await expect(page).toHaveURL(new RegExp(`/notes/${alpha}$`));
});

test("the graph explains itself when there are no notes", async ({ page }) => {
  const user = await createConfirmedUser("graph-empty");
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/graph");
  await expect(page.getByText("Nothing to connect yet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Write a note" })).toBeVisible();
});
