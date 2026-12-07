"use server";

import { getCurrentUser } from "@/features/auth/session";
import {
  fail,
  ok,
  unauthenticated,
  validationFailure,
  type ActionResult,
} from "@/lib/action-result";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { searchInputSchema } from "./schemas";
import { searchNotes } from "./service";
import type { SearchResult } from "./types";

/** Search as you type, for the command palette. Reads only. */
export async function searchNotesAction(input: unknown): Promise<ActionResult<SearchResult[]>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = searchInputSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  try {
    return ok(await searchNotes(supabase, parsed.data.query, parsed.data.limit));
  } catch {
    return fail("INTERNAL", "Search isn't working right now. Please try again.");
  }
}
