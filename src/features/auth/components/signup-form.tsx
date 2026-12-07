"use client";

import { MailCheck } from "lucide-react";
import { useActionState, useState } from "react";

import { FormField } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/action-result";

import { signUp, type SignUpResult } from "../actions";
import { PASSWORD_MIN_LENGTH } from "../schemas";

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

export function SignupForm() {
  const [state, formAction] = useActionState<FormState<SignUpResult>, FormData>(signUp, null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");

  if (state?.ok) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center" role="status">
        <span className="flex size-10 items-center justify-center rounded-xl bg-brand-subtle text-brand">
          <MailCheck className="size-5" aria-hidden />
        </span>
        <h2 className="text-base font-semibold">Check your email</h2>
        <p className="text-sm text-muted-foreground">
          We sent a confirmation link to{" "}
          <span className="font-medium text-foreground">{state.data.email}</span>. Open it to finish
          creating your account.
        </p>
      </div>
    );
  }

  const error = state && !state.ok ? state.error : null;
  const formError = error && !error.fieldErrors ? error.message : null;

  return (
    <form
      action={(formData) => {
        formData.set("timezone", browserTimeZone());
        formAction(formData);
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      {formError ? <FormMessage variant="error">{formError}</FormMessage> : null}

      <FormField
        label="Name"
        name="displayName"
        autoComplete="name"
        required
        autoFocus
        maxLength={80}
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        errors={error?.fieldErrors?.displayName}
      />
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        errors={error?.fieldErrors?.email}
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters, with letters and numbers.`}
        errors={error?.fieldErrors?.password}
      />
      <SubmitButton className="mt-2 h-9" pendingLabel="Creating account…">
        Create account
      </SubmitButton>
    </form>
  );
}
