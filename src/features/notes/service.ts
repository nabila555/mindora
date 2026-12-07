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
  "id, kind, title, excerpt, url, url_meta, is_pinned, collection_id, updated_at" as const;

const NOT_FOUND = "This note no longer exists.";
const SAVE_FAILED = "Your changes couldn't be saved. Please try again.";

type SummaryRow = {
  id: string;
  kind: NoteKind;
  title: string;
  excerpt: string | null;
  url: string | null;
  url_meta: Json | null;
  is_pinned: boolean;
  collection_id: string | null;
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
    isPinned: row.is_pinned,
    collectionId: row.collection_id,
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

export type ListNotesOptions = {
  kinds: NoteKind[];
  collectionId?: string;
  pinnedOnly?: boolean;
  /** Pinned notes first (default). Off for pure recency. */
  pinnedFirst?: boolean;
  limit?: number;
};

export type NoteList = { notes: NoteSummary[]; hasMore: boolean };

/** Active notes (not archived or trashed), pinned first unless told otherwise, then most recently edited. */
export async function listNotes(
  supabase: SupabaseServerClient,
  { kinds, collectionId, pinnedOnly = false, pinnedFirst = true, limit = 100 }: ListNotesOptions,
): Promise<NoteList> {
  let query = supabase
    .from("notes")
    .select(SUMMARY_COLUMNS)
    .in("kind", kinds)
    .is("deleted_at", null)
    .is("archived_at", null);
  if (collectionId) query = query.eq("collection_id", collectionId);
  if (pinnedOnly) query = query.eq("is_pinned", true);

  if (pinnedFirst) query = query.order("is_pinned", { ascending: false });
  const { data, error } = await query
    .order("updated_at", { ascending: false })
    .order("id")
    .limit(limit + 1);
  if (error) throw new Error(`Could not load notes: ${error.message}`);

  const rows = data.slice(0, limit);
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

/** Permanently deletes a note. Its tags, links and views go with it. */
export async function deleteNote(
  supabase: SupabaseServerClient,
  id: string,
): Promise<ActionResult> {
  const { data, error } = await supabase.from("notes").delete().eq("id", id).select("id");
  if (error) return fail("INTERNAL", "The note couldn't be deleted. Please try again.");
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
