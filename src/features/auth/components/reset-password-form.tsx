"use client";

import Link from "next/link";
import { useActionState } from "react";

import { FormField } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { DEFAULT_AUTHENTICATED_PATH } from "@/config/routes";
import type { FormState } from "@/lib/action-result";

import { updatePassword } from "../actions";
import { PASSWORD_MIN_LENGTH } from "../schemas";

export function ResetPasswordForm() {
  const [state, formAction] = useActionState<FormState, FormData>(updatePassword, null);
  const error = state && !state.ok ? state.error : null;

  if (state?.ok) {
    return (
      <div className="flex flex-col gap-4">
        <FormMessage variant="success">Your password has been updated.</FormMessage>
        <Button asChild className="h-9">
          <Link href={DEFAULT_AUTHENTICATED_PATH}>Continue to dashboard</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {error && !error.fieldErrors ? (
        <FormMessage variant="error">{error.message}</FormMessage>
      ) : null}
      <FormField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        autoFocus
        minLength={PASSWORD_MIN_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters, with letters and numbers.`}
        errors={error?.fieldErrors?.password}
      />
      <FormField
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        errors={error?.fieldErrors?.confirmPassword}
      />
      <SubmitButton className="mt-2 h-9" pendingLabel="Saving…">
        Update password
      </SubmitButton>
    </form>
  );
}
