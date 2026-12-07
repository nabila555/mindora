"use client";

import { Link2 } from "lucide-react";
import { useActionState, useId, useState } from "react";
import { toast } from "sonner";

import { SubmitButton } from "@/components/forms/submit-button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/action-result";

import { createBookmarkAction, type CreateBookmarkResult } from "../actions";

/** Saves a link. The server fetches the page's title and description. */
export function AddBookmarkForm() {
  const [url, setUrl] = useState("");
  const [state, formAction] = useActionState<FormState<CreateBookmarkResult>, FormData>(
    async (previous, formData) => {
      const result = await createBookmarkAction(previous, formData);
      if (result.ok) {
        setUrl("");
        toast.success(
          result.data.detailsFound
            ? "Bookmark saved"
            : "Bookmark saved. We couldn't read the page's details, so add a title yourself.",
        );
      } else if (!result.error.fieldErrors) {
        toast.error(result.error.message);
      }
      return result;
    },
    null,
  );
  const inputId = useId();

  const fieldError = state && !state.ok ? state.error.fieldErrors?.url?.[0] : undefined;

  return (
    <form action={formAction} className="flex flex-col gap-2" noValidate>
      <label htmlFor={inputId} className="text-sm font-medium">
        Save a link
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Link2
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id={inputId}
            name="url"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="https://example.com/article"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            className="h-9 pl-8"
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={`${inputId}-hint`}
            required
          />
        </div>
        <SubmitButton className="h-9" pendingLabel="Saving…" disabled={!url.trim()}>
          Save bookmark
        </SubmitButton>
      </div>
      <p
        id={`${inputId}-hint`}
        className={
          fieldError ? "text-xs font-medium text-destructive" : "text-xs text-muted-foreground"
        }
      >
        {fieldError ?? "We'll fetch the page's title and description for you."}
      </p>
    </form>
  );
}
