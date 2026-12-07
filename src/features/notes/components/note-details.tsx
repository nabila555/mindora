"use client";

import { Pin, PinOff, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { selectClassName } from "@/lib/form-styles";
import { cn } from "@/lib/utils";

import { deleteNoteAction, updateNoteAction } from "../actions";
import { KIND_LABELS, type NoteKind, type TagRef } from "../types";
import { TagPicker } from "./tag-picker";

type NoteDetailsProps = {
  note: {
    id: string;
    kind: NoteKind;
    isPinned: boolean;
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

  async function remove() {
    const result = await deleteNoteAction(note.id);
    if (!result.ok) throw new Error(result.error.message);
    toast.success(`${KIND_LABELS[note.kind]} deleted`);
    router.push(note.kind === "bookmark" ? "/bookmarks" : "/notes");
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
        <ConfirmDialog
          trigger={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-destructive hover:text-destructive"
            >
              <Trash2 aria-hidden />
              Delete
            </Button>
          }
          title={`Delete this ${KIND_LABELS[note.kind].toLowerCase()}?`}
          description="It will be removed permanently, together with its tags and links. This can't be undone."
          confirmLabel="Delete"
          destructive
          onConfirm={remove}
        />
      </div>

      {footer}
    </aside>
  );
}
