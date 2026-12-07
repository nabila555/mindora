"use server";

import { getCurrentUser } from "@/features/auth/session";
import { unauthenticated, validationFailure, type ActionResult } from "@/lib/action-result";
import { revalidateApp } from "@/lib/revalidate";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { linkSchema, linkSearchSchema, positionsSchema } from "./schemas";
import {
  linkNotes,
  resetPositions,
  savePositions,
  searchLinkTargets,
  unlinkNotes,
} from "./service";
import type { LinkedNote } from "./types";

export async function linkNotesAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = linkSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await linkNotes(supabase, parsed.data);
  if (result.ok) revalidateApp();
  return result;
}

export async function unlinkNotesAction(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = linkSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await unlinkNotes(supabase, parsed.data);
  if (result.ok) revalidateApp();
  return result;
}

/** Notes to offer when linking from a note page. Read-only, so nothing is revalidated. */
export async function searchLinkTargetsAction(input: unknown): Promise<ActionResult<LinkedNote[]>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = linkSearchSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  return searchLinkTargets(supabase, parsed.data.noteId, parsed.data.query);
}

/**
 * Saves node positions after a drag. Only the graph shows them and it already
 * has them, so nothing is revalidated.
 */
export async function saveGraphPositionsAction(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = positionsSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  return savePositions(supabase, parsed.data);
}

export async function resetGraphLayoutAction(): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const supabase = await createSupabaseServerClient();
  const result = await resetPositions(supabase);
  if (result.ok) revalidateApp();
  return result;
}
