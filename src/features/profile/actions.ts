"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/features/auth/session";
import {
  fail,
  formFields,
  ok,
  validationFailure,
  type ActionResult,
  type FormState,
} from "@/lib/action-result";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { updateProfileSchema } from "./schemas";
import { updateProfile } from "./service";

export async function updateProfileAction(
  _previous: FormState,
  formData: FormData,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", "Your session has expired. Please sign in again.");

  const parsed = updateProfileSchema.safeParse(formFields(formData, ["displayName", "timezone"]));
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const outcome = await updateProfile(supabase, user.id, parsed.data);

  switch (outcome) {
    case "updated":
      // The name appears in the app shell, so refresh every app page.
      revalidatePath("/", "layout");
      return ok();
    case "invalid_timezone":
      return fail("VALIDATION", "Please check the highlighted fields.", {
        timezone: ["That time zone isn't supported. Choose another."],
      });
    case "not_found":
      return fail("NOT_FOUND", "We couldn't find your profile. Please sign in again.");
    case "failed":
      return fail("INTERNAL", "Your changes couldn't be saved. Please try again.");
  }
}
