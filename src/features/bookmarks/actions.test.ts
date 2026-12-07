import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockSupabase, type QueryResult } from "../../../tests/utils/supabase-mock";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  fetchUrlMetadata: vi.fn(),
  supabase: null as unknown,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/auth/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => mocks.supabase,
}));
vi.mock("./metadata", () => ({ fetchUrlMetadata: mocks.fetchUrlMetadata }));

import { createBookmarkAction, refreshBookmarkAction } from "./actions";

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "ada@example.com" };
const ID = "22222222-2222-4222-8222-222222222222";

function useDb(results: Record<string, QueryResult | QueryResult[]> = {}) {
  const db = mockSupabase(results);
  mocks.supabase = db.client;
  return db;
}

function form(url: string) {
  const data = new FormData();
  data.set("url", url);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue(USER);
});

describe("createBookmarkAction", () => {
  it("normalises the address and stores the page details", async () => {
    const meta = { title: "An article", siteName: "Example" };
    mocks.fetchUrlMetadata.mockResolvedValue(meta);
    const db = useDb({ notes: { data: { id: ID }, error: null } });

    const result = await createBookmarkAction(null, form("example.com/article"));

    expect(result).toEqual({ ok: true, data: { id: ID, detailsFound: true } });
    expect(mocks.fetchUrlMetadata).toHaveBeenCalledWith("https://example.com/article");
    expect(db.called("notes", "insert")[0]).toEqual([
      expect.objectContaining({
        kind: "bookmark",
        title: "An article",
        url: "https://example.com/article",
        url_meta: meta,
      }),
    ]);
  });

  it("still saves the link when the page can't be read", async () => {
    mocks.fetchUrlMetadata.mockResolvedValue(null);
    const db = useDb({ notes: { data: { id: ID }, error: null } });
    const result = await createBookmarkAction(null, form("https://example.com"));
    expect(result).toEqual({ ok: true, data: { id: ID, detailsFound: false } });
    expect(db.called("notes", "insert")[0]).toEqual([
      expect.objectContaining({ title: "", url_meta: null }),
    ]);
  });

  it.each(["javascript:alert(1)", "not a url", ""])(
    "rejects %j without fetching anything",
    async (url) => {
      const db = useDb();
      const result = await createBookmarkAction(null, form(url));
      expect(result.ok === false && result.error.fieldErrors?.url).toBeTruthy();
      expect(mocks.fetchUrlMetadata).not.toHaveBeenCalled();
      expect(db.calls).toHaveLength(0);
    },
  );

  it("refuses signed-out callers before fetching anything", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const result = await createBookmarkAction(null, form("https://example.com"));
    expect(result.ok === false && result.error.code).toBe("UNAUTHENTICATED");
    expect(mocks.fetchUrlMetadata).not.toHaveBeenCalled();
  });
});

describe("refreshBookmarkAction", () => {
  it("re-fetches details for the saved address", async () => {
    mocks.fetchUrlMetadata.mockResolvedValue({ title: "New title" });
    const db = useDb({
      notes: [
        { data: { url: "https://example.com/" }, error: null },
        { data: [{ id: ID }], error: null },
      ],
    });
    const result = await refreshBookmarkAction({ id: ID });
    expect(result).toEqual({ ok: true, data: { detailsFound: true } });
    expect(db.called("notes", "update")[0]).toEqual([
      { url: "https://example.com/", url_meta: { title: "New title" } },
    ]);
  });

  it("changes the address when a new one is given", async () => {
    mocks.fetchUrlMetadata.mockResolvedValue(null);
    const db = useDb({ notes: { data: [{ id: ID }], error: null } });
    await refreshBookmarkAction({ id: ID, url: "example.org" });
    expect(db.called("notes", "update")[0]).toEqual([
      { url: "https://example.org/", url_meta: null },
    ]);
  });
});
