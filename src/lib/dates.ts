const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function dayKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * A short "last edited" label in the user's time zone: "Just now", "5 min ago",
 * "3 h ago", "Yesterday", "Mar 4", or "Mar 4, 2025" for other years.
 */
export function formatEdited(iso: string, now: Date, timeZone = "UTC"): string {
  const date = new Date(iso);
  const elapsed = now.getTime() - date.getTime();

  if (elapsed < MINUTE) return "Just now";
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)} min ago`;

  const today = dayKey(now, timeZone);
  const day = dayKey(date, timeZone);
  if (day === today && elapsed < 24 * HOUR) return `${Math.floor(elapsed / HOUR)} h ago`;

  const yesterday = dayKey(new Date(now.getTime() - 24 * HOUR), timeZone);
  if (day === yesterday) return "Yesterday";

  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

/** A full date and time for tooltips and details, in the user's time zone. */
export function formatDateTime(iso: string, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
