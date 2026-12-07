"use client";

import { Lightbulb } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/action-result";
import { useAppEvent } from "@/lib/app-events";
import { cn } from "@/lib/utils";

import { quickCaptureAction } from "../actions";
import { QUICK_CAPTURE_MAX } from "../schemas";

/** The capture form. Mounted only while the dialog is open, so each opening starts fresh. */
function CaptureForm({ onSaved }: { onSaved: (id: string) => void }) {
  const [text, setText] = useState("");
  const [state, formAction] = useActionState<FormState<{ id: string }>, FormData>(
    quickCaptureAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const textId = useId();

  useEffect(() => {
    if (state?.ok) onSaved(state.data.id);
  }, [state, onSaved]);

  const error = state && !state.ok ? state.error : null;
  const fieldError = error?.fieldErrors?.text?.[0];

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Capture an idea</DialogTitle>
        <DialogDescription>
          Write it down now, sort it out later. It goes to your ideas inbox.
        </DialogDescription>
      </DialogHeader>

      {error && !error.fieldErrors ? (
        <FormMessage variant="error">{error.message}</FormMessage>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor={textId} className="sr-only">
          Idea
        </Label>
        <Textarea
          id={textId}
          name="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              formRef.current?.requestSubmit();
            }
          }}
          placeholder="What's on your mind?"
          maxLength={QUICK_CAPTURE_MAX}
          rows={5}
          autoFocus
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={`${textId}-hint`}
        />
        <p
          id={`${textId}-hint`}
          className={cn(
            "text-xs",
            fieldError ? "font-medium text-destructive" : "text-muted-foreground",
          )}
        >
          {fieldError ?? "The first line becomes the title. Ctrl+Enter saves."}
        </p>
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pendingLabel="Saving…" disabled={!text.trim()}>
          Save idea
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}

/** Header button and dialog for saving a thought as an idea without leaving the page. */
export function QuickCapture() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useAppEvent("open-capture", () => setOpen(true));

  const onSaved = useCallback(
    (id: string) => {
      setOpen(false);
      toast.success("Idea captured", {
        action: { label: "Open", onClick: () => router.push(`/notes/${id}`) },
      });
    },
    [router],
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Lightbulb aria-hidden />
          Capture
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        {open ? <CaptureForm onSaved={onSaved} /> : null}
      </DialogContent>
    </Dialog>
  );
}
