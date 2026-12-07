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

import { createTagSchema, renameTagSchema, tagIdSchema } from "./schemas";
import { createTag, deleteTag, renameTag } from "./service";

export async function createTagAction(
  _previous: FormState<{ id: string; name: string }>,
  formData: FormData,
): Promise<ActionResult<{ id: string; name: string }>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = createTagSchema.safeParse(formFields(formData, ["name"]));
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await createTag(supabase, parsed.data.name);
  if (result.ok) revalidateApp();
  return result;
}

export async function renameTagAction(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = renameTagSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await renameTag(supabase, parsed.data.id, parsed.data.name);
  if (result.ok) revalidateApp();
  return result;
}

export async function deleteTagAction(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = tagIdSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const result = await deleteTag(supabase, parsed.data.id);
  if (result.ok) revalidateApp();
  return result;
}
