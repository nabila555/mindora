"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { deleteTagAction, renameTagAction } from "../actions";
import { TAG_NAME_MAX } from "../schemas";

type TagRowProps = { id: string; name: string; noteCount: number };

export function TagRow({ id, name, noteCount }: TagRowProps) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputId = useId();

  function rename(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await renameTagAction({ id, name: value });
      if (!result.ok) {
        setError(result.error.fieldErrors?.name?.[0] ?? result.error.message);
        return;
      }
      setError(null);
      setEditing(false);
      toast.success("Tag renamed");
    });
  }

  async function remove() {
    const result = await deleteTagAction({ id });
    if (!result.ok) throw new Error(result.error.message);
    toast.success(`Tag #${name} deleted`);
  }

  const usage = noteCount === 1 ? "1 note" : `${noteCount} notes`;

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      {editing ? (
        <form onSubmit={rename} className="flex flex-1 flex-col gap-1.5" noValidate>
          <label htmlFor={inputId} className="sr-only">
            New name for #{name}
          </label>
          <div className="flex flex-wrap gap-2">
            <Input
              id={inputId}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              maxLength={TAG_NAME_MAX}
              className="h-8 max-w-xs"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${inputId}-error` : undefined}
              autoFocus
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setEditing(false);
                  setValue(name);
                  setError(null);
                }
              }}
            />
            <Button type="submit" size="sm" disabled={pending || !value.trim()}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setValue(name);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
          {error ? (
            <p id={`${inputId}-error`} className="text-xs font-medium text-destructive">
              {error}
            </p>
          ) : null}
        </form>
      ) : (
        <>
          <Link
            href={`/notes?tag=${id}`}
            className="min-w-0 flex-1 truncate rounded-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Show notes tagged #${name}`}
          >
            #{name}
          </Link>
          <span className="text-sm text-muted-foreground">{usage}</span>
          <div className="flex gap-1">
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={`Rename #${name}`}
              onClick={() => setEditing(true)}
            >
              <Pencil aria-hidden />
            </Button>
            <ConfirmDialog
              trigger={
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Delete #${name}`}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 aria-hidden />
                </Button>
              }
              title={`Delete #${name}?`}
              description={`The tag is removed from ${usage}. The notes themselves are kept.`}
              confirmLabel="Delete tag"
              destructive
              onConfirm={remove}
            />
          </div>
        </>
      )}
    </li>
  );
}
