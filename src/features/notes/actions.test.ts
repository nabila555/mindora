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
  deleteNoteForeverAction,
  emptyTrashAction,
  listRecentNotesAction,
  recordViewAction,
  quickCaptureAction,
  restoreNoteAction,
  saveNoteAction,
  setArchivedAction,
  trashNoteAction,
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
    ["trashNoteAction", () => trashNoteAction(NOTE_ID)],
    ["restoreNoteAction", () => restoreNoteAction(NOTE_ID)],
    ["deleteNoteForeverAction", () => deleteNoteForeverAction(NOTE_ID)],
    ["emptyTrashAction", () => emptyTrashAction()],
    ["setArchivedAction", () => setArchivedAction({ id: NOTE_ID, archived: true })],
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

describe("trash and archive", () => {
  it("moves a note to the trash instead of deleting it", async () => {
    const db = useDb({ notes: { data: [{ id: NOTE_ID }], error: null } });
    expect((await trashNoteAction(NOTE_ID)).ok).toBe(true);
    expect(db.called("notes", "delete")).toHaveLength(0);
    const [changes] = db.called("notes", "update")[0] as [Record<string, unknown>];
    expect(changes).toMatchObject({ is_pinned: false });
    expect(typeof changes.deleted_at).toBe("string");
    expect(db.called("notes", "is")).toContainEqual(["deleted_at", null]);
    expect(mocks.revalidatePath).toHaveBeenCalled();
  });

  it("restores a trashed note", async () => {
    const db = useDb({ notes: { data: [{ id: NOTE_ID }], error: null } });
    expect((await restoreNoteAction(NOTE_ID)).ok).toBe(true);
    expect(db.called("notes", "update")[0]).toEqual([{ deleted_at: null }]);
    expect(db.called("notes", "not")).toContainEqual(["deleted_at", "is", null]);
  });

  it("explains a journal day that is already taken when restoring", async () => {
    useDb({ notes: { data: null, error: { code: "23505", message: "duplicate" } } });
    const result = await restoreNoteAction(NOTE_ID);
    expect(result.ok === false && result.error.code).toBe("CONFLICT");
  });

  it("only deletes notes for good once they are in the trash", async () => {
    const db = useDb({ notes: { data: [{ id: NOTE_ID }], error: null } });
    expect((await deleteNoteForeverAction(NOTE_ID)).ok).toBe(true);
    expect(db.called("notes", "delete")).toHaveLength(1);
    expect(db.called("notes", "eq")[0]).toEqual(["id", NOTE_ID]);
    expect(db.called("notes", "not")).toContainEqual(["deleted_at", "is", null]);
  });

  it("empties the trash and reports how many notes went", async () => {
    const db = useDb({ notes: { data: [{ id: NOTE_ID }, { id: OTHER_USER }], error: null } });
    expect(await emptyTrashAction()).toEqual({ ok: true, data: { count: 2 } });
    expect(db.called("notes", "not")).toContainEqual(["deleted_at", "is", null]);
  });

  it("archives and unarchives", async () => {
    const db = useDb({
      notes: [
        { data: [{ id: NOTE_ID }], error: null },
        { data: [{ id: NOTE_ID }], error: null },
      ],
    });
    await setArchivedAction({ id: NOTE_ID, archived: true });
    await setArchivedAction({ id: NOTE_ID, archived: false });
    const [archive, unarchive] = db.called("notes", "update") as [Record<string, unknown>][];
    expect(typeof archive![0].archived_at).toBe("string");
    expect(unarchive![0]).toEqual({ archived_at: null });
  });

  it("validates the archive input", async () => {
    const db = useDb();
    const result = await setArchivedAction({ id: NOTE_ID, archived: "yes" });
    expect(result.ok === false && result.error.code).toBe("VALIDATION");
    expect(db.calls).toHaveLength(0);
  });
});

describe("recently viewed", () => {
  it("records a view without refreshing other pages", async () => {
    const db = useDb({ note_views: { data: null, error: null } });
    expect((await recordViewAction(NOTE_ID)).ok).toBe(true);
    const [row, options] = db.called("note_views", "upsert")[0] as [
      Record<string, unknown>,
      unknown,
    ];
    expect(row).toMatchObject({ note_id: NOTE_ID });
    expect(row).not.toHaveProperty("user_id");
    expect(options).toEqual({ onConflict: "user_id,note_id" });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses an invalid id", async () => {
    const db = useDb();
    const result = await recordViewAction("nope");
    expect(result.ok === false && result.error.code).toBe("VALIDATION");
    expect(db.calls).toHaveLength(0);
  });

  it("lists recent notes with display titles, skipping trashed ones", async () => {
    const db = useDb({
      note_views: {
        data: [
          {
            viewed_at: "2026-12-07T10:00:00Z",
            notes: {
              id: NOTE_ID,
              kind: "journal",
              title: "",
              excerpt: null,
              url: null,
              url_meta: null,
              journal_date: "2026-12-07",
              is_pinned: false,
              collection_id: null,
              archived_at: null,
              deleted_at: null,
              updated_at: "2026-12-07T10:00:00Z",
            },
          },
        ],
        error: null,
      },
      note_tags: { data: [], error: null },
    });
    const result = await listRecentNotesAction();
    expect(result).toEqual({
      ok: true,
      data: [{ id: NOTE_ID, kind: "journal", title: "Monday, December 7, 2026" }],
    });
    expect(db.called("note_views", "is")).toContainEqual(["notes.deleted_at", null]);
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
