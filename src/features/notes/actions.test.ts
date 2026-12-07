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

import {
  addTagByNameAction,
  createNoteAction,
  deleteNoteAction,
  quickCaptureAction,
  saveNoteAction,
  updateNoteAction,
} from "./actions";

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "ada@example.com" };
const NOTE_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_USER = "33333333-3333-4333-8333-333333333333";

const doc = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Hello world" }] }],
};

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function useDb(results: Record<string, QueryResult | QueryResult[]> = {}) {
  const db = mockSupabase(results);
  mocks.supabase = db.client;
  return db;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue(USER);
});

describe("signed-out callers", () => {
  it.each([
    ["saveNoteAction", () => saveNoteAction({ id: NOTE_ID, title: "", content: doc })],
    ["updateNoteAction", () => updateNoteAction({ id: NOTE_ID, isPinned: true })],
    ["deleteNoteAction", () => deleteNoteAction(NOTE_ID)],
    ["createNoteAction", () => createNoteAction(null, form({}))],
    ["quickCaptureAction", () => quickCaptureAction(null, form({ text: "hi" }))],
  ])("%s refuses without touching the database", async (_name, call) => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const db = useDb();
    const result = await call();
    expect(result.ok === false && result.error.code).toBe("UNAUTHENTICATED");
    expect(db.calls).toHaveLength(0);
  });
});

describe("createNoteAction", () => {
  it("creates an empty note and opens it", async () => {
    const db = useDb({ notes: { data: { id: NOTE_ID }, error: null } });
    await expect(
      createNoteAction(null, form({ kind: "idea", user_id: OTHER_USER })),
    ).rejects.toThrow(`REDIRECT:/notes/${NOTE_ID}`);
    const [inserted] = db.called("notes", "insert")[0] as [Record<string, unknown>];
    expect(inserted).toMatchObject({ kind: "idea", title: "", collection_id: null });
    expect(inserted).not.toHaveProperty("user_id");
  });

  it("only allows notes and ideas", async () => {
    const db = useDb();
    const result = await createNoteAction(null, form({ kind: "journal" }));
    expect(result.ok).toBe(false);
    expect(db.calls).toHaveLength(0);
  });
});

describe("saveNoteAction", () => {
  it("stores the title, the document and its plain text", async () => {
    const db = useDb({ notes: { data: [{ updated_at: "2026-12-07T10:00:00Z" }], error: null } });
    const result = await saveNoteAction({ id: NOTE_ID, title: "  Greeting ", content: doc });

    expect(result).toEqual({ ok: true, data: { updatedAt: "2026-12-07T10:00:00Z" } });
    expect(db.called("notes", "update")[0]).toEqual([
      { title: "Greeting", content: doc, content_text: "Hello world" },
    ]);
    expect(db.called("notes", "eq")[0]).toEqual(["id", NOTE_ID]);
    // Autosave must not refresh other pages on every keystroke.
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("rejects documents the editor can't render", async () => {
    const db = useDb();
    const result = await saveNoteAction({
      id: NOTE_ID,
      title: "x",
      content: { type: "doc", content: [{ type: "iframe" }] },
    });
    expect(result.ok === false && result.error.code).toBe("VALIDATION");
    expect(db.calls).toHaveLength(0);
  });

  it("reports a note that no longer exists", async () => {
    useDb({ notes: { data: [], error: null } });
    const result = await saveNoteAction({ id: NOTE_ID, title: "x", content: doc });
    expect(result.ok === false && result.error.code).toBe("NOT_FOUND");
  });

  it("rejects an invalid id", async () => {
    useDb();
    const result = await saveNoteAction({ id: "../etc", title: "x", content: doc });
    expect(result.ok === false && result.error.code).toBe("VALIDATION");
  });
});

describe("updateNoteAction", () => {
  it("maps changes to columns and refreshes the app", async () => {
    const db = useDb({ notes: { data: [{ id: NOTE_ID }], error: null } });
    const result = await updateNoteAction({ id: NOTE_ID, isPinned: true, collectionId: null });
    expect(result.ok).toBe(true);
    expect(db.called("notes", "update")[0]).toEqual([{ is_pinned: true, collection_id: null }]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("only changes the kind of notes and ideas", async () => {
    const db = useDb({ notes: { data: [{ id: NOTE_ID }], error: null } });
    await updateNoteAction({ id: NOTE_ID, kind: "idea" });
    expect(db.called("notes", "in")).toContainEqual(["kind", ["note", "idea"]]);
  });

  it("explains a collection that was deleted meanwhile", async () => {
    useDb({ notes: { data: null, error: { code: "23503", message: "fk" } } });
    const result = await updateNoteAction({ id: NOTE_ID, collectionId: NOTE_ID });
    expect(result.ok === false && result.error).toMatchObject({
      code: "NOT_FOUND",
      message: "That collection no longer exists.",
    });
  });
});

describe("deleteNoteAction", () => {
  it("deletes by id", async () => {
    const db = useDb({ notes: { data: [{ id: NOTE_ID }], error: null } });
    expect((await deleteNoteAction(NOTE_ID)).ok).toBe(true);
    expect(db.called("notes", "delete")).toHaveLength(1);
    expect(db.called("notes", "eq")[0]).toEqual(["id", NOTE_ID]);
  });
});

describe("addTagByNameAction", () => {
  it("reuses an existing tag with the same name", async () => {
    const db = useDb({
      tags: [
        { data: null, error: { code: "23505", message: "duplicate" } },
        { data: { id: OTHER_USER, name: "Reading" }, error: null },
      ],
      note_tags: { data: null, error: null },
    });
    const result = await addTagByNameAction({ noteId: NOTE_ID, name: "#reading" });

    expect(result).toEqual({ ok: true, data: { id: OTHER_USER, name: "Reading" } });
    expect(db.called("tags", "insert")[0]).toEqual([{ name: "reading" }]);
    expect(db.called("note_tags", "insert")[0]).toEqual([{ note_id: NOTE_ID, tag_id: OTHER_USER }]);
  });
});

describe("quickCaptureAction", () => {
  it("saves an idea titled by its first line", async () => {
    const db = useDb({ notes: { data: { id: NOTE_ID }, error: null } });
    const result = await quickCaptureAction(
      null,
      form({ text: "Call the bakery\nAsk about rye bread" }),
    );

    expect(result).toEqual({ ok: true, data: { id: NOTE_ID } });
    const [inserted] = db.called("notes", "insert")[0] as [Record<string, unknown>];
    expect(inserted).toMatchObject({
      kind: "idea",
      title: "Call the bakery",
      content_text: "Call the bakery\nAsk about rye bread",
    });
  });

  it("requires some text", async () => {
    useDb();
    const result = await quickCaptureAction(null, form({ text: "   " }));
    expect(result.ok === false && result.error.fieldErrors?.text).toEqual([
      "Write something to capture.",
    ]);
  });
});
