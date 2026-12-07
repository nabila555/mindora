"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Label } from "@/components/ui/label";
import type { FormState } from "@/lib/action-result";
import { cn } from "@/lib/utils";

import { updateProfileAction } from "../actions";

type ProfileFormProps = {
  displayName: string;
  timezone: string;
  email: string;
  timeZones: string[];
};

export function ProfileForm({ displayName, timezone, email, timeZones }: ProfileFormProps) {
  const [state, formAction] = useActionState<FormState, FormData>(updateProfileAction, null);
  const [name, setName] = useState(displayName);
  const [zone, setZone] = useState(timezone);
  const timezoneId = useId();

  useEffect(() => {
    if (state?.ok) toast.success("Profile saved");
  }, [state]);

  const error = state && !state.ok ? state.error : null;
  const timezoneError = error?.fieldErrors?.timezone?.[0];
  const unchanged = name.trim() === displayName && zone === timezone;

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {error && !error.fieldErrors ? (
        <FormMessage variant="error">{error.message}</FormMessage>
      ) : null}

      <FormField
        label="Name"
        name="displayName"
        autoComplete="name"
        required
        maxLength={80}
        value={name}
        onChange={(event) => setName(event.target.value)}
        errors={error?.fieldErrors?.displayName}
      />

      <FormField
        label="Email"
        name="email"
        type="email"
        value={email}
        readOnly
        disabled
        hint="Your sign-in email. It can't be changed yet."
      />

      <div className="flex flex-col gap-2">
        <Label htmlFor={timezoneId}>Time zone</Label>
        <select
          id={timezoneId}
          name="timezone"
          value={zone}
          onChange={(event) => setZone(event.target.value)}
          aria-invalid={timezoneError ? true : undefined}
          aria-describedby={`${timezoneId}-hint`}
          className={cn(
            "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30",
          )}
        >
          {timeZones.map((option) => (
            <option key={option} value={option}>
              {option.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <p
          id={`${timezoneId}-hint`}
          className={cn(
            "text-xs",
            timezoneError ? "font-medium text-destructive" : "text-muted-foreground",
          )}
        >
          {timezoneError ?? "Used to decide which day your journal entries belong to."}
        </p>
      </div>

      <div className="flex justify-end">
        <SubmitButton className="h-9" pendingLabel="Saving…" disabled={unchanged}>
          Save changes
        </SubmitButton>
      </div>
    </form>
  );
}
