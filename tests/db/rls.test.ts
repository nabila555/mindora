import { beforeAll, describe, expect, it } from "vitest";

import { createTestDb, type TestDb } from "./harness";

/**
 * Proves the security boundary: a signed-in user can only reach their own rows,
 * and signed-out visitors can reach nothing.
 */

let t: TestDb;
let alice: string;
let bob: string;
let aliceNote: string;
let aliceTag: string;
let aliceCollection: string;

beforeAll(async () => {
  t = await createTestDb();
  alice = await t.createUser("alice@example.com", { display_name: "Alice" });
  bob = await t.createUser("bob@example.com", { display_name: "Bob" });

  await t.asUserCommit(alice, async (tx) => {
    const note = await tx.query<{ id: string }>(
      "insert into public.notes (title, content_text) values ('Alice private', 'secret plans') returning id",
    );
    aliceNote = note.rows[0]!.id;
    const tag = await tx.query<{ id: string }>(
      "insert into public.tags (name) values ('private') returning id",
    );
    aliceTag = tag.rows[0]!.id;
    const collection = await tx.query<{ id: string }>(
      "insert into public.collections (name) values ('Secrets') returning id",
    );
    aliceCollection = collection.rows[0]!.id;
    await tx.query("insert into public.note_tags (note_id, tag_id) values ($1, $2)", [
      aliceNote,
      aliceTag,
    ]);
  });
});

describe("harness sanity", () => {
  it("really switches role and identity", async () => {
    const who = await t.asUser(alice, async (tx) => {
      const { rows } = await tx.query<{ role: string; uid: string }>(
        "select current_user as role, auth.uid() as uid",
      );
      return rows[0];
    });
    expect(who).toEqual({ role: "authenticated", uid: alice });
  });
});

describe("signed-out visitors", () => {
  it.each([
    "profiles",
    "notes",
    "tags",
    "collections",
    "note_tags",
    "note_links",
    "note_views",
    "graph_positions",
  ])("cannot read %s", async (table) => {
    await expect(t.asAnon((tx) => tx.query(`select * from public.${table}`))).rejects.toThrow(
      /permission denied/,
    );
  });

  it("cannot write notes", async () => {
    await expect(
      t.asAnon((tx) => tx.query("insert into public.notes (title) values ('spam')")),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("profiles", () => {
  it("each user sees only their own profile", async () => {
    const names = await t.asUser(bob, async (tx) => {
      const { rows } = await tx.query<{ display_name: string }>(
        "select display_name from public.profiles",
      );
      return rows.map((row) => row.display_name);
    });
    expect(names).toEqual(["Bob"]);
  });

  it("a user can update their own profile but not someone else's", async () => {
    const [own, other] = await t.asUser(bob, async (tx) => {
      const ownUpdate = await tx.query(
        "update public.profiles set display_name = 'Robert' where id = $1",
        [bob],
      );
      const otherUpdate = await tx.query(
        "update public.profiles set display_name = 'Hacked' where id = $1",
        [alice],
      );
      return [ownUpdate.affectedRows, otherUpdate.affectedRows];
    });
    expect(own).toBe(1);
    expect(other).toBe(0);
  });

  it("clients cannot create or delete profiles directly", async () => {
    await expect(
      t.asUser(bob, (tx) =>
        tx.query("insert into public.profiles (id, display_name) values ($1, 'x')", [bob]),
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      t.asUser(bob, (tx) => tx.query("delete from public.profiles where id = $1", [bob])),
    ).rejects.toThrow(/permission denied/);
  });

  it("rejects an invalid timezone", async () => {
    await expect(
      t.asUser(bob, (tx) =>
        tx.query("update public.profiles set timezone = 'Not/AZone' where id = $1", [bob]),
      ),
    ).rejects.toThrow(/check constraint/);
  });
});

describe("notes", () => {
  it("are invisible to other users, including through search", async () => {
    const seen = await t.asUser(bob, async (tx) => {
      const all = await tx.query("select id from public.notes");
      const byId = await tx.query("select id from public.notes where id = $1", [aliceNote]);
      const search = await tx.query(
        "select id from public.notes where search_vector @@ websearch_to_tsquery('english', 'secret')",
      );
      return all.rows.length + byId.rows.length + search.rows.length;
    });
    expect(seen).toBe(0);
  });

  it("cannot be updated or deleted by other users", async () => {
    const affected = await t.asUser(bob, async (tx) => {
      const update = await tx.query("update public.notes set title = 'pwned' where id = $1", [
        aliceNote,
      ]);
      const remove = await tx.query("delete from public.notes where id = $1", [aliceNote]);
      return update.affectedRows! + remove.affectedRows!;
    });
    expect(affected).toBe(0);

    const title = await t.asUser(alice, async (tx) => {
      const { rows } = await tx.query<{ title: string }>(
        "select title from public.notes where id = $1",
        [aliceNote],
      );
      return rows[0]?.title;
    });
    expect(title).toBe("Alice private");
  });

  it("cannot be created on behalf of another user", async () => {
    await expect(
      t.asUser(bob, (tx) =>
        tx.query("insert into public.notes (user_id, title) values ($1, 'forged')", [alice]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("cannot be handed over to another user", async () => {
    await expect(
      t.asUser(alice, (tx) =>
        tx.query("update public.notes set user_id = $1 where id = $2", [bob, aliceNote]),
      ),
    ).rejects.toThrow(/row-level security|foreign key/);
  });

  it("default user_id to the signed-in user", async () => {
    const owner = await t.asUser(bob, async (tx) => {
      const { rows } = await tx.query<{ user_id: string }>(
        "insert into public.notes (title) values ('mine') returning user_id",
      );
      return rows[0]?.user_id;
    });
    expect(owner).toBe(bob);
  });
});

describe("relationships cannot cross users", () => {
  it("cannot tag another user's note", async () => {
    await expect(
      t.asUser(bob, async (tx) => {
        const tag = await tx.query<{ id: string }>(
          "insert into public.tags (name) values ('mine') returning id",
        );
        await tx.query("insert into public.note_tags (note_id, tag_id) values ($1, $2)", [
          aliceNote,
          tag.rows[0]!.id,
        ]);
      }),
    ).rejects.toThrow(/foreign key/);
  });

  it("cannot use another user's tag", async () => {
    await expect(
      t.asUser(bob, async (tx) => {
        const note = await tx.query<{ id: string }>(
          "insert into public.notes (title) values ('b') returning id",
        );
        await tx.query("insert into public.note_tags (note_id, tag_id) values ($1, $2)", [
          note.rows[0]!.id,
          aliceTag,
        ]);
      }),
    ).rejects.toThrow(/foreign key/);
  });

  it("cannot link to another user's note", async () => {
    await expect(
      t.asUser(bob, async (tx) => {
        const note = await tx.query<{ id: string }>(
          "insert into public.notes (title) values ('b') returning id",
        );
        await tx.query(
          "insert into public.note_links (source_note_id, target_note_id) values ($1, $2)",
          [note.rows[0]!.id, aliceNote],
        );
      }),
    ).rejects.toThrow(/foreign key/);
  });

  it("cannot file a note in another user's collection", async () => {
    await expect(
      t.asUser(bob, (tx) =>
        tx.query("insert into public.notes (title, collection_id) values ('b', $1)", [
          aliceCollection,
        ]),
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it("cannot record views or graph positions for another user's note", async () => {
    await expect(
      t.asUser(bob, (tx) =>
        tx.query("insert into public.note_views (note_id) values ($1)", [aliceNote]),
      ),
    ).rejects.toThrow(/foreign key/);
    await expect(
      t.asUser(bob, (tx) =>
        tx.query("insert into public.graph_positions (note_id, x, y) values ($1, 0, 0)", [
          aliceNote,
        ]),
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it("other users' join rows are invisible", async () => {
    const count = await t.asUser(bob, async (tx) => {
      const { rows } = await tx.query("select * from public.note_tags");
      return rows.length;
    });
    expect(count).toBe(0);
  });

  it("a note cannot link to itself", async () => {
    await expect(
      t.asUser(alice, (tx) =>
        tx.query("insert into public.note_links (source_note_id, target_note_id) values ($1, $1)", [
          aliceNote,
        ]),
      ),
    ).rejects.toThrow(/note_links_not_self/);
  });
});
