"use client";

import { CircleAlert, CircleCheck, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { SaveStatus } from "../hooks/use-autosave";

const LABELS: Record<SaveStatus, string> = {
  saved: "Saved",
  pending: "Unsaved changes",
  saving: "Saving…",
  error: "Not saved",
};

type SaveIndicatorProps = {
  status: SaveStatus;
  error: string | null;
  onRetry: () => void;
};

/** Shows whether the note's latest changes are stored. Announced politely to screen readers. */
export function SaveIndicator({ status, error, onRetry }: SaveIndicatorProps) {
  return (
    <div className="flex items-center gap-2 text-xs" role="status" aria-live="polite">
      <span
        className={cn(
          "flex items-center gap-1.5",
          status === "error" ? "font-medium text-destructive" : "text-muted-foreground",
        )}
        title={error ?? undefined}
      >
        {status === "saving" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
        {status === "saved" ? <CircleCheck className="size-3.5 text-success" aria-hidden /> : null}
        {status === "error" ? <CircleAlert className="size-3.5" aria-hidden /> : null}
        {LABELS[status]}
        {status === "error" && error ? <span className="sr-only">: {error}</span> : null}
      </span>
      {status === "error" ? (
        <Button type="button" variant="outline" size="xs" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
