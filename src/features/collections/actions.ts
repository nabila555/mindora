"use server";

import { getCurrentUser } from "@/features/auth/session";
import {
  formFields,
  unauthenticated,
  validationFailure,
  type ActionResult,
  type FormState,
} from "@/lib/action-result";
import { revalidateApp } from "@/lib/revalidate";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { collectionIdSchema, createCollectionSchema, updateCollectionSchema } from "./schemas";
import { createCollection, deleteCollection, updateCollection } from "./service";

export async function createCollectionAction(
  _previous: FormState<{ id: string }>,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = createCollectionSchema.safeParse(formFields(formData, ["name", "description"]));
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await createCollection(supabase, parsed.data);
  if (result.ok) revalidateApp();
  return result;
}

export async function updateCollectionAction(
  _previous: FormState<{ id: string }>,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = updateCollectionSchema.safeParse(
    formFields(formData, ["id", "name", "description"]),
  );
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { id, ...input } = parsed.data;
  const result = await updateCollection(supabase, id, input);
  if (!result.ok) return result;
  revalidateApp();
  return { ok: true, data: { id } };
}

export async function deleteCollectionAction(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = collectionIdSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await deleteCollection(supabase, parsed.data.id);
  if (result.ok) revalidateApp();
  return result;
}
