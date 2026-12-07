import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockSupabase, type QueryResult } from "../../../tests/utils/supabase-mock";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  revalidatePath: vi.fn(),
  supabase: null as unknown,
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("@/features/auth/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => mocks.supabase,
}));

import { startJournalEntryAction } from "./actions";

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "ada@example.com" };
const NOTE_ID = "22222222-2222-4222-8222-222222222222";

function form(date: string) {
  const data = new FormData();
  data.set("date", date);
  return data;
}

function useDb(notes: QueryResult | QueryResult[]) {
  const db = mockSupabase({ notes });
  mocks.supabase = db.client;
  return db;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue(USER);
});

describe("startJournalEntryAction", () => {
  it("refuses signed-out callers", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const db = useDb({ data: null, error: null });
    const result = await startJournalEntryAction(null, form("2026-12-07"));
    expect(result.ok === false && result.error.code).toBe("UNAUTHENTICATED");
    expect(db.calls).toHaveLength(0);
  });

  it("creates the day's page and opens it", async () => {
    const db = useDb({ data: { id: NOTE_ID }, error: null });
    await expect(startJournalEntryAction(null, form("2026-12-07"))).rejects.toThrow(
      "REDIRECT:/journal/2026-12-07",
    );
    expect(db.called("notes", "insert")[0]).toEqual([
      { kind: "journal", journal_date: "2026-12-07", title: "" },
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalled();
  });

  it("opens the existing page when the day already has one", async () => {
    const db = useDb([
      { data: null, error: { code: "23505", message: "duplicate" } },
      { data: { id: NOTE_ID }, error: null },
    ]);
    await expect(startJournalEntryAction(null, form("2026-12-07"))).rejects.toThrow(
      "REDIRECT:/journal/2026-12-07",
    );
    expect(db.called("notes", "eq")).toContainEqual(["journal_date", "2026-12-07"]);
  });

  it.each(["2026-02-30", "07-12-2026", "", "2026-12-07T00:00", "1800-01-01"])(
    "rejects %j",
    async (date) => {
      const db = useDb({ data: null, error: null });
      const result = await startJournalEntryAction(null, form(date));
      expect(result.ok === false && result.error.code).toBe("VALIDATION");
      expect(db.calls).toHaveLength(0);
    },
  );
});
