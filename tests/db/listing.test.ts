import { beforeAll, describe, expect, it } from "vitest";

import { createTestDb, type TestDb } from "./harness";

let t: TestDb;
let alice: string;
let bob: string;

beforeAll(async () => {
  t = await createTestDb();
  alice = await t.createUser("alice-list@example.com");
  bob = await t.createUser("bob-list@example.com");

  await t.asUserCommit(alice, async (tx) => {
    const tag = await tx.query<{ id: string }>(
      "insert into public.tags (name) values ('reading') returning id",
    );
    const collection = await tx.query<{ id: string }>(
      "insert into public.collections (name) values ('Books') returning id",
    );
    const tagId = tag.rows[0]!.id;
    const collectionId = collection.rows[0]!.id;
    for (const deleted of [false, false, true]) {
      const note = await tx.query<{ id: string }>(
        `insert into public.notes (title, collection_id, deleted_at)
         values ('n', $1, ${deleted ? "now()" : "null"}) returning id`,
        [collectionId],
      );
      await tx.query("insert into public.note_tags (note_id, tag_id) values ($1, $2)", [
        note.rows[0]!.id,
        tagId,
      ]);
    }
  });
});

describe("notes.excerpt", () => {
  it("is a 240-character preview of the plain text", async () => {
    const excerpt = await t.asUser(alice, async (tx) => {
      const { rows } = await tx.query<{ excerpt: string }>(
        "insert into public.notes (content_text) values ($1) returning excerpt",
        ["x".repeat(1000)],
      );
      return rows[0]!.excerpt;
    });
    expect(excerpt).toHaveLength(240);
  });

  it("cannot be written directly", async () => {
    await expect(
      t.asUser(alice, (tx) => tx.query("insert into public.notes (excerpt) values ('x')")),
    ).rejects.toThrow(/non-DEFAULT value/);
  });
});

describe("count views", () => {
  it("count notes per tag and collection, ignoring trashed notes", async () => {
    const counts = await t.asUser(alice, async (tx) => {
      const tags = await tx.query<{ name: string; note_count: number }>(
        "select name, note_count from public.tags_with_counts",
      );
      const collections = await tx.query<{ name: string; note_count: number }>(
        "select name, note_count from public.collections_with_counts",
      );
      return { tags: tags.rows, collections: collections.rows };
    });
    expect(counts).toEqual({
      tags: [{ name: "reading", note_count: 2 }],
      collections: [{ name: "Books", note_count: 2 }],
    });
  });

  it("respect row level security", async () => {
    const seen = await t.asUser(bob, async (tx) => {
      const tags = await tx.query("select * from public.tags_with_counts");
      const collections = await tx.query("select * from public.collections_with_counts");
      return tags.rows.length + collections.rows.length;
    });
    expect(seen).toBe(0);
  });

  it("are closed to signed-out visitors", async () => {
    await expect(
      t.asAnon((tx) => tx.query("select * from public.tags_with_counts")),
    ).rejects.toThrow(/permission denied/);
  });
});
