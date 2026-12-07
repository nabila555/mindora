"use server";

import { z } from "zod";

import { getCurrentUser } from "@/features/auth/session";
import { idSchema } from "@/features/notes/schemas";
import { createNote } from "@/features/notes/service";
import {
  fail,
  formFields,
  ok,
  unauthenticated,
  validationFailure,
  type ActionResult,
  type FormState,
} from "@/lib/action-result";
import { revalidateApp } from "@/lib/revalidate";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { fetchUrlMetadata } from "./metadata";
import { getBookmarkUrl, updateBookmark } from "./service";
import { normalizeBookmarkUrl } from "./url";

const INVALID_URL = "Enter a web address, like example.com/article.";

const bookmarkUrlSchema = z.string({ error: INVALID_URL }).transform((value, context) => {
  const url = normalizeBookmarkUrl(value);
  if (!url) {
    context.addIssue({ code: "custom", message: INVALID_URL });
    return z.NEVER;
  }
  return url;
});

export type CreateBookmarkResult = { id: string; detailsFound: boolean };

/** Saves a link. Page details are fetched on the server; the link is saved even without them. */
export async function createBookmarkAction(
  _previous: FormState<CreateBookmarkResult>,
  formData: FormData,
): Promise<ActionResult<CreateBookmarkResult>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = z.object({ url: bookmarkUrlSchema }).safeParse(formFields(formData, ["url"]));
  if (!parsed.success) return validationFailure(parsed.error);

  const urlMeta = await fetchUrlMetadata(parsed.data.url);
  const supabase = await createSupabaseServerClient();
  const created = await createNote(supabase, {
    kind: "bookmark",
    title: urlMeta?.title ?? "",
    url: parsed.data.url,
    urlMeta,
  });
  if (!created.ok) return created;

  revalidateApp();
  return ok({ id: created.data.id, detailsFound: Boolean(urlMeta?.title) });
}

/** Changes a bookmark's address (optional) and fetches its page details again. */
export async function refreshBookmarkAction(
  input: unknown,
): Promise<ActionResult<{ detailsFound: boolean }>> {
  if (!(await getCurrentUser())) return unauthenticated();
  const parsed = z.object({ id: idSchema, url: bookmarkUrlSchema.optional() }).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const url = parsed.data.url ?? (await getBookmarkUrl(supabase, parsed.data.id));
  if (!url) return fail("NOT_FOUND", "This bookmark no longer exists.");

  const urlMeta = await fetchUrlMetadata(url);
  const updated = await updateBookmark(supabase, parsed.data.id, { url, urlMeta });
  if (!updated.ok) return updated;

  revalidateApp();
  return ok({ detailsFound: Boolean(urlMeta?.title) });
}
