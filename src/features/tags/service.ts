import "server-only";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { PG, pgCode } from "@/lib/supabase/errors";
import type { SupabaseServerClient } from "@/lib/supabase/server";

export type TagWithCount = { id: string; name: string; noteCount: number };

const DUPLICATE = "You already have a tag with that name.";

export async function listTags(supabase: SupabaseServerClient): Promise<TagWithCount[]> {
  const { data, error } = await supabase
    .from("tags_with_counts")
    .select("id, name, note_count")
    .order("name");
  if (error) throw new Error(`Could not load tags: ${error.message}`);
  return data.flatMap((row) =>
    row.id && row.name ? [{ id: row.id, name: row.name, noteCount: row.note_count ?? 0 }] : [],
  );
}

export async function createTag(
  supabase: SupabaseServerClient,
  name: string,
): Promise<ActionResult<{ id: string; name: string }>> {
  const { data, error } = await supabase.from("tags").insert({ name }).select("id, name").single();
  if (error) {
    return pgCode(error) === PG.uniqueViolation
      ? fail("CONFLICT", DUPLICATE, { name: [DUPLICATE] })
      : fail("INTERNAL", "The tag couldn't be created. Please try again.");
  }
  return ok(data);
}

/** The user's tag with this name (any case), creating it if needed. */
export async function findOrCreateTag(
  supabase: SupabaseServerClient,
  name: string,
): Promise<ActionResult<{ id: string; name: string }>> {
  const created = await createTag(supabase, name);
  if (created.ok || created.error.code !== "CONFLICT") return created;

  // ilike without wildcards: escape them so the name matches literally.
  const pattern = name.replace(/[\\%_]/g, (char) => `\\${char}`);
  const { data, error } = await supabase
    .from("tags")
    .select("id, name")
    .ilike("name", pattern)
    .limit(1)
    .maybeSingle();
  if (error || !data) return fail("INTERNAL", "The tag couldn't be added. Please try again.");
  return ok(data);
}

export async function renameTag(
  supabase: SupabaseServerClient,
  id: string,
  name: string,
): Promise<ActionResult> {
  const { data, error } = await supabase.from("tags").update({ name }).eq("id", id).select("id");
  if (error) {
    return pgCode(error) === PG.uniqueViolation
      ? fail("CONFLICT", DUPLICATE, { name: [DUPLICATE] })
      : fail("INTERNAL", "The tag couldn't be renamed. Please try again.");
  }
  return data.length === 1 ? ok() : fail("NOT_FOUND", "This tag no longer exists.");
}

/** Deletes a tag and removes it from every note. The notes themselves stay. */
export async function deleteTag(supabase: SupabaseServerClient, id: string): Promise<ActionResult> {
  const { data, error } = await supabase.from("tags").delete().eq("id", id).select("id");
  if (error) return fail("INTERNAL", "The tag couldn't be deleted. Please try again.");
  return data.length === 1 ? ok() : fail("NOT_FOUND", "This tag no longer exists.");
}
