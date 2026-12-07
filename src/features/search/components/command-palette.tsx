"use client";

import { BookOpen, FilePlus, Keyboard, Lightbulb, Loader2, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { allNavItems } from "@/config/navigation";
import { createNoteAction, listRecentNotesAction, type RecentNote } from "@/features/notes/actions";
import { KIND_ICONS } from "@/features/notes/kind-icons";
import { displayTitle } from "@/features/notes/types";
import { emitAppEvent, useAppEvent } from "@/lib/app-events";

import { searchNotesAction } from "../actions";
import { plainSnippet } from "../highlight";
import { SEARCH_PALETTE_LIMIT } from "../schemas";
import type { SearchResult } from "../types";

/** Wait this long after the last keystroke before asking the server. */
const SEARCH_DELAY_MS = 150;

type Remote = { query: string; results: SearchResult[]; error: string | null };

function matches(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.toLowerCase());
}

/** Searches notes as the user types; ignores answers to queries that are no longer current. */
function useRemoteSearch(query: string): { remote: Remote | null; loading: boolean } {
  const [remote, setRemote] = useState<Remote | null>(null);
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      const result = await searchNotesAction({ query: trimmed, limit: SEARCH_PALETTE_LIMIT });
      if (!current) return;
      setRemote(
        result.ok
          ? { query: trimmed, results: result.data, error: null }
          : { query: trimmed, results: [], error: result.error.message },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [trimmed]);

  const fresh = remote?.query === trimmed ? remote : null;
  return { remote: trimmed ? fresh : null, loading: trimmed !== "" && !fresh };
}

/** Ctrl/⌘+K: jump to any page or note, or start something new. */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, startCreating] = useTransition();
  const { remote, loading } = useRemoteSearch(open ? query : "");
  const [recent, setRecent] = useState<RecentNote[]>([]);

  // Refresh "Recently viewed" each time the palette opens.
  useEffect(() => {
    if (!open) return;
    let current = true;
    void listRecentNotesAction().then((result) => {
      if (current && result.ok) setRecent(result.data);
    });
    return () => {
      current = false;
    };
  }, [open]);

  useAppEvent("open-palette", () => setOpen(true));

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setQuery("");
  }

  /** Closes the palette, then runs the command. */
  function run(command: () => void) {
    changeOpen(false);
    command();
  }

  function newNote() {
    startCreating(async () => {
      const result = await createNoteAction(null, new FormData());
      // On success the action redirects to the new note.
      if (result && !result.ok) toast.error(result.error.message);
    });
  }

  const trimmed = query.trim();
  const pages = allNavItems.filter((item) => !trimmed || matches(item.title, trimmed));
  const actions = [
    {
      id: "new-note",
      label: "New note",
      icon: FilePlus,
      shortcut: "N",
      run: newNote,
    },
    {
      id: "capture",
      label: "Capture an idea",
      icon: Lightbulb,
      shortcut: "C",
      run: () => emitAppEvent("open-capture"),
    },
    {
      id: "journal",
      label: "Write in today’s journal",
      icon: BookOpen,
      shortcut: "G J",
      run: () => router.push("/journal"),
    },
    {
      id: "shortcuts",
      label: "Keyboard shortcuts",
      icon: Keyboard,
      shortcut: "?",
      run: () => emitAppEvent("open-shortcuts"),
    },
  ].filter((action) => !trimmed || matches(action.label, trimmed));

  return (
    <CommandDialog
      open={open}
      onOpenChange={changeOpen}
      title="Command palette"
      description="Search your notes, jump to a page, or start something new."
    >
      {/* Results come from the server, so cmdk's own filtering is off. */}
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Search notes or type a command…"
          value={query}
          onValueChange={setQuery}
          aria-label="Search notes or type a command"
        />
        <CommandList>
          {!trimmed && recent.length > 0 ? (
            <CommandGroup heading="Recently viewed">
              {recent.map((note) => {
                const Icon = KIND_ICONS[note.kind];
                return (
                  <CommandItem
                    key={note.id}
                    value={`recent-${note.id}`}
                    onSelect={() => run(() => router.push(`/notes/${note.id}`))}
                  >
                    <Icon aria-hidden />
                    <span className="truncate">{note.title}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          ) : null}

          {trimmed ? (
            <CommandGroup heading="Notes">
              <div role="status" className="empty:hidden">
                {loading ? (
                  <p className="flex items-center gap-2 px-2 py-1.5 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Searching…
                  </p>
                ) : remote?.error ? (
                  <p className="px-2 py-1.5 text-sm text-destructive">{remote.error}</p>
                ) : remote?.results.length === 0 ? (
                  <p className="px-2 py-1.5 text-sm text-muted-foreground">
                    No notes match “{trimmed}”.
                  </p>
                ) : null}
              </div>
              {remote?.results.map((result) => {
                const Icon = KIND_ICONS[result.kind];
                return (
                  <CommandItem
                    key={result.id}
                    value={`note-${result.id}`}
                    onSelect={() => run(() => router.push(`/notes/${result.id}`))}
                  >
                    <Icon aria-hidden />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{displayTitle(result)}</span>
                      {result.snippet ? (
                        <span className="truncate text-xs text-muted-foreground">
                          {plainSnippet(result.snippet)}
                        </span>
                      ) : null}
                    </span>
                    {result.isArchived ? (
                      <CommandShortcut className="tracking-normal">Archived</CommandShortcut>
                    ) : null}
                  </CommandItem>
                );
              })}
              <CommandItem
                value="search-all"
                onSelect={() => run(() => router.push(`/search?q=${encodeURIComponent(trimmed)}`))}
              >
                <Search aria-hidden />
                <span className="truncate">See all results for “{trimmed}”</span>
              </CommandItem>
            </CommandGroup>
          ) : null}

          {actions.length > 0 ? (
            <>
              {trimmed || recent.length > 0 ? <CommandSeparator /> : null}
              <CommandGroup heading="Actions">
                {actions.map((action) => (
                  <CommandItem
                    key={action.id}
                    value={`action-${action.id}`}
                    disabled={action.id === "new-note" && creating}
                    onSelect={() => run(action.run)}
                  >
                    <action.icon aria-hidden />
                    {action.label}
                    <CommandShortcut>{action.shortcut}</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          ) : null}

          {pages.length > 0 ? (
            <>
              <CommandSeparator />
              <CommandGroup heading="Go to">
                {pages.map((item) => (
                  <CommandItem
                    key={item.href}
                    value={`page-${item.href}`}
                    onSelect={() => run(() => router.push(item.href))}
                  >
                    <item.icon aria-hidden />
                    {item.title}
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          ) : null}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
