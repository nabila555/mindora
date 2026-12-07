"use client";

import { Plus } from "lucide-react";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/action-result";

import { createNoteAction } from "../actions";

type NewNoteButtonProps = {
  kind?: "note" | "idea";
  collectionId?: string;
  label?: string;
  variant?: "default" | "outline";
};

/** Creates an empty note and opens it in the editor. */
export function NewNoteButton({
  kind = "note",
  collectionId,
  label = "New note",
  variant = "default",
}: NewNoteButtonProps) {
  const [state, formAction] = useActionState<FormState, FormData>(createNoteAction, null);

  useEffect(() => {
    if (state && !state.ok) toast.error(state.error.message);
  }, [state]);

  return (
    <form action={formAction}>
      <input type="hidden" name="kind" value={kind} />
      {collectionId ? <input type="hidden" name="collectionId" value={collectionId} /> : null}
      <SubmitButton variant={variant} pendingLabel="Creating…">
        <Plus aria-hidden />
        {label}
      </SubmitButton>
    </form>
  );
}
