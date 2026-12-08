"use client";

import { useActionState, useEffect, useState } from "react";

import { FormField } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/action-result";
import { cn } from "@/lib/utils";

import { resendConfirmation } from "../actions";

/** Supabase allows one confirmation email a minute per address by default. */
export const RESEND_COOLDOWN_SECONDS = 60;

/**
 * Wraps the resend action with a cooldown, counted from `sentAt` (the time the
 * last email went out, if known) or from the last successful resend.
 */
function useResendConfirmation(sentAt: number | null) {
  const [lastSentAt, setLastSentAt] = useState(sentAt);
  const [now, setNow] = useState(sentAt ?? 0);

  const [state, formAction] = useActionState<FormState, FormData>(async (previous, formData) => {
    const result = await resendConfirmation(previous, formData);
    if (result.ok) {
      const time = Date.now();
      setLastSentAt(time);
      setNow(time);
    }
    return result;
  }, null);

  useEffect(() => {
    if (lastSentAt === null) return;
    const ends = lastSentAt + RESEND_COOLDOWN_SECONDS * 1000;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= ends) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lastSentAt]);

  const secondsLeft =
    lastSentAt === null
      ? 0
      : Math.max(0, Math.ceil((lastSentAt + RESEND_COOLDOWN_SECONDS * 1000 - now) / 1000));

  return { state, formAction, secondsLeft };
}

function buttonLabel(secondsLeft: number, idle: string) {
  return secondsLeft > 0 ? `Resend in ${secondsLeft}s` : idle;
}

type ResendConfirmationButtonProps = {
  email: string;
  /** When the first email was sent, so the cooldown starts at once. */
  sentAt?: number | null;
  className?: string;
};

/** Resends the confirmation email to an address the user has already given. */
export function ResendConfirmationButton({
  email,
  sentAt = null,
  className,
}: ResendConfirmationButtonProps) {
  const { state, formAction, secondsLeft } = useResendConfirmation(sentAt);
  const error = state && !state.ok ? state.error : null;

  return (
    <form action={formAction} className={cn("flex flex-col items-center gap-2", className)}>
      <input type="hidden" name="email" value={email} />
      {state?.ok ? (
        <FormMessage variant="success">We sent a new confirmation link.</FormMessage>
      ) : null}
      {error ? (
        <FormMessage variant="error">
          {error.fieldErrors ? "That email address doesn't look right." : error.message}
        </FormMessage>
      ) : null}
      <p className="text-sm text-muted-foreground">Didn&apos;t get it? Check your spam folder.</p>
      <SubmitButton
        variant="outline"
        className="h-9"
        pendingLabel="Sending…"
        disabled={secondsLeft > 0}
      >
        {buttonLabel(secondsLeft, "Resend confirmation email")}
      </SubmitButton>
    </form>
  );
}

/** Asks for an email address and sends a new confirmation link to it. */
export function ResendConfirmationForm() {
  const { state, formAction, secondsLeft } = useResendConfirmation(null);
  const [email, setEmail] = useState("");
  const error = state && !state.ok ? state.error : null;

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {state?.ok ? (
        <FormMessage variant="success">
          If <span className="font-medium">{email}</span> is waiting to be confirmed, we&apos;ve
          sent a new link. It expires in one hour.
        </FormMessage>
      ) : null}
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
      <SubmitButton className="mt-2 h-9" pendingLabel="Sending link…" disabled={secondsLeft > 0}>
        {buttonLabel(secondsLeft, "Send confirmation link")}
      </SubmitButton>
    </form>
  );
}
