import "server-only";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import type { SupabaseServerClient } from "@/lib/supabase/server";
import type { UrlMeta } from "@/features/notes/types";

/** Updates a bookmark's address and page details. */
export async function updateBookmark(
  supabase: SupabaseServerClient,
  id: string,
  changes: { url: string; urlMeta: UrlMeta | null },
): Promise<ActionResult> {
  const { data, error } = await supabase
    .from("notes")
    .update({ url: changes.url, url_meta: changes.urlMeta })
    .eq("id", id)
    .eq("kind", "bookmark")
    .is("deleted_at", null)
    .select("id");
  if (error) return fail("INTERNAL", "The bookmark couldn't be saved. Please try again.");
  return data.length === 1 ? ok() : fail("NOT_FOUND", "This bookmark no longer exists.");
}

export async function getBookmarkUrl(
  supabase: SupabaseServerClient,
  id: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("notes")
    .select("url")
    .eq("id", id)
    .eq("kind", "bookmark")
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(`Could not load bookmark: ${error.message}`);
  return data?.url ?? null;
}
