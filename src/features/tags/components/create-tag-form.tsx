"use client";

import { Plus } from "lucide-react";
import { useActionState, useId, useState } from "react";
import { toast } from "sonner";

import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/action-result";
import { cn } from "@/lib/utils";

import { createTagAction } from "../actions";
import { TAG_NAME_MAX } from "../schemas";

export function CreateTagForm() {
  const [name, setName] = useState("");
  const inputId = useId();
  const [state, formAction] = useActionState<FormState<{ id: string; name: string }>, FormData>(
    async (previous, formData) => {
      const result = await createTagAction(previous, formData);
      if (result.ok) {
        setName("");
        toast.success(`Tag #${result.data.name} created`);
      } else if (!result.error.fieldErrors) {
        toast.error(result.error.message);
      }
      return result;
    },
    null,
  );
  const fieldError = state && !state.ok ? state.error.fieldErrors?.name?.[0] : undefined;

  return (
    <form action={formAction} className="flex flex-col gap-2" noValidate>
      <label htmlFor={inputId} className="text-sm font-medium">
        New tag
      </label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. reading"
          maxLength={TAG_NAME_MAX}
          className="h-9 max-w-xs"
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? `${inputId}-error` : undefined}
        />
        <SubmitButton className="h-9" pendingLabel="Adding…" disabled={!name.trim()}>
          <Plus aria-hidden />
          Add tag
        </SubmitButton>
      </div>
      <p
        id={`${inputId}-error`}
        className={cn("text-xs font-medium text-destructive", !fieldError && "sr-only")}
      >
        {fieldError}
      </p>
    </form>
  );
}
