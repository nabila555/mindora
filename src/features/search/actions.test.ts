import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockSupabase, type QueryResult } from "../../../tests/utils/supabase-mock";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  supabase: null as unknown,
}));

vi.mock("@/features/auth/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => mocks.supabase,
}));

import { searchNotesAction } from "./actions";

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "ada@example.com" };
const NOTE_ID = "22222222-2222-4222-8222-222222222222";

function useDb(result?: QueryResult) {
  const db = mockSupabase(result ? { "rpc:search_notes": result } : {});
  mocks.supabase = db.client;
  return db;
}

const row = {
  id: NOTE_ID,
  kind: "note",
  title: "Garden plan",
  url: null,
  url_meta: null,
  journal_date: null,
  is_archived: false,
  updated_at: "2026-12-07T10:00:00Z",
  snippet: "Plant \u0001tomatoes\u0002",
  rank: 0.5,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue(USER);
});

describe("searchNotesAction", () => {
  it("refuses signed-out callers without querying", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const db = useDb();
    const result = await searchNotesAction({ query: "garden" });
    expect(result.ok === false && result.error.code).toBe("UNAUTHENTICATED");
    expect(db.calls).toHaveLength(0);
  });

  it("calls search_notes with the trimmed query and maps the rows", async () => {
    const db = useDb({ data: [row], error: null });
    const result = await searchNotesAction({ query: "  tomatoes  " });

    expect(db.called("rpc:search_notes", "rpc")[0]).toEqual([
      { query: "tomatoes", result_limit: 8 },
    ]);
    expect(result).toEqual({
      ok: true,
      data: [
        {
          id: NOTE_ID,
          kind: "note",
          title: "Garden plan",
          url: null,
          urlMeta: null,
          journalDate: null,
          isArchived: false,
          updatedAt: "2026-12-07T10:00:00Z",
          snippet: "Plant \u0001tomatoes\u0002",
        },
      ],
    });
  });

  it("does not query for an empty search", async () => {
    const db = useDb();
    expect(await searchNotesAction({ query: "   " })).toEqual({ ok: true, data: [] });
    expect(db.calls).toHaveLength(0);
  });

  it("caps very long queries and rejects out-of-range limits", async () => {
    const db = useDb({ data: [], error: null });
    await searchNotesAction({ query: "a".repeat(1000) });
    const [args] = db.called("rpc:search_notes", "rpc")[0] as [{ query: string }];
    expect(args.query).toHaveLength(200);

    const result = await searchNotesAction({ query: "x", limit: 500 });
    expect(result.ok === false && result.error.code).toBe("VALIDATION");
  });

  it("reports a database failure without throwing", async () => {
    useDb({ data: null, error: { message: "boom" } });
    const result = await searchNotesAction({ query: "garden" });
    expect(result.ok === false && result.error.code).toBe("INTERNAL");
  });
});
