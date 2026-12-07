"use client";

import { Archive, ArchiveRestore, Pin, PinOff, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { selectClassName } from "@/lib/form-styles";
import { cn } from "@/lib/utils";

import {
  restoreNoteAction,
  setArchivedAction,
  trashNoteAction,
  updateNoteAction,
} from "../actions";
import { KIND_LABELS, listHrefFor, type NoteKind, type TagRef } from "../types";
import { TagPicker } from "./tag-picker";

type NoteDetailsProps = {
  note: {
    id: string;
    kind: NoteKind;
    isPinned: boolean;
    isArchived: boolean;
    collectionId: string | null;
    tags: TagRef[];
  };
  collections: { id: string; name: string }[];
  allTags: TagRef[];
  /** Extra sections, e.g. the bookmark address. */
  children?: React.ReactNode;
  /** Shown below the actions, e.g. created and edited times. */
  footer?: React.ReactNode;
};

type Meta = { kind: NoteKind; isPinned: boolean; collectionId: string | null };

export function NoteDetails({ note, collections, allTags, children, footer }: NoteDetailsProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [meta, setMeta] = useOptimistic<Meta, Partial<Meta>>(
    { kind: note.kind, isPinned: note.isPinned, collectionId: note.collectionId },
    (current, change) => ({ ...current, ...change }),
  );
  const [busy, setBusy] = useState(false);
  const kindId = useId();
  const collectionId = useId();

  function update(change: Partial<Meta>, successMessage?: string) {
    startTransition(async () => {
      setMeta(change);
      const result = await updateNoteAction({ id: note.id, ...change });
      if (!result.ok) toast.error(result.error.message);
      else if (successMessage) toast.success(successMessage);
    });
  }

  const label = KIND_LABELS[note.kind];

  async function moveToTrash() {
    setBusy(true);
    const result = await trashNoteAction(note.id);
    // Always clear: Next keeps this page's state, so coming back to the note
    // (Undo, Back) would otherwise find its buttons still disabled.
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    toast.success(`${label} moved to the trash`, {
      action: {
        label: "Undo",
        onClick: async () => {
          const restored = await restoreNoteAction(note.id);
          if (!restored.ok) toast.error(restored.error.message);
          else router.push(`/notes/${note.id}`);
        },
      },
    });
    router.push(listHrefFor(note));
  }

  async function toggleArchived() {
    setBusy(true);
    const archived = !note.isArchived;
    const result = await setArchivedAction({ id: note.id, archived });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    toast.success(archived ? `${label} archived` : `${label} moved out of the archive`);
    router.refresh();
  }

  const canChangeKind = note.kind === "note" || note.kind === "idea";

  return (
    <aside aria-label="Note details" className="flex flex-col gap-6 text-sm">
      <div className="flex flex-col gap-2">
        <Label htmlFor={kindId}>Type</Label>
        {canChangeKind ? (
          <select
            id={kindId}
            className={selectClassName}
            value={meta.kind}
            onChange={(event) => update({ kind: event.target.value as "note" | "idea" })}
          >
            <option value="note">Note</option>
            <option value="idea">Idea</option>
          </select>
        ) : (
          <p id={kindId} className="text-muted-foreground">
            {KIND_LABELS[note.kind]}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={collectionId}>Collection</Label>
        <select
          id={collectionId}
          className={selectClassName}
          value={meta.collectionId ?? ""}
          onChange={(event) => update({ collectionId: event.target.value || null })}
        >
          <option value="">No collection</option>
          {collections.map((collection) => (
            <option key={collection.id} value={collection.id}>
              {collection.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm leading-none font-medium select-none">Tags</span>
        <TagPicker noteId={note.id} tags={note.tags} allTags={allTags} />
      </div>

      {children}

      <div className="flex flex-col gap-2 border-t pt-4">
        {note.isArchived ? null : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={meta.isPinned}
            className={cn("justify-start", meta.isPinned && "border-brand/40 text-brand")}
            onClick={() =>
              update(
                { isPinned: !meta.isPinned },
                meta.isPinned ? "Unpinned from dashboard" : "Pinned to dashboard",
              )
            }
          >
            {meta.isPinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
            {meta.isPinned ? "Unpin from dashboard" : "Pin to dashboard"}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-start"
          disabled={busy}
          onClick={toggleArchived}
        >
          {note.isArchived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
          {note.isArchived ? "Unarchive" : "Archive"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-start text-destructive hover:text-destructive"
          disabled={busy}
          onClick={moveToTrash}
        >
          <Trash2 aria-hidden />
          Move to trash
        </Button>
      </div>

      {footer}
    </aside>
  );
}
