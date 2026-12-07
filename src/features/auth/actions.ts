"use server";

import { redirect } from "next/navigation";

import {
  AUTH_CONFIRM_PATH,
  DEFAULT_AUTHENTICATED_PATH,
  LOGIN_PATH,
  RESET_PASSWORD_PATH,
  safeRedirectPath,
} from "@/config/routes";
import {
  fail,
  formFields,
  ok,
  validationFailure,
  type ActionResult,
  type FormState,
} from "@/lib/action-result";
import { readPublicEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { authErrorMessage } from "./errors";
import { forgotPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema } from "./schemas";

function confirmUrl(next: string): string {
  const url = new URL(AUTH_CONFIRM_PATH, readPublicEnv().NEXT_PUBLIC_SITE_URL);
  url.searchParams.set("next", next);
  return url.toString();
}

export async function signIn(_previous: FormState, formData: FormData): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(formFields(formData, ["email", "password", "next"]));
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return fail("UNAUTHENTICATED", authErrorMessage(error));

  redirect(safeRedirectPath(parsed.data.next, DEFAULT_AUTHENTICATED_PATH));
}

export type SignUpResult = { needsEmailConfirmation: boolean; email: string };

export async function signUp(
  _previous: FormState<SignUpResult>,
  formData: FormData,
): Promise<ActionResult<SignUpResult>> {
  const parsed = signUpSchema.safeParse(
    formFields(formData, ["displayName", "email", "password", "timezone"]),
  );
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Read by the profile trigger; invalid time zones fall back to UTC there.
      data: { display_name: parsed.data.displayName, timezone: parsed.data.timezone },
      emailRedirectTo: confirmUrl(DEFAULT_AUTHENTICATED_PATH),
    },
  });
  if (error) {
    return fail(
      error.code === "user_already_exists" || error.code === "email_exists"
        ? "CONFLICT"
        : "INTERNAL",
      authErrorMessage(error),
    );
  }

  // With email confirmation off, Supabase signs the user in immediately.
  if (data.session) redirect(DEFAULT_AUTHENTICATED_PATH);

  return ok({ needsEmailConfirmation: true, email: parsed.data.email });
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(LOGIN_PATH);
}

export async function requestPasswordReset(
  _previous: FormState,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(formFields(formData, ["email"]));
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: confirmUrl(RESET_PASSWORD_PATH),
  });

  // Rate limits are worth reporting. Anything else gets the same answer as success,
  // so the form never reveals whether an account exists.
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) {
    return fail("INTERNAL", authErrorMessage(error));
  }
  return ok();
}

export async function updatePassword(
  _previous: FormState,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(
    formFields(formData, ["password", "confirmPassword"]),
  );
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return fail(
      "VALIDATION",
      authErrorMessage(error),
      error.code === "weak_password" || error.code === "same_password"
        ? { password: [authErrorMessage(error)] }
        : undefined,
    );
  }
  return ok();
}
