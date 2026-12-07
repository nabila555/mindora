import "server-only";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { PG, pgCode } from "@/lib/supabase/errors";
import type { SupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

import { docToPlainText, parseEditorDoc, type EditorDoc, EMPTY_DOC } from "./content";
import type { SaveNoteInput, UpdateNoteInput } from "./schemas";
import {
  parseUrlMeta,
  type NoteDetail,
  type NoteKind,
  type NoteSummary,
  type TagRef,
  type UrlMeta,
} from "./types";

const SUMMARY_COLUMNS =
  "id, kind, title, excerpt, url, url_meta, journal_date, is_pinned, collection_id, archived_at, deleted_at, updated_at" as const;

const NOT_FOUND = "This note no longer exists.";
const SAVE_FAILED = "Your changes couldn't be saved. Please try again.";

type SummaryRow = {
  id: string;
  kind: NoteKind;
  title: string;
  excerpt: string | null;
  url: string | null;
  url_meta: Json | null;
  journal_date: string | null;
  is_pinned: boolean;
  collection_id: string | null;
  archived_at: string | null;
  deleted_at: string | null;
  updated_at: string;
};

function toSummary(row: SummaryRow, tags: TagRef[]): NoteSummary {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    excerpt: row.excerpt ?? "",
    url: row.url,
    urlMeta: parseUrlMeta(row.url_meta),
    journalDate: row.journal_date,
    isPinned: row.is_pinned,
    collectionId: row.collection_id,
    archivedAt: row.archived_at,
    deletedAt: row.deleted_at,
    updatedAt: row.updated_at,
    tags,
  };
}

/** Tags for each of `noteIds`, sorted by name. */
async function tagsForNotes(
  supabase: SupabaseServerClient,
  noteIds: string[],
): Promise<Map<string, TagRef[]>> {
  const byNote = new Map<string, TagRef[]>();
  if (noteIds.length === 0) return byNote;

  const { data, error } = await supabase
    .from("note_tags")
    .select("note_id, tag:tags(id, name)")
    .in("note_id", noteIds);
  if (error) throw new Error(`Could not load tags: ${error.message}`);

  for (const row of data) {
    if (!row.tag) continue;
    const list = byNote.get(row.note_id) ?? [];
    list.push({ id: row.tag.id, name: row.tag.name });
    byNote.set(row.note_id, list);
  }
  for (const list of byNote.values()) list.sort((a, b) => a.name.localeCompare(b.name));
  return byNote;
}

/** Which part of the note lifecycle a list shows. */
export type NoteStatus = "active" | "archived" | "trashed";

export type ListNotesOptions = {
  kinds: NoteKind[];
  status?: NoteStatus;
  collectionId?: string;
  tagId?: string;
  pinnedOnly?: boolean;
  /** Pinned notes first (default). Off for pure recency. */
  pinnedFirst?: boolean;
  limit?: number;
};

export type NoteList = { notes: NoteSummary[]; hasMore: boolean };

/**
 * Notes in one lifecycle state. Active lists put pinned notes first (unless told
 * otherwise), then the most recently edited; the archive and trash list the most
 * recently archived or trashed first.
 */
export async function listNotes(
  supabase: SupabaseServerClient,
  {
    kinds,
    status = "active",
    collectionId,
    tagId,
    pinnedOnly = false,
    pinnedFirst = true,
    limit = 100,
  }: ListNotesOptions,
): Promise<NoteList> {
  // Filtering on an inner-joined relation keeps only notes that have the tag.
  let query = tagId
    ? supabase
        .from("notes")
        .select(`${SUMMARY_COLUMNS}, note_tags!inner(tag_id)`)
        .eq("note_tags.tag_id", tagId)
    : supabase.from("notes").select(SUMMARY_COLUMNS);
  query = query.in("kind", kinds);

  if (status === "trashed") {
    query = query.not("deleted_at", "is", null).order("deleted_at", { ascending: false });
  } else {
    query = query.is("deleted_at", null);
    if (status === "archived") {
      query = query.not("archived_at", "is", null).order("archived_at", { ascending: false });
    } else {
      query = query.is("archived_at", null);
      if (pinnedFirst) query = query.order("is_pinned", { ascending: false });
    }
  }
  if (collectionId) query = query.eq("collection_id", collectionId);
  if (pinnedOnly) query = query.eq("is_pinned", true);

  const { data, error } = await query
    .order("updated_at", { ascending: false })
    .order("id")
    .limit(limit + 1);
  if (error) throw new Error(`Could not load notes: ${error.message}`);

  const rows: SummaryRow[] = data.slice(0, limit);
  const tags = await tagsForNotes(
    supabase,
    rows.map((row) => row.id),
  );
  return {
    notes: rows.map((row) => toSummary(row, tags.get(row.id) ?? [])),
    hasMore: data.length > limit,
  };
}

/** One note with its content, or null if it doesn't exist (or isn't the user's). */
export async function getNote(
  supabase: SupabaseServerClient,
  id: string,
): Promise<NoteDetail | null> {
  const { data, error } = await supabase
    .from("notes")
    .select(`${SUMMARY_COLUMNS}, content, created_at`)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(`Could not load note: ${error.message}`);
  if (!data) return null;

  const tags = await tagsForNotes(supabase, [id]);
  return {
    ...toSummary(data, tags.get(id) ?? []),
    // Content that can't be read is shown as empty rather than breaking the page.
    content: parseEditorDoc(data.content) ?? EMPTY_DOC,
    createdAt: data.created_at,
  };
}

export type CreateNoteInput = {
  kind: NoteKind;
  title?: string;
  content?: EditorDoc;
  collectionId?: string | undefined;
  url?: string;
  urlMeta?: UrlMeta | null;
};

export async function createNote(
  supabase: SupabaseServerClient,
  input: CreateNoteInput,
): Promise<ActionResult<{ id: string }>> {
  const content = input.content ?? EMPTY_DOC;
  const { data, error } = await supabase
    .from("notes")
    .insert({
      kind: input.kind,
      title: input.title ?? "",
      content,
      content_text: docToPlainText(content),
      collection_id: input.collectionId ?? null,
      url: input.url ?? null,
      url_meta: input.urlMeta ?? null,
    })
    .select("id")
    .single();

  if (error) {
    if (pgCode(error) === PG.foreignKeyViolation) {
      return fail("NOT_FOUND", "That collection no longer exists.");
    }
    return fail("INTERNAL", "The note couldn't be created. Please try again.");
  }
  return ok({ id: data.id });
}

/** Saves the editor's title and content (autosave). */
export async function saveNoteContent(
  supabase: SupabaseServerClient,
  input: SaveNoteInput,
): Promise<ActionResult<{ updatedAt: string }>> {
  const { data, error } = await supabase
    .from("notes")
    .update({
      title: input.title,
      content: input.content,
      content_text: docToPlainText(input.content),
    })
    .eq("id", input.id)
    .is("deleted_at", null)
    .select("updated_at");

  if (error) return fail("INTERNAL", SAVE_FAILED);
  const row = data[0];
  if (!row) return fail("NOT_FOUND", NOT_FOUND);
  return ok({ updatedAt: row.updated_at });
}

/** Changes a note's kind, pin or collection. */
export async function updateNote(
  supabase: SupabaseServerClient,
  input: UpdateNoteInput,
): Promise<ActionResult> {
  const changes: { kind?: "note" | "idea"; is_pinned?: boolean; collection_id?: string | null } =
    {};
  if (input.kind !== undefined) changes.kind = input.kind;
  if (input.isPinned !== undefined) changes.is_pinned = input.isPinned;
  if (input.collectionId !== undefined) changes.collection_id = input.collectionId;
  if (Object.keys(changes).length === 0) return ok();

  let query = supabase.from("notes").update(changes).eq("id", input.id).is("deleted_at", null);
  // Bookmarks and journal entries keep their kind.
  if (input.kind !== undefined) query = query.in("kind", ["note", "idea"]);
  const { data, error } = await query.select("id");

  if (error) {
    if (pgCode(error) === PG.foreignKeyViolation) {
      return fail("NOT_FOUND", "That collection no longer exists.");
    }
    return fail("INTERNAL", SAVE_FAILED);
  }
  return data.length === 1 ? ok() : fail("NOT_FOUND", NOT_FOUND);
}

/** Moves a note to the trash. It keeps its tags and links until deleted for good. */
export async function trashNote(supabase: SupabaseServerClient, id: string): Promise<ActionResult> {
  const { data, error } = await supabase
    .from("notes")
    .update({ deleted_at: new Date().toISOString(), is_pinned: false })
    .eq("id", id)
    .is("deleted_at", null)
    .select("id");
  if (error) return fail("INTERNAL", "The note couldn't be moved to the trash. Please try again.");
  return data.length === 1 ? ok() : fail("NOT_FOUND", NOT_FOUND);
}

/** Takes a note out of the trash. */
export async function restoreNote(
  supabase: SupabaseServerClient,
  id: string,
): Promise<ActionResult> {
  const { data, error } = await supabase
    .from("notes")
    .update({ deleted_at: null })
    .eq("id", id)
    .not("deleted_at", "is", null)
    .select("id");
  if (error) {
    // Only one journal page per day may be outside the trash.
    if (pgCode(error) === PG.uniqueViolation) {
      return fail(
        "CONFLICT",
        "You already have a journal page for that day. Move it to the trash first, or copy what you need from this one.",
      );
    }
    return fail("INTERNAL", "The note couldn't be restored. Please try again.");
  }
  return data.length === 1 ? ok() : fail("NOT_FOUND", "This note is no longer in the trash.");
}

/** Deletes a note from the trash for good. Its tags, links and views go with it. */
export async function deleteNoteForever(
  supabase: SupabaseServerClient,
  id: string,
): Promise<ActionResult> {
  const { data, error } = await supabase
    .from("notes")
    .delete()
    .eq("id", id)
    .not("deleted_at", "is", null)
    .select("id");
  if (error) return fail("INTERNAL", "The note couldn't be deleted. Please try again.");
  return data.length === 1 ? ok() : fail("NOT_FOUND", "This note is no longer in the trash.");
}

/** Deletes everything in the trash for good and returns how many notes went. */
export async function emptyTrash(
  supabase: SupabaseServerClient,
): Promise<ActionResult<{ count: number }>> {
  const { data, error } = await supabase
    .from("notes")
    .delete()
    .not("deleted_at", "is", null)
    .select("id");
  if (error) return fail("INTERNAL", "The trash couldn't be emptied. Please try again.");
  return ok({ count: data.length });
}

/** Archives a note (hiding it from lists) or brings it back. */
export async function setArchived(
  supabase: SupabaseServerClient,
  id: string,
  archived: boolean,
): Promise<ActionResult> {
  const changes = archived
    ? { archived_at: new Date().toISOString(), is_pinned: false }
    : { archived_at: null };
  const { data, error } = await supabase
    .from("notes")
    .update(changes)
    .eq("id", id)
    .is("deleted_at", null)
    .select("id");
  if (error) return fail("INTERNAL", SAVE_FAILED);
  return data.length === 1 ? ok() : fail("NOT_FOUND", NOT_FOUND);
}

export async function addTagToNote(
  supabase: SupabaseServerClient,
  noteId: string,
  tagId: string,
): Promise<ActionResult> {
  const { error } = await supabase.from("note_tags").insert({ note_id: noteId, tag_id: tagId });
  if (!error || pgCode(error) === PG.uniqueViolation) return ok();
  if (pgCode(error) === PG.foreignKeyViolation) {
    return fail("NOT_FOUND", "That note or tag no longer exists.");
  }
  return fail("INTERNAL", "The tag couldn't be added. Please try again.");
}

export async function removeTagFromNote(
  supabase: SupabaseServerClient,
  noteId: string,
  tagId: string,
): Promise<ActionResult> {
  const { error } = await supabase
    .from("note_tags")
    .delete()
    .eq("note_id", noteId)
    .eq("tag_id", tagId);
  return error ? fail("INTERNAL", "The tag couldn't be removed. Please try again.") : ok();
}

/** Remembers that the user opened a note, for "Recently viewed". */
export async function recordView(
  supabase: SupabaseServerClient,
  noteId: string,
): Promise<ActionResult> {
  const { error } = await supabase
    .from("note_views")
    .upsert(
      { note_id: noteId, viewed_at: new Date().toISOString() },
      { onConflict: "user_id,note_id" },
    );
  // A view of a note that was just deleted isn't worth reporting.
  if (error) {
    return pgCode(error) === PG.foreignKeyViolation
      ? fail("NOT_FOUND", NOT_FOUND)
      : fail("INTERNAL", "The view couldn't be recorded.");
  }
  return ok();
}

/** Notes the user opened most recently, newest first. Trashed notes are left out. */
export async function listRecentlyViewed(
  supabase: SupabaseServerClient,
  limit: number,
): Promise<NoteSummary[]> {
  const { data, error } = await supabase
    .from("note_views")
    .select(`viewed_at, notes!inner(${SUMMARY_COLUMNS})`)
    .is("notes.deleted_at", null)
    .order("viewed_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load recently viewed notes: ${error.message}`);

  const rows: SummaryRow[] = data.map((view) => view.notes);
  const tags = await tagsForNotes(
    supabase,
    rows.map((row) => row.id),
  );
  return rows.map((row) => toSummary(row, tags.get(row.id) ?? []));
}
