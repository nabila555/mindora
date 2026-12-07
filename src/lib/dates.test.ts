import { describe, expect, it } from "vitest";

import { formatDateTime, formatEdited } from "./dates";

const now = new Date("2026-12-07T15:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

describe("formatEdited", () => {
  it.each([
    [ago(20_000), "Just now"],
    [ago(5 * 60_000), "5 min ago"],
    [ago(3 * 3_600_000), "3 h ago"],
    ["2026-12-06T12:00:00Z", "Yesterday"],
    ["2026-11-20T12:00:00Z", "Nov 20"],
    ["2025-03-04T12:00:00Z", "Mar 4, 2025"],
  ])("%s → %s", (iso, expected) => {
    expect(formatEdited(iso, now, "UTC")).toBe(expected);
  });

  it("decides days in the user's time zone", () => {
    // 02:00 UTC on Dec 7 is 13 hours ago: "today" in UTC, but Dec 6 (yesterday)
    // in Los Angeles, where it is now 07:00 on Dec 7.
    const iso = "2026-12-07T02:00:00Z";
    expect(formatEdited(iso, now, "UTC")).toBe("13 h ago");
    expect(formatEdited(iso, now, "America/Los_Angeles")).toBe("Yesterday");
  });
});

describe("formatDateTime", () => {
  it("formats in the given time zone", () => {
    expect(formatDateTime("2026-12-07T15:00:00Z", "Asia/Tokyo")).toBe("Dec 8, 2026, 12:00 AM");
  });
});
