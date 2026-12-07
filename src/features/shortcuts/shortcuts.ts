/**
 * Single-key shortcuts (Gmail style). Ctrl/⌘+K is handled by the command
 * palette itself and always works; these can be turned off in Settings.
 */

export type ShortcutCommand =
  | { type: "palette" }
  | { type: "capture" }
  | { type: "new-note" }
  | { type: "help" }
  | { type: "go"; href: string };

/** "g" then one of these keys goes to a page. */
export const GO_TO: Record<string, { href: string; label: string }> = {
  d: { href: "/dashboard", label: "Dashboard" },
  n: { href: "/notes", label: "Notes" },
  j: { href: "/journal", label: "Journal" },
  b: { href: "/bookmarks", label: "Bookmarks" },
  g: { href: "/graph", label: "Graph" },
  c: { href: "/collections", label: "Collections" },
  t: { href: "/tags", label: "Tags" },
  a: { href: "/archive", label: "Archive" },
};

/** How long "g" waits for the second key. */
export const SEQUENCE_TIMEOUT_MS = 1500;

export type ShortcutHelp = { keys: string[]; description: string };

export const SHORTCUT_HELP: { title: string; items: ShortcutHelp[] }[] = [
  {
    title: "Anywhere",
    items: [
      { keys: ["Ctrl", "K"], description: "Open the command palette (⌘K on a Mac)" },
      { keys: ["/"], description: "Search" },
      { keys: ["C"], description: "Capture an idea" },
      { keys: ["N"], description: "New note" },
      { keys: ["?"], description: "Show keyboard shortcuts" },
    ],
  },
  {
    title: "Go to",
    items: Object.entries(GO_TO).map(([key, target]) => ({
      keys: ["G", key.toUpperCase()],
      description: target.label,
    })),
  },
  {
    title: "In a note",
    items: [
      { keys: ["Ctrl", "S"], description: "Save now" },
      { keys: ["Ctrl", "Enter"], description: "Save a captured idea" },
    ],
  },
];

export type KeyResult = { command: ShortcutCommand | null; pending: boolean };

/**
 * Turns one key press into a command. `pending` is true after "g", while the
 * second key of a "go to" sequence is awaited.
 */
export function resolveKey(key: string, pending: boolean): KeyResult {
  if (pending) {
    const target = GO_TO[key.toLowerCase()];
    return { command: target ? { type: "go", href: target.href } : null, pending: false };
  }
  switch (key) {
    case "/":
      return { command: { type: "palette" }, pending: false };
    case "?":
      return { command: { type: "help" }, pending: false };
    case "c":
    case "C":
      return { command: { type: "capture" }, pending: false };
    case "n":
    case "N":
      return { command: { type: "new-note" }, pending: false };
    case "g":
    case "G":
      return { command: null, pending: true };
    default:
      return { command: null, pending: false };
  }
}

/** True when keys typed into `target` are text, not shortcuts. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) {
    return !["button", "checkbox", "radio", "submit", "reset", "range", "color", "file"].includes(
      target.type,
    );
  }
  return (
    target.closest(
      "[contenteditable='true'], [contenteditable=''], [role='combobox'], [role='textbox']",
    ) !== null
  );
}
