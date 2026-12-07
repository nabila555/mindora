import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockSupabase, type QueryResult } from "../../../tests/utils/supabase-mock";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  revalidatePath: vi.fn(),
  supabase: null as unknown,
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/features/auth/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => mocks.supabase,
}));

import {
  linkNotesAction,
  resetGraphLayoutAction,
  saveGraphPositionsAction,
  searchLinkTargetsAction,
  unlinkNotesAction,
} from "./actions";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const LINK = "33333333-3333-4333-8333-333333333333";

function useDb(results: Record<string, QueryResult | QueryResult[]> = {}) {
  const db = mockSupabase(results);
  mocks.supabase = db.client;
  return db;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue({ id: A, email: "a@b.co" });
});

describe("signed-out callers", () => {
  it.each([
    ["linkNotesAction", () => linkNotesAction({ sourceId: A, targetId: B })],
    ["unlinkNotesAction", () => unlinkNotesAction({ sourceId: A, targetId: B })],
    ["saveGraphPositionsAction", () => saveGraphPositionsAction([{ noteId: A, x: 0, y: 0 }])],
    ["searchLinkTargetsAction", () => searchLinkTargetsAction({ noteId: A, query: "" })],
    ["resetGraphLayoutAction", () => resetGraphLayoutAction()],
  ])("%s is refused without touching the database", async (_name, call) => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const db = useDb();
    const result = await call();
    expect(result.ok === false && result.error.code).toBe("UNAUTHENTICATED");
    expect(db.calls).toHaveLength(0);
  });
});

describe("linkNotesAction", () => {
  it("creates a link and refreshes the app", async () => {
    const db = useDb({
      note_links: [
        { data: null, error: null },
        { data: { id: LINK }, error: null },
      ],
    });
    const result = await linkNotesAction({ sourceId: A, targetId: B });

    expect(result).toEqual({ ok: true, data: { id: LINK } });
    expect(db.called("note_links", "insert")[0]).toEqual([
      { source_note_id: A, target_note_id: B },
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("returns the existing link when the notes are already connected either way", async () => {
    const db = useDb({ note_links: { data: { id: LINK }, error: null } });
    const result = await linkNotesAction({ sourceId: B, targetId: A });

    expect(result).toEqual({ ok: true, data: { id: LINK } });
    expect(db.called("note_links", "insert")).toHaveLength(0);
    const [filter] = db.called("note_links", "or")[0] as [string];
    expect(filter).toContain(`and(source_note_id.eq.${B},target_note_id.eq.${A})`);
    expect(filter).toContain(`and(source_note_id.eq.${A},target_note_id.eq.${B})`);
  });

  it("refuses to link a note to itself", async () => {
    const db = useDb();
    const result = await linkNotesAction({ sourceId: A, targetId: A });
    expect(result.ok === false && result.error.code).toBe("VALIDATION");
    expect(db.calls).toHaveLength(0);
  });

  it("rejects ids that aren't UUIDs, so they can't reach the filter", async () => {
    const db = useDb();
    const result = await linkNotesAction({ sourceId: A, targetId: "x),id.neq.(" });
    expect(result.ok).toBe(false);
    expect(db.calls).toHaveLength(0);
  });

  it("explains a note that no longer exists", async () => {
    useDb({
      note_links: [
        { data: null, error: null },
        { data: null, error: { code: "23503", message: "fk" } },
      ],
    });
    const result = await linkNotesAction({ sourceId: A, targetId: B });
    expect(result.ok === false && result.error).toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("unlinkNotesAction", () => {
  it("removes the link in both directions", async () => {
    const db = useDb({ note_links: { data: null, error: null } });
    expect((await unlinkNotesAction({ sourceId: A, targetId: B })).ok).toBe(true);
    expect(db.called("note_links", "delete")).toHaveLength(1);
    expect(db.called("note_links", "or")[0]![0]).toContain(
      `and(source_note_id.eq.${B},target_note_id.eq.${A})`,
    );
  });
});

describe("saveGraphPositionsAction", () => {
  it("upserts one row per note, keeping the last position", async () => {
    const db = useDb({ graph_positions: { data: null, error: null } });
    const result = await saveGraphPositionsAction([
      { noteId: A, x: 1, y: 2 },
      { noteId: B, x: 3, y: 4 },
      { noteId: A, x: 5, y: 6 },
    ]);
    expect(result.ok).toBe(true);
    expect(db.called("graph_positions", "upsert")[0]).toEqual([
      [
        { note_id: A, x: 5, y: 6 },
        { note_id: B, x: 3, y: 4 },
      ],
      { onConflict: "note_id" },
    ]);
    // Only the graph shows positions, and it already has them.
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["no positions", []],
    ["a coordinate out of range", [{ noteId: A, x: 2_000_000, y: 0 }]],
    ["a non-finite coordinate", [{ noteId: A, x: Number.NaN, y: 0 }]],
    ["too many positions", Array.from({ length: 501 }, () => ({ noteId: A, x: 0, y: 0 }))],
  ])("rejects %s", async (_label, input) => {
    const db = useDb();
    const result = await saveGraphPositionsAction(input);
    expect(result.ok === false && result.error.code).toBe("VALIDATION");
    expect(db.calls).toHaveLength(0);
  });
});

describe("searchLinkTargetsAction", () => {
  it("matches titles literally and never offers the note itself", async () => {
    const db = useDb({
      notes: {
        data: [{ id: B, kind: "bookmark", title: "", url: "https://example.com", url_meta: null }],
        error: null,
      },
    });
    const result = await searchLinkTargetsAction({ noteId: A, query: " 100%_done " });

    expect(result).toEqual({
      ok: true,
      data: [{ id: B, kind: "bookmark", title: "https://example.com" }],
    });
    expect(db.called("notes", "neq")[0]).toEqual(["id", A]);
    expect(db.called("notes", "ilike")[0]).toEqual(["title", "%100\\%\\_done%"]);
  });

  it("lists recent notes when there is no query", async () => {
    const db = useDb({ notes: { data: [], error: null } });
    await searchLinkTargetsAction({ noteId: A, query: "" });
    expect(db.called("notes", "ilike")).toHaveLength(0);
  });
});

describe("resetGraphLayoutAction", () => {
  it("deletes the user's saved positions", async () => {
    const db = useDb({ graph_positions: { data: null, error: null } });
    expect((await resetGraphLayoutAction()).ok).toBe(true);
    expect(db.called("graph_positions", "delete")).toHaveLength(1);
  });
});
