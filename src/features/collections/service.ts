import "server-only";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { PG, pgCode } from "@/lib/supabase/errors";
import type { SupabaseServerClient } from "@/lib/supabase/server";

import type { CollectionInput } from "./schemas";

export type Collection = {
  id: string;
  name: string;
  description: string | null;
  noteCount: number;
};

const DUPLICATE = "You already have a collection with that name.";
const NOT_FOUND = "This collection no longer exists.";

export async function listCollections(supabase: SupabaseServerClient): Promise<Collection[]> {
  const { data, error } = await supabase
    .from("collections_with_counts")
    .select("id, name, description, note_count")
    .order("position")
    .order("name");
  if (error) throw new Error(`Could not load collections: ${error.message}`);
  return data.flatMap((row) =>
    row.id && row.name
      ? [
          {
            id: row.id,
            name: row.name,
            description: row.description,
            noteCount: row.note_count ?? 0,
          },
        ]
      : [],
  );
}

export async function getCollection(
  supabase: SupabaseServerClient,
  id: string,
): Promise<Collection | null> {
  const { data, error } = await supabase
    .from("collections_with_counts")
    .select("id, name, description, note_count")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load collection: ${error.message}`);
  if (!data?.id || !data.name) return null;
  return {
    id: data.id,
    name: data.name,
    description: data.description,
    noteCount: data.note_count ?? 0,
  };
}

function writeError(error: unknown, action: string): ActionResult<never> {
  return pgCode(error) === PG.uniqueViolation
    ? fail("CONFLICT", DUPLICATE, { name: [DUPLICATE] })
    : fail("INTERNAL", `The collection couldn't be ${action}. Please try again.`);
}

export async function createCollection(
  supabase: SupabaseServerClient,
  input: CollectionInput,
): Promise<ActionResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("collections")
    .insert({ name: input.name, description: input.description })
    .select("id")
    .single();
  return error ? writeError(error, "created") : ok({ id: data.id });
}

export async function updateCollection(
  supabase: SupabaseServerClient,
  id: string,
  input: CollectionInput,
): Promise<ActionResult> {
  const { data, error } = await supabase
    .from("collections")
    .update({ name: input.name, description: input.description })
    .eq("id", id)
    .select("id");
  if (error) return writeError(error, "saved");
  return data.length === 1 ? ok() : fail("NOT_FOUND", NOT_FOUND);
}

/** Deletes a collection. Its notes stay and simply leave the collection. */
export async function deleteCollection(
  supabase: SupabaseServerClient,
  id: string,
): Promise<ActionResult> {
  const { data, error } = await supabase.from("collections").delete().eq("id", id).select("id");
  if (error) return fail("INTERNAL", "The collection couldn't be deleted. Please try again.");
  return data.length === 1 ? ok() : fail("NOT_FOUND", NOT_FOUND);
}
