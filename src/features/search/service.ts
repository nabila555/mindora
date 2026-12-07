import { parseUrlMeta } from "@/features/notes/types";
import type { SupabaseServerClient } from "@/lib/supabase/server";

import type { SearchResult } from "./types";

/**
 * Full-text search over the user's notes, archived ones last. Trashed notes are
 * never returned. RLS limits results to the signed-in user.
 */
export async function searchNotes(
  supabase: SupabaseServerClient,
  query: string,
  limit: number,
): Promise<SearchResult[]> {
  if (!query) return [];
  const { data, error } = await supabase.rpc("search_notes", { query, result_limit: limit });
  if (error) throw new Error(`Search failed: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    url: row.url || null,
    urlMeta: parseUrlMeta(row.url_meta),
    journalDate: row.journal_date || null,
    isArchived: row.is_archived,
    updatedAt: row.updated_at,
    snippet: row.snippet,
  }));
}
