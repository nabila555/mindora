import { beforeAll, describe, expect, it } from "vitest";

import { createTestDb, type TestDb } from "./harness";

let t: TestDb;

beforeAll(async () => {
  t = await createTestDb();
});

describe("migrations", () => {
  it("apply cleanly and enable RLS on every public table", async () => {
    const { rows } = await t.db.query<{ relname: string; relrowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r'
        order by c.relname`,
    );
    expect(rows.map((row) => row.relname)).toEqual([
      "collections",
      "graph_positions",
      "note_links",
      "note_tags",
      "note_views",
      "notes",
      "profiles",
      "tags",
    ]);
    expect(rows.every((row) => row.relrowsecurity)).toBe(true);
  });
});

describe("sign-up trigger", () => {
  it("creates a profile from sign-up metadata", async () => {
    const id = await t.createUser("ada@example.com", {
      display_name: "  Ada Lovelace ",
      timezone: "Europe/London",
    });
    const { rows } = await t.db.query<{ display_name: string; timezone: string }>(
      "select display_name, timezone from public.profiles where id = $1",
      [id],
    );
    expect(rows[0]).toEqual({ display_name: "Ada Lovelace", timezone: "Europe/London" });
  });

  it("falls back to the email name and UTC for missing or invalid metadata", async () => {
    const id = await t.createUser("grace@example.com", { timezone: "Mars/Olympus" });
    const { rows } = await t.db.query<{ display_name: string; timezone: string }>(
      "select display_name, timezone from public.profiles where id = $1",
      [id],
    );
    expect(rows[0]).toEqual({ display_name: "grace", timezone: "UTC" });
  });

  it("removes the profile when the auth user is deleted", async () => {
    const id = await t.createUser("temp@example.com");
    await t.db.query("delete from auth.users where id = $1", [id]);
    const { rows } = await t.db.query("select 1 from public.profiles where id = $1", [id]);
    expect(rows).toHaveLength(0);
  });
});

describe("notes constraints", () => {
  let userId: string;

  beforeAll(async () => {
    userId = await t.createUser("constraints@example.com");
  });

  const insertNote = (values: string, params: unknown[] = []) =>
    t.asUser(userId, (tx) => tx.query(`insert into public.notes ${values} returning id`, params));

  it("requires a URL for bookmarks", async () => {
    await expect(insertNote("(kind) values ('bookmark')")).rejects.toThrow(
      /notes_bookmark_has_url/,
    );
    await expect(
      insertNote("(kind, url) values ('bookmark', 'https://example.com')"),
    ).resolves.toBeDefined();
  });

  it("only accepts http(s) URLs", async () => {
    await expect(
      insertNote("(kind, url) values ('bookmark', 'javascript:alert(1)')"),
    ).rejects.toThrow(/check constraint/);
  });

  it("ties journal_date to journal entries", async () => {
    await expect(insertNote("(kind) values ('journal')")).rejects.toThrow(
      /notes_journal_date_matches_kind/,
    );
    await expect(insertNote("(kind, journal_date) values ('note', '2026-12-07')")).rejects.toThrow(
      /notes_journal_date_matches_kind/,
    );
  });

  it("allows one journal entry per day, ignoring trashed ones", async () => {
    await t.asUserCommit(userId, (tx) =>
      tx.query(
        "insert into public.notes (kind, journal_date, deleted_at) values ('journal', '2026-12-01', now())",
      ),
    );
    await t.asUserCommit(userId, (tx) =>
      tx.query("insert into public.notes (kind, journal_date) values ('journal', '2026-12-01')"),
    );
    await expect(
      insertNote("(kind, journal_date) values ('journal', '2026-12-01')"),
    ).rejects.toThrow(/notes_one_journal_per_day/);
  });

  it("maintains a weighted full-text search vector", async () => {
    const found = await t.asUser(userId, async (tx) => {
      await tx.query(
        "insert into public.notes (title, content_text) values ('Gardening plans', 'Planting tomatoes in spring')",
      );
      const { rows } = await tx.query<{ title: string }>(
        "select title from public.notes where search_vector @@ websearch_to_tsquery('english', 'planted tomato')",
      );
      return rows;
    });
    expect(found).toEqual([{ title: "Gardening plans" }]);
  });

  it("updates updated_at on change", async () => {
    const [before, after] = await t.asUser(userId, async (tx) => {
      const created = await tx.query<{ id: string; updated_at: string }>(
        "insert into public.notes (title, updated_at) values ('Draft', now() - interval '1 day') returning id, updated_at",
      );
      const row = created.rows[0]!;
      const updated = await tx.query<{ updated_at: string }>(
        "update public.notes set title = 'Final' where id = $1 returning updated_at",
        [row.id],
      );
      return [new Date(row.updated_at), new Date(updated.rows[0]!.updated_at)];
    });
    expect(after.getTime()).toBeGreaterThan(before.getTime());
  });
});

describe("tags and collections", () => {
  it("are unique per user regardless of case, but reusable across users", async () => {
    const a = await t.createUser("tags-a@example.com");
    const b = await t.createUser("tags-b@example.com");

    await t.asUserCommit(a, (tx) => tx.query("insert into public.tags (name) values ('Ideas')"));
    await expect(
      t.asUser(a, (tx) => tx.query("insert into public.tags (name) values ('ideas')")),
    ).rejects.toThrow(/tags_user_name_key/);
    await expect(
      t.asUser(b, (tx) => tx.query("insert into public.tags (name) values ('ideas')")),
    ).resolves.toBeDefined();
  });

  it("deleting a collection keeps its notes and clears only the collection", async () => {
    const user = await t.createUser("collections@example.com");
    const remaining = await t.asUser(user, async (tx) => {
      const collection = await tx.query<{ id: string }>(
        "insert into public.collections (name) values ('Reading') returning id",
      );
      const collectionId = collection.rows[0]!.id;
      await tx.query("insert into public.notes (title, collection_id) values ('Book list', $1)", [
        collectionId,
      ]);
      await tx.query("delete from public.collections where id = $1", [collectionId]);
      const { rows } = await tx.query<{ collection_id: string | null; user_id: string }>(
        "select collection_id, user_id from public.notes where title = 'Book list'",
      );
      return rows;
    });
    expect(remaining).toEqual([{ collection_id: null, user_id: user }]);
  });
});
