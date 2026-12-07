import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockSupabase, type QueryResult } from "../../../tests/utils/supabase-mock";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  supabase: null as unknown,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/auth/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => mocks.supabase,
}));

import {
  createCollectionAction,
  deleteCollectionAction,
  updateCollectionAction,
} from "@/features/collections/actions";

import { createTagAction, deleteTagAction, renameTagAction } from "./actions";

const ID = "22222222-2222-4222-8222-222222222222";

function useDb(results: Record<string, QueryResult | QueryResult[]> = {}) {
  const db = mockSupabase(results);
  mocks.supabase = db.client;
  return db;
}

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue({ id: ID, email: "a@b.co" });
});

describe("tag actions", () => {
  it("cleans up names: no leading #, single spaces", async () => {
    const db = useDb({ tags: { data: { id: ID, name: "deep work" }, error: null } });
    const result = await createTagAction(null, form({ name: "  ##deep    work " }));
    expect(result.ok).toBe(true);
    expect(db.called("tags", "insert")[0]).toEqual([{ name: "deep work" }]);
  });

  it("reports duplicates on the name field", async () => {
    useDb({ tags: { data: null, error: { code: "23505", message: "dup" } } });
    const result = await createTagAction(null, form({ name: "reading" }));
    expect(result.ok === false && result.error).toMatchObject({
      code: "CONFLICT",
      fieldErrors: { name: ["You already have a tag with that name."] },
    });
  });

  it("rejects empty and overlong names", async () => {
    useDb();
    for (const name of ["#", "x".repeat(51)]) {
      const result = await createTagAction(null, form({ name }));
      expect(result.ok === false && result.error.code).toBe("VALIDATION");
    }
  });

  it("renames and deletes by id", async () => {
    const db = useDb({ tags: { data: [{ id: ID }], error: null } });
    expect((await renameTagAction({ id: ID, name: "Later" })).ok).toBe(true);
    expect(db.called("tags", "update")[0]).toEqual([{ name: "Later" }]);
    expect((await deleteTagAction({ id: ID })).ok).toBe(true);
    expect(db.called("tags", "delete")).toHaveLength(1);
  });

  it("refuses signed-out callers", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const db = useDb();
    const result = await deleteTagAction({ id: ID });
    expect(result.ok === false && result.error.code).toBe("UNAUTHENTICATED");
    expect(db.calls).toHaveLength(0);
  });
});

describe("collection actions", () => {
  it("creates with an optional description", async () => {
    const db = useDb({ collections: { data: { id: ID }, error: null } });
    const result = await createCollectionAction(null, form({ name: " Books ", description: "" }));
    expect(result).toEqual({ ok: true, data: { id: ID } });
    expect(db.called("collections", "insert")[0]).toEqual([{ name: "Books", description: null }]);
  });

  it("updates the given collection", async () => {
    const db = useDb({ collections: { data: [{ id: ID }], error: null } });
    const result = await updateCollectionAction(
      null,
      form({ id: ID, name: "Reading", description: "To read" }),
    );
    expect(result.ok).toBe(true);
    expect(db.called("collections", "update")[0]).toEqual([
      { name: "Reading", description: "To read" },
    ]);
    expect(db.called("collections", "eq")[0]).toEqual(["id", ID]);
  });

  it("reports a collection that no longer exists", async () => {
    useDb({ collections: { data: [], error: null } });
    const result = await deleteCollectionAction({ id: ID });
    expect(result.ok === false && result.error.code).toBe("NOT_FOUND");
  });
});
