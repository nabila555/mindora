import { fail, ok, type ActionResult } from "@/lib/action-result";
import { PG, pgCode } from "@/lib/supabase/errors";
import type { SupabaseServerClient } from "@/lib/supabase/server";

export type JournalDay = {
  id: string;
  date: string;
  title: string;
  excerpt: string;
};

/** The id of the user's journal page for a day, or null if there is none yet. */
export async function findJournalEntry(
  supabase: SupabaseServerClient,
  date: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("notes")
    .select("id")
    .eq("kind", "journal")
    .eq("journal_date", date)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(`Could not load the journal: ${error.message}`);
  return data?.id ?? null;
}

/**
 * Starts the journal page for a day. If one already exists (another tab got
 * there first), returns that one instead.
 */
export async function createJournalEntry(
  supabase: SupabaseServerClient,
  date: string,
): Promise<ActionResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("notes")
    .insert({ kind: "journal", journal_date: date, title: "" })
    .select("id")
    .single();

  if (error) {
    if (pgCode(error) === PG.uniqueViolation) {
      const existing = await findJournalEntry(supabase, date);
      if (existing) return ok({ id: existing });
    }
    return fail("INTERNAL", "The journal page couldn't be created. Please try again.");
  }
  return ok({ id: data.id });
}

/** The most recent journal days, newest first. Archived pages are left out. */
export async function listJournalDays(
  supabase: SupabaseServerClient,
  limit: number,
): Promise<JournalDay[]> {
  const { data, error } = await supabase
    .from("notes")
    .select("id, journal_date, title, excerpt")
    .eq("kind", "journal")
    .is("deleted_at", null)
    .is("archived_at", null)
    .not("journal_date", "is", null)
    .order("journal_date", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load the journal: ${error.message}`);

  return data.flatMap((row) =>
    row.journal_date
      ? [{ id: row.id, date: row.journal_date, title: row.title, excerpt: row.excerpt ?? "" }]
      : [],
  );
}
