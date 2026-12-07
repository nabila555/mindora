"use client";

import { Check, Plus, X } from "lucide-react";
import { useId, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { addTagByNameAction, addTagToNoteAction, removeTagFromNoteAction } from "../actions";
import type { TagRef } from "../types";

type TagPickerProps = {
  noteId: string;
  tags: TagRef[];
  allTags: TagRef[];
};

type Change = { type: "add"; tag: TagRef } | { type: "remove"; id: string };

function applyChange(tags: TagRef[], change: Change): TagRef[] {
  if (change.type === "remove") return tags.filter((tag) => tag.id !== change.id);
  if (tags.some((tag) => tag.id === change.tag.id)) return tags;
  return [...tags, change.tag].sort((a, b) => a.name.localeCompare(b.name));
}

/** The note's tags, with a searchable picker to add existing tags or create new ones. */
export function TagPicker({ noteId, tags, allTags }: TagPickerProps) {
  const [optimisticTags, changeTags] = useOptimistic(tags, applyChange);
  const [, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const listId = useId();

  const selected = new Set(optimisticTags.map((tag) => tag.id));
  const search = query.trim().replace(/^#+/, "").toLowerCase();
  const matches = allTags.filter((tag) => tag.name.toLowerCase().includes(search));
  const exactMatch = allTags.some((tag) => tag.name.toLowerCase() === search);

  function run(
    change: Change,
    action: () => Promise<{ ok: boolean; error?: { message: string } }>,
  ) {
    startTransition(async () => {
      changeTags(change);
      const result = await action();
      if (!result.ok) toast.error(result.error?.message ?? "The tag couldn't be changed.");
    });
  }

  function toggle(tag: TagRef) {
    if (selected.has(tag.id)) {
      run({ type: "remove", id: tag.id }, () => removeTagFromNoteAction({ noteId, tagId: tag.id }));
    } else {
      run({ type: "add", tag }, () => addTagToNoteAction({ noteId, tagId: tag.id }));
    }
  }

  function createFromQuery() {
    const name = query.trim();
    if (!name) return;
    setQuery("");
    run({ type: "add", tag: { id: `new:${name}`, name: name.replace(/^#+/, "") } }, () =>
      addTagByNameAction({ noteId, name }),
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {optimisticTags.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Tags on this note">
          {optimisticTags.map((tag) => (
            <li key={tag.id}>
              <Badge variant="secondary" className="gap-1 pr-1">
                #{tag.name}
                <button
                  type="button"
                  className="rounded-sm p-0.5 hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  aria-label={`Remove tag ${tag.name}`}
                  onClick={() => toggle(tag)}
                  disabled={tag.id.startsWith("new:")}
                >
                  <X className="size-3" aria-hidden />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">No tags yet.</p>
      )}

      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="w-fit">
            <Plus aria-hidden />
            Add tag
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-2" align="start">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const only = matches.length === 1 ? matches[0] : undefined;
              if (exactMatch || only) {
                const tag = allTags.find((t) => t.name.toLowerCase() === search) ?? only;
                if (tag) toggle(tag);
                setQuery("");
              } else {
                createFromQuery();
              }
            }}
          >
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find or create a tag"
              aria-label="Find or create a tag"
              aria-controls={listId}
              maxLength={50}
              autoFocus
            />
          </form>
          <ul id={listId} className="mt-2 flex max-h-56 flex-col overflow-y-auto" role="list">
            {matches.map((tag) => {
              const isOn = selected.has(tag.id);
              return (
                <li key={tag.id}>
                  <button
                    type="button"
                    onClick={() => toggle(tag)}
                    aria-pressed={isOn}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                  >
                    <Check className={cn("size-4", !isOn && "invisible")} aria-hidden />
                    <span className="truncate">#{tag.name}</span>
                  </button>
                </li>
              );
            })}
            {search && !exactMatch ? (
              <li>
                <button
                  type="button"
                  onClick={createFromQuery}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                >
                  <Plus className="size-4" aria-hidden />
                  <span className="truncate">Create “{query.trim().replace(/^#+/, "")}”</span>
                </button>
              </li>
            ) : null}
            {!search && allTags.length === 0 ? (
              <li className="px-2 py-1.5 text-xs text-muted-foreground">
                Type a name to create your first tag.
              </li>
            ) : null}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}
