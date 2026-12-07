import { beforeAll, describe, expect, it } from "vitest";

import { createTestDb, type TestDb } from "./harness";

/**
 * What the knowledge graph relies on: positions are upserted per note, links
 * and positions disappear with their notes, and nobody can touch another
 * user's layout. (Isolation and same-owner links are covered in rls.test.ts.)
 */

let t: TestDb;
let alice: string;
let bob: string;
let aliceNotes: string[];
let bobNote: string;

const UPSERT =
  "insert into public.graph_positions (note_id, x, y) values ($1, $2, $3) " +
  "on conflict (note_id) do update set x = excluded.x, y = excluded.y";

beforeAll(async () => {
  t = await createTestDb();
  alice = await t.createUser("alice-graph@example.com");
  bob = await t.createUser("bob-graph@example.com");

  aliceNotes = await t.asUserCommit(alice, async (tx) => {
    const ids: string[] = [];
    for (const title of ["one", "two", "three"]) {
      const { rows } = await tx.query<{ id: string }>(
        "insert into public.notes (title) values ($1) returning id",
        [title],
      );
      ids.push(rows[0]!.id);
    }
    return ids;
  });
  bobNote = await t.asUserCommit(bob, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      "insert into public.notes (title) values ('bob') returning id",
    );
    await tx.query("insert into public.graph_positions (note_id, x, y) values ($1, 1, 1)", [
      rows[0]!.id,
    ]);
    return rows[0]!.id;
  });
});

describe("graph positions", () => {
  it("are inserted, then updated in place by the same upsert", async () => {
    const rows = await t.asUser(alice, async (tx) => {
      await tx.query(UPSERT, [aliceNotes[0], 10, 20]);
      await tx.query(UPSERT, [aliceNotes[0], 30.5, -40]);
      const result = await tx.query<{ x: number; y: number }>(
        "select x, y from public.graph_positions",
      );
      return result.rows;
    });
    expect(rows).toEqual([{ x: 30.5, y: -40 }]);
  });

  it("cannot overwrite another user's position", async () => {
    await expect(t.asUser(alice, (tx) => tx.query(UPSERT, [bobNote, 99, 99]))).rejects.toThrow();
    const bobs = await t.asUser(bob, async (tx) => {
      const { rows } = await tx.query<{ x: number }>("select x from public.graph_positions");
      return rows;
    });
    expect(bobs).toEqual([{ x: 1 }]);
  });

  it("are all removed by a reset, and only the user's own", async () => {
    const remaining = await t.asUser(alice, async (tx) => {
      await tx.query(UPSERT, [aliceNotes[0], 1, 1]);
      await tx.query(UPSERT, [aliceNotes[1], 2, 2]);
      await tx.query("delete from public.graph_positions where note_id is not null");
      const { rows } = await tx.query("select 1 from public.graph_positions");
      return rows.length;
    });
    expect(remaining).toBe(0);
    const bobs = await t.asUser(bob, (tx) => tx.query("select 1 from public.graph_positions"));
    expect(bobs.rows).toHaveLength(1);
  });
});

describe("links", () => {
  it("may exist in both directions between the same notes", async () => {
    const count = await t.asUser(alice, async (tx) => {
      await tx.query(
        "insert into public.note_links (source_note_id, target_note_id) values ($1, $2), ($2, $1)",
        [aliceNotes[0], aliceNotes[1]],
      );
      const { rows } = await tx.query("select 1 from public.note_links");
      return rows.length;
    });
    expect(count).toBe(2);
  });

  it("and positions disappear when their note is deleted", async () => {
    const left = await t.asUser(alice, async (tx) => {
      await tx.query(
        "insert into public.note_links (source_note_id, target_note_id) values ($1, $2), ($3, $1)",
        [aliceNotes[0], aliceNotes[1], aliceNotes[2]],
      );
      await tx.query(UPSERT, [aliceNotes[0], 5, 5]);
      await tx.query("delete from public.notes where id = $1", [aliceNotes[0]]);
      const links = await tx.query("select 1 from public.note_links");
      const positions = await tx.query("select 1 from public.graph_positions");
      return { links: links.rows.length, positions: positions.rows.length };
    });
    expect(left).toEqual({ links: 0, positions: 0 });
  });
});
