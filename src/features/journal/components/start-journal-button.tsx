"use client";

import { PenLine } from "lucide-react";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/action-result";

import { startJournalEntryAction } from "../actions";

/** Creates the journal page for `date` and opens it. */
export function StartJournalButton({
  date,
  label = "Start writing",
}: {
  date: string;
  label?: string;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(startJournalEntryAction, null);

  useEffect(() => {
    if (state && !state.ok) toast.error(state.error.message);
  }, [state]);

  return (
    <form action={formAction}>
      <input type="hidden" name="date" value={date} />
      <SubmitButton pendingLabel="Opening…">
        <PenLine aria-hidden />
        {label}
      </SubmitButton>
    </form>
  );
}
