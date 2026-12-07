"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/forms/form-field";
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

import { createCollectionAction, updateCollectionAction } from "../actions";
import { COLLECTION_DESCRIPTION_MAX, COLLECTION_NAME_MAX } from "../schemas";

type Existing = { id: string; name: string; description: string | null };

function CollectionForm({ collection, onDone }: { collection?: Existing; onDone: () => void }) {
  const [name, setName] = useState(collection?.name ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [state, formAction] = useActionState<FormState<{ id: string }>, FormData>(
    async (previous, formData) => {
      const action = collection ? updateCollectionAction : createCollectionAction;
      const result = await action(previous, formData);
      if (result.ok) {
        toast.success(collection ? "Collection saved" : "Collection created");
        onDone();
      }
      return result;
    },
    null,
  );
  const error = state && !state.ok ? state.error : null;

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>{collection ? "Edit collection" : "New collection"}</DialogTitle>
        <DialogDescription>
          Collections group related notes, ideas and bookmarks. A note can be in one collection.
        </DialogDescription>
      </DialogHeader>
      {error && !error.fieldErrors ? (
        <FormMessage variant="error">{error.message}</FormMessage>
      ) : null}
      {collection ? <input type="hidden" name="id" value={collection.id} /> : null}
      <FormField
        label="Name"
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={COLLECTION_NAME_MAX}
        required
        autoFocus
        errors={error?.fieldErrors?.name}
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="collection-description">
          Description <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="collection-description"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={COLLECTION_DESCRIPTION_MAX}
          rows={3}
          aria-invalid={error?.fieldErrors?.description ? true : undefined}
        />
        {error?.fieldErrors?.description ? (
          <p className="text-xs font-medium text-destructive">{error.fieldErrors.description[0]}</p>
        ) : null}
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pendingLabel="Saving…" disabled={!name.trim()}>
          {collection ? "Save" : "Create collection"}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}

type CollectionDialogProps = {
  /** Omit to create a new collection. */
  collection?: Existing;
  trigger: React.ReactNode;
};

export function CollectionDialog({ collection, trigger }: CollectionDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        {open ? (
          <CollectionForm {...(collection ? { collection } : {})} onDone={() => setOpen(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
