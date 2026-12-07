"use client";

import { Link2, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useId, useOptimistic, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { KIND_ICONS } from "@/features/notes/kind-icons";

import { linkNotesAction, searchLinkTargetsAction, unlinkNotesAction } from "../actions";
import { LINK_SEARCH_MAX } from "../schemas";
import type { LinkedNote } from "../types";

type Change = { type: "add"; note: LinkedNote } | { type: "remove"; id: string };

function applyChange(links: LinkedNote[], change: Change): LinkedNote[] {
  if (change.type === "remove") return links.filter((note) => note.id !== change.id);
  if (links.some((note) => note.id === change.note.id)) return links;
  return [...links, change.note].sort((a, b) => a.title.localeCompare(b.title));
}

const SEARCH_DELAY = 200;

/** Notes linked to this one, with a search to link more. Works without the graph. */
export function NoteLinks({ noteId, links }: { noteId: string; links: LinkedNote[] }) {
  const [optimisticLinks, changeLinks] = useOptimistic(links, applyChange);
  const [, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LinkedNote[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRequest = useRef(0);

  function search(value: string) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const request = ++latestRequest.current;
      const result = await searchLinkTargetsAction({ noteId, query: value });
      if (request !== latestRequest.current) return;
      if (result.ok) {
        setResults(result.data);
        setSearchError(null);
      } else {
        setSearchError(result.error.message);
      }
    }, SEARCH_DELAY);
  }

  function link(note: LinkedNote) {
    setOpen(false);
    startTransition(async () => {
      changeLinks({ type: "add", note });
      const result = await linkNotesAction({ sourceId: noteId, targetId: note.id });
      if (!result.ok) toast.error(result.error.message);
    });
  }

  function unlink(note: LinkedNote) {
    startTransition(async () => {
      changeLinks({ type: "remove", id: note.id });
      const result = await unlinkNotesAction({ sourceId: noteId, targetId: note.id });
      if (!result.ok) toast.error(result.error.message);
    });
  }

  const linkedIds = new Set(optimisticLinks.map((note) => note.id));
  const candidates = results?.filter((note) => !linkedIds.has(note.id)) ?? null;

  return (
    <div className="flex flex-col gap-2">
      {optimisticLinks.length > 0 ? (
        <ul className="flex flex-col gap-1" aria-label="Linked notes">
          {optimisticLinks.map((note) => {
            const Icon = KIND_ICONS[note.kind];
            return (
              <li key={note.id} className="group flex items-center gap-1">
                <Link
                  href={`/notes/${note.id}`}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate">{note.title}</span>
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Unlink “${note.title}”`}
                  onClick={() => unlink(note)}
                >
                  <X aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">Not linked to other notes yet.</p>
      )}

      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setQuery("");
          if (next) {
            setResults(null);
            search("");
          }
        }}
      >
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="w-fit">
            <Link2 aria-hidden />
            Link a note
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-2" align="start">
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              search(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                const only = candidates?.length === 1 ? candidates[0] : undefined;
                if (only) link(only);
              }
            }}
            placeholder="Search notes by title"
            aria-label="Search notes to link"
            aria-controls={listId}
            maxLength={LINK_SEARCH_MAX}
            autoFocus
          />
          <ul id={listId} className="mt-2 flex max-h-64 flex-col overflow-y-auto" role="list">
            {searchError ? (
              <li className="px-2 py-1.5 text-xs font-medium text-destructive" role="alert">
                {searchError}
              </li>
            ) : candidates === null ? (
              <li className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                Searching…
              </li>
            ) : candidates.length === 0 ? (
              <li className="px-2 py-1.5 text-xs text-muted-foreground">
                {query.trim() ? "No matching notes." : "No other notes to link yet."}
              </li>
            ) : (
              candidates.map((note) => {
                const Icon = KIND_ICONS[note.kind];
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      onClick={() => link(note)}
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                    >
                      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="truncate">{note.title}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}
