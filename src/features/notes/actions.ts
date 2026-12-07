"use server";

import { redirect } from "next/navigation";

import { getCurrentUser } from "@/features/auth/session";
import { findOrCreateTag } from "@/features/tags/service";
import { tagNameSchema } from "@/features/tags/schemas";
import {
  fail,
  formFields,
  ok,
  unauthenticated,
  validationFailure,
  type ActionResult,
  type FormState,
} from "@/lib/action-result";
import { revalidateApp } from "@/lib/revalidate";
import { createSupabaseServerClient, type SupabaseServerClient } from "@/lib/supabase/server";

import { textToDoc, titleFromText } from "./content";
import {
  archiveSchema,
  createNoteSchema,
  idSchema,
  noteTagSchema,
  quickCaptureSchema,
  saveNoteSchema,
  updateNoteSchema,
} from "./schemas";
import {
  addTagToNote,
  createNote,
  deleteNoteForever,
  emptyTrash,
  listRecentlyViewed,
  recordView,
  removeTagFromNote,
  restoreNote,
  saveNoteContent,
  setArchived,
  trashNote,
  updateNote,
} from "./service";
import { displayTitle, type NoteKind, type TagRef } from "./types";

/** How many recently viewed notes the command palette shows. */
const RECENT_IN_PALETTE = 5;

/** Creates an empty note and opens it in the editor. */
export async function createNoteAction(
  _previous: FormState,
  formData: FormData,
): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const fields = formFields(formData, ["kind", "collectionId"]);
  const parsed = createNoteSchema.safeParse({
    kind: fields.kind || undefined,
    collectionId: fields.collectionId || undefined,
  });
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const created = await createNote(supabase, parsed.data);
  if (!created.ok) return created;

  revalidateApp();
  redirect(`/notes/${created.data.id}`);
}

/**
 * Autosave: stores the editor's title and content. Lists pick the change up on
 * their next load, so this does not refresh other pages.
 */
export async function saveNoteAction(input: unknown): Promise<ActionResult<{ updatedAt: string }>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = saveNoteSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  return saveNoteContent(supabase, parsed.data);
}

/** Changes a note's kind, pinned state or collection. */
export async function updateNoteAction(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = updateNoteSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await updateNote(supabase, parsed.data);
  if (result.ok) revalidateApp();
  return result;
}

/** Runs a lifecycle change on one note, by id, then refreshes the app. */
async function withNoteId(
  id: unknown,
  run: (supabase: SupabaseServerClient, id: string) => Promise<ActionResult>,
): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await run(supabase, parsed.data);
  if (result.ok) revalidateApp();
  return result;
}

/** Moves a note to the trash, where it can be restored. */
export async function trashNoteAction(id: unknown): Promise<ActionResult> {
  return withNoteId(id, trashNote);
}

export async function restoreNoteAction(id: unknown): Promise<ActionResult> {
  return withNoteId(id, restoreNote);
}

/** Deletes a note that is already in the trash, for good. */
export async function deleteNoteForeverAction(id: unknown): Promise<ActionResult> {
  return withNoteId(id, deleteNoteForever);
}

export async function emptyTrashAction(): Promise<ActionResult<{ count: number }>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const supabase = await createSupabaseServerClient();
  const result = await emptyTrash(supabase);
  if (result.ok) revalidateApp();
  return result;
}

export async function setArchivedAction(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = archiveSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await setArchived(supabase, parsed.data.id, parsed.data.archived);
  if (result.ok) revalidateApp();
  return result;
}

export async function addTagToNoteAction(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = noteTagSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await addTagToNote(supabase, parsed.data.noteId, parsed.data.tagId);
  if (result.ok) revalidateApp();
  return result;
}

export async function removeTagFromNoteAction(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = noteTagSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await removeTagFromNote(supabase, parsed.data.noteId, parsed.data.tagId);
  if (result.ok) revalidateApp();
  return result;
}

/** Adds a tag by name, creating the tag if the user doesn't have it yet. */
export async function addTagByNameAction(input: unknown): Promise<ActionResult<TagRef>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = noteTagSchema
    .pick({ noteId: true })
    .extend({ name: tagNameSchema })
    .safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const tag = await findOrCreateTag(supabase, parsed.data.name);
  if (!tag.ok) return tag;
  const added = await addTagToNote(supabase, parsed.data.noteId, tag.data.id);
  if (!added.ok) return added;

  revalidateApp();
  return ok(tag.data);
}

/** Saves a quick thought as an idea, without leaving the current page. */
export async function quickCaptureAction(
  _previous: FormState<{ id: string }>,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = quickCaptureSchema.safeParse(formFields(formData, ["text"]));
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const created = await createNote(supabase, {
    kind: "idea",
    title: titleFromText(parsed.data.text),
    content: textToDoc(parsed.data.text),
  });
  if (created.ok) revalidateApp();
  return created;
}

/**
 * Records that the note was opened. Called from the note page after it renders;
 * it does not refresh other pages.
 */
export async function recordViewAction(id: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  return recordView(supabase, parsed.data);
}

export type RecentNote = { id: string; kind: NoteKind; title: string };

/** The few notes opened most recently, for the command palette. */
export async function listRecentNotesAction(): Promise<ActionResult<RecentNote[]>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const supabase = await createSupabaseServerClient();
  try {
    const notes = await listRecentlyViewed(supabase, RECENT_IN_PALETTE);
    return ok(notes.map((note) => ({ id: note.id, kind: note.kind, title: displayTitle(note) })));
  } catch {
    return fail("INTERNAL", "Recent notes couldn't be loaded.");
  }
}
