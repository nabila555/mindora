"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";

import { deleteNoteForeverAction, emptyTrashAction, restoreNoteAction } from "../actions";
import { KIND_ICONS } from "../kind-icons";
import { KIND_LABELS, type NoteKind } from "../types";

export type TrashItem = {
  id: string;
  kind: NoteKind;
  title: string;
  /** "Deleted 3 days ago", formatted on the server in the user's time zone. */
  deletedLabel: string;
  deletedTitle: string;
};

/** Notes in the trash, each with Restore and Delete forever. */
export function TrashList({ items }: { items: TrashItem[] }) {
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function restore(item: TrashItem) {
    setPendingId(item.id);
    const result = await restoreNoteAction(item.id);
    setPendingId(null);
    if (!result.ok) toast.error(result.error.message);
    else toast.success(`Restored “${item.title}”`);
  }

  async function deleteForever(item: TrashItem) {
    const result = await deleteNoteForeverAction(item.id);
    if (!result.ok) throw new Error(result.error.message);
    toast.success(`Deleted “${item.title}” for good`);
  }

  return (
    <ul aria-label="Trash" className="flex flex-col divide-y rounded-xl border bg-card">
      {items.map((item) => {
        const Icon = KIND_ICONS[item.kind];
        return (
          <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Icon className="size-3.5" aria-hidden />
              <span className="sr-only">{KIND_LABELS[item.kind]}: </span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium">{item.title}</span>
              <span className="text-xs text-muted-foreground" title={item.deletedTitle}>
                {item.deletedLabel}
              </span>
            </span>
            <span className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pendingId === item.id}
                aria-label={`Restore ${item.title}`}
                onClick={() => restore(item)}
              >
                <RotateCcw aria-hidden />
                Restore
              </Button>
              <ConfirmDialog
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    aria-label={`Delete ${item.title} forever`}
                  >
                    <Trash2 aria-hidden />
                    Delete forever
                  </Button>
                }
                title={`Delete “${item.title}” forever?`}
                description="It will be removed permanently, together with its tags and links. This can't be undone."
                confirmLabel="Delete forever"
                destructive
                onConfirm={() => deleteForever(item)}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function EmptyTrashButton() {
  async function empty() {
    const result = await emptyTrashAction();
    if (!result.ok) throw new Error(result.error.message);
    toast.success(
      result.data.count === 1
        ? "Deleted 1 item for good"
        : `Deleted ${result.data.count} items for good`,
    );
  }

  return (
    <ConfirmDialog
      trigger={
        <Button type="button" variant="outline" className="text-destructive hover:text-destructive">
          <Trash2 aria-hidden />
          Empty trash
        </Button>
      }
      title="Empty the trash?"
      description="Everything in the trash will be deleted permanently, together with its tags and links. This can't be undone."
      confirmLabel="Empty trash"
      destructive
      onConfirm={empty}
    />
  );
}
