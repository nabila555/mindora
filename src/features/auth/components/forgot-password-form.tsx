"use client";

import { useActionState, useState } from "react";

import { FormField } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/action-result";

import { requestPasswordReset } from "../actions";

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState<FormState, FormData>(requestPasswordReset, null);
  const [email, setEmail] = useState("");
  const error = state && !state.ok ? state.error : null;

  if (state?.ok) {
    return (
      <FormMessage variant="success">
        If an account exists for <span className="font-medium">{email}</span>, we&apos;ve sent a
        link to reset your password. It expires in one hour.
      </FormMessage>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {error && !error.fieldErrors ? (
        <FormMessage variant="error">{error.message}</FormMessage>
      ) : null}
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        autoFocus
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        errors={error?.fieldErrors?.email}
      />
      <SubmitButton className="mt-2 h-9" pendingLabel="Sending link…">
        Send reset link
      </SubmitButton>
    </form>
  );
}
