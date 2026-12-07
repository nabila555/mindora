"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { createNoteAction } from "@/features/notes/actions";
import { emitAppEvent, useAppEvent } from "@/lib/app-events";

import { useSingleKeyShortcuts } from "../preference";
import {
  isTypingTarget,
  resolveKey,
  SEQUENCE_TIMEOUT_MS,
  SHORTCUT_HELP,
  type ShortcutCommand,
} from "../shortcuts";

/** True while a dialog (palette, capture, confirm…) has the user's attention. */
function modalOpen(): boolean {
  return document.querySelector("[role='dialog'], [role='alertdialog']") !== null;
}

/** Listens for single-key shortcuts and shows the shortcut help dialog. */
export function KeyboardShortcuts() {
  const router = useRouter();
  const [enabled] = useSingleKeyShortcuts();
  const [helpOpen, setHelpOpen] = useState(false);
  const pending = useRef<{ until: number } | null>(null);

  useAppEvent("open-shortcuts", () => setHelpOpen(true));

  useEffect(() => {
    if (!enabled) return;

    function run(command: ShortcutCommand) {
      switch (command.type) {
        case "palette":
          emitAppEvent("open-palette");
          break;
        case "capture":
          emitAppEvent("open-capture");
          break;
        case "help":
          setHelpOpen(true);
          break;
        case "go":
          router.push(command.href);
          break;
        case "new-note":
          void createNoteAction(null, new FormData()).then((result) => {
            // On success the action redirects to the new note.
            if (result && !result.ok) toast.error(result.error.message);
          });
          break;
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target) || modalOpen()) {
        pending.current = null;
        return;
      }

      const waiting = pending.current !== null && Date.now() < pending.current.until;
      const result = resolveKey(event.key, waiting);
      pending.current = result.pending ? { until: Date.now() + SEQUENCE_TIMEOUT_MS } : null;
      if (result.command) {
        event.preventDefault();
        run(result.command);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, router]);

  return (
    <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            {enabled
              ? "Single-key shortcuts work anywhere except while you are typing."
              : "Single-key shortcuts are turned off in Settings. Ctrl+K and the editor shortcuts still work."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          {SHORTCUT_HELP.map((section) => (
            <section key={section.title} aria-labelledby={`shortcuts-${section.title}`}>
              <h3
                id={`shortcuts-${section.title}`}
                className="mb-1.5 text-xs font-medium text-muted-foreground"
              >
                {section.title}
              </h3>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
                {section.items.map((item) => (
                  <Fragment key={item.description}>
                    <dt>{item.description}</dt>
                    <dd>
                      <KbdGroup>
                        {item.keys.map((key, index) => (
                          <Kbd key={index}>{key}</Kbd>
                        ))}
                      </KbdGroup>
                    </dd>
                  </Fragment>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
