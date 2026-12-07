import { beforeAll, describe, expect, it } from "vitest";

import { createTestDb, type TestDb } from "./harness";

/**
 * Phase 5: the trash, the one-page-per-day journal rule, and recently viewed
 * notes, exercised with the same statements the app sends.
 */

let t: TestDb;
let alice: string;
let bob: string;

beforeAll(async () => {
  t = await createTestDb();
  alice = await t.createUser("alice-life@example.com");
  bob = await t.createUser("bob-life@example.com");
});

const journal = (date: string) =>
  `insert into public.notes (kind, journal_date) values ('journal', '${date}') returning id`;

describe("journal pages", () => {
  it("allow one page per day", async () => {
    await expect(
      t.asUser(alice, async (tx) => {
        await tx.query(journal("2026-12-07"));
        await tx.query(journal("2026-12-07"));
      }),
    ).rejects.toMatchObject({ code: "23505" });
  });

  it("let another user write about the same day", async () => {
    await t.asUserCommit(alice, (tx) => tx.query(journal("2026-12-01")));
    await expect(t.asUser(bob, (tx) => tx.query(journal("2026-12-01")))).resolves.toBeDefined();
  });

  it("free the day once the page is in the trash, and refuse to restore over a new one", async () => {
    await expect(
      t.asUser(alice, async (tx) => {
        const first = await tx.query<{ id: string }>(journal("2026-12-02"));
        const id = first.rows[0]!.id;
        await tx.query("update public.notes set deleted_at = now() where id = $1", [id]);
        await tx.query(journal("2026-12-02"));
        await tx.query("update public.notes set deleted_at = null where id = $1", [id]);
      }),
    ).rejects.toMatchObject({ code: "23505" });
  });
});

describe("the trash", () => {
  it("keeps tags and links on a trashed note until it is deleted for good", async () => {
    const counts = await t.asUser(alice, async (tx) => {
      const [a, b] = await Promise.all(
        ["A", "B"].map(async (title) => {
          const { rows } = await tx.query<{ id: string }>(
            "insert into public.notes (title) values ($1) returning id",
            [title],
          );
          return rows[0]!.id;
        }),
      );
      const tag = await tx.query<{ id: string }>(
        "insert into public.tags (name) values ('kept') returning id",
      );
      await tx.query("insert into public.note_tags (note_id, tag_id) values ($1, $2)", [
        a,
        tag.rows[0]!.id,
      ]);
      await tx.query(
        "insert into public.note_links (source_note_id, target_note_id) values ($1, $2)",
        [a, b],
      );

      const count = async () => {
        const { rows } = await tx.query<{ tags: number; links: number }>(
          `select (select count(*)::int from public.note_tags where note_id = $1) as tags,
                  (select count(*)::int from public.note_links where source_note_id = $1) as links`,
          [a],
        );
        return rows[0]!;
      };

      await tx.query("update public.notes set deleted_at = now() where id = $1", [a]);
      const trashed = await count();
      await tx.query("delete from public.notes where id = $1 and deleted_at is not null", [a]);
      return { trashed, deleted: await count() };
    });

    expect(counts).toEqual({ trashed: { tags: 1, links: 1 }, deleted: { tags: 0, links: 0 } });
  });

  it("can only be emptied of the user's own notes", async () => {
    await t.asUserCommit(bob, (tx) =>
      tx.query("insert into public.notes (title, deleted_at) values ('Bob kept', now())"),
    );
    await t.asUserCommit(alice, (tx) =>
      tx.query("delete from public.notes where deleted_at is not null"),
    );
    const bobs = await t.asUser(bob, async (tx) => {
      const { rows } = await tx.query<{ title: string }>(
        "select title from public.notes where deleted_at is not null",
      );
      return rows.map((row) => row.title);
    });
    expect(bobs).toContain("Bob kept");
  });
});

describe("note_views", () => {
  it("keeps one row per note, updated on each view", async () => {
    const rows = await t.asUser(alice, async (tx) => {
      const note = await tx.query<{ id: string }>(
        "insert into public.notes (title) values ('Viewed') returning id",
      );
      const id = note.rows[0]!.id;
      const upsert = `insert into public.note_views (note_id, viewed_at) values ($1, $2)
                      on conflict (user_id, note_id) do update set viewed_at = excluded.viewed_at`;
      await tx.query(upsert, [id, "2026-12-01T00:00:00Z"]);
      await tx.query(upsert, [id, "2026-12-07T00:00:00Z"]);
      const { rows } = await tx.query<{ viewed_at: Date }>(
        "select viewed_at from public.note_views where note_id = $1",
        [id],
      );
      return rows;
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.viewed_at.toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });

  it("can't record a view of someone else's note", async () => {
    const bobNote = await t.asUserCommit(bob, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "insert into public.notes (title) values ('Private') returning id",
      );
      return rows[0]!.id;
    });
    await expect(
      t.asUser(alice, (tx) =>
        tx.query("insert into public.note_views (note_id) values ($1)", [bobNote]),
      ),
    ).rejects.toThrow();
  });
});
