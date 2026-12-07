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

/** Today's date ("2026-12-07") in the user's time zone. */
export function todayIn(timeZone: string, now: Date): string {
  return dayKey(now, timeZone);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date written as YYYY-MM-DD ("2026-02-30" is not). */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** The date `days` after (or before) an ISO date. */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** A journal date in words: "Monday, December 7, 2026". Dates have no time zone. */
export function formatJournalDate(isoDate: string, style: "long" | "short" = "long"): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    ...(style === "long"
      ? { weekday: "long", month: "long", day: "numeric", year: "numeric" }
      : { weekday: "short", month: "short", day: "numeric" }),
  }).format(new Date(`${isoDate}T00:00:00Z`));
}
