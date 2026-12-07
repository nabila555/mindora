"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";

import { deleteCollectionAction } from "../actions";

export function DeleteCollectionButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();

  async function remove() {
    const result = await deleteCollectionAction({ id });
    if (!result.ok) throw new Error(result.error.message);
    toast.success("Collection deleted");
    router.push("/collections");
  }

  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" className="text-destructive hover:text-destructive">
          <Trash2 aria-hidden />
          Delete
        </Button>
      }
      title={`Delete “${name}”?`}
      description="The collection is removed permanently. Its notes are kept and simply leave the collection."
      confirmLabel="Delete collection"
      destructive
      onConfirm={remove}
    />
  );
}
