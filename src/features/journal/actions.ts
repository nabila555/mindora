"use server";

import { redirect } from "next/navigation";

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

import { journalDateSchema } from "./schemas";
import { createJournalEntry } from "./service";

/** Starts (or reopens) the journal page for a day and shows it. */
export async function startJournalEntryAction(
  _previous: FormState,
  formData: FormData,
): Promise<ActionResult> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = journalDateSchema.safeParse(formFields(formData, ["date"]).date);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const created = await createJournalEntry(supabase, parsed.data);
  if (!created.ok) return created;

  revalidateApp();
  redirect(`/journal/${parsed.data}`);
}
