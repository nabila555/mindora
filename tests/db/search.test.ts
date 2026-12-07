import { beforeAll, describe, expect, it } from "vitest";

import { createTestDb, type TestDb } from "./harness";

type Result = {
  id: string;
  title: string;
  snippet: string;
  is_archived: boolean;
  rank: number;
};

let t: TestDb;
let alice: string;
let bob: string;

beforeAll(async () => {
  t = await createTestDb();
  alice = await t.createUser("alice-search@example.com");
  bob = await t.createUser("bob-search@example.com");

  await t.asUserCommit(alice, async (tx) => {
    const insert = (title: string, text: string, extra = "") =>
      tx.query(
        `insert into public.notes (title, content_text${extra ? `, ${extra}` : ""})
         values ($1, $2${extra ? ", now()" : ""})`,
        [title, text],
      );
    await insert("Reading list", "Books about gardening and slow living.");
    await insert("Garden plan", "Plant tomatoes in spring. Reading about soil.");
    await insert("Old gardening notes", "Compost tips from last year.", "archived_at");
    await insert("Trashed garden idea", "Should never appear.", "deleted_at");
  });
  await t.asUserCommit(bob, (tx) =>
    tx.query("insert into public.notes (title) values ('Bob garden secrets')"),
  );
});

const search = (user: string, query: string, limit?: number) =>
  t.asUser(user, async (tx) => {
    const { rows } = await tx.query<Result>(
      limit === undefined
        ? "select * from public.search_notes($1)"
        : "select * from public.search_notes($1, $2)",
      limit === undefined ? [query] : [query, limit],
    );
    return rows;
  });

describe("search_notes", () => {
  it("matches word prefixes and stems, best title match first", async () => {
    const rows = await search(alice, "gard");
    expect(rows.map((row) => row.title)).toEqual([
      "Garden plan",
      "Reading list",
      "Old gardening notes",
    ]);
  });

  it("requires every word", async () => {
    const rows = await search(alice, "reading soil");
    expect(rows.map((row) => row.title)).toEqual(["Garden plan"]);
  });

  it("ranks archived notes after active ones and flags them", async () => {
    const rows = await search(alice, "gardening");
    expect(rows.at(-1)).toMatchObject({ title: "Old gardening notes", is_archived: true });
  });

  it("never returns trashed notes or other users' notes", async () => {
    const titles = (await search(alice, "garden")).map((row) => row.title);
    expect(titles).not.toContain("Trashed garden idea");
    expect(titles).not.toContain("Bob garden secrets");
  });

  it("highlights matches with control characters, not HTML", async () => {
    const [row] = await search(alice, "tomatoes");
    expect(row!.snippet).toContain("\u0001tomatoes\u0002");
    expect(row!.snippet).not.toContain("<b>");
  });

  it("treats tsquery syntax as plain text", async () => {
    for (const query of ["garden & !plan", "'); drop table notes; --", "a | b <-> c", ":*"]) {
      await expect(search(alice, query)).resolves.toBeInstanceOf(Array);
    }
    expect((await search(alice, "garden & !plan")).map((row) => row.title)).toContain(
      "Garden plan",
    );
  });

  it("returns nothing for an empty or punctuation-only query", async () => {
    expect(await search(alice, "")).toEqual([]);
    expect(await search(alice, "  ?! ")).toEqual([]);
  });

  it("caps the number of results", async () => {
    expect(await search(alice, "gard", 1)).toHaveLength(1);
    expect(await search(alice, "gard", 0)).toHaveLength(1);
  });

  it("is not available to signed-out visitors", async () => {
    await expect(
      t.asAnon((tx) => tx.query("select * from public.search_notes('garden')")),
    ).rejects.toThrow(/permission denied/);
  });
});
