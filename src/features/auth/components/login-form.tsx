"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { FormField } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { FORGOT_PASSWORD_PATH } from "@/config/routes";
import type { FormState } from "@/lib/action-result";

import { signIn } from "../actions";

type LoginFormProps = {
  next?: string | undefined;
  /** A message to show before the first submission (e.g. an expired link). */
  initialError?: string | undefined;
};

export function LoginForm({ next, initialError }: LoginFormProps) {
  const [state, formAction] = useActionState<FormState, FormData>(signIn, null);
  const [email, setEmail] = useState("");
  const error = state && !state.ok ? state.error : null;
  const formError = error && !error.fieldErrors ? error.message : null;

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {formError ? <FormMessage variant="error">{formError}</FormMessage> : null}
      {!state && initialError ? <FormMessage variant="error">{initialError}</FormMessage> : null}

      {next ? <input type="hidden" name="next" value={next} /> : null}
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
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        errors={error?.fieldErrors?.password}
        labelAction={
          <Link
            href={FORGOT_PASSWORD_PATH}
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Forgot password?
          </Link>
        }
      />
      <SubmitButton className="mt-2 h-9" pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}
