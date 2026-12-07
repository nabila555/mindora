import { describe, expect, it } from "vitest";

import {
  addDays,
  formatDateTime,
  formatEdited,
  formatJournalDate,
  isIsoDate,
  todayIn,
} from "./dates";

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

describe("todayIn", () => {
  it("is the calendar day in the user's time zone", () => {
    expect(todayIn("UTC", now)).toBe("2026-12-07");
    expect(todayIn("Pacific/Kiritimati", now)).toBe("2026-12-08");
    expect(todayIn("America/Los_Angeles", new Date("2026-12-07T05:00:00Z"))).toBe("2026-12-06");
  });
});

describe("isIsoDate", () => {
  it.each(["2026-12-07", "2024-02-29", "1900-01-01"])("accepts %s", (value) => {
    expect(isIsoDate(value)).toBe(true);
  });

  it.each(["2026-02-29", "2026-13-01", "2026-12-7", "07-12-2026", "2026-12-07T00:00", "", "x"])(
    "rejects %j",
    (value) => {
      expect(isIsoDate(value)).toBe(false);
    },
  );
});

describe("addDays", () => {
  it("moves across months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addDays("2026-12-07", 0)).toBe("2026-12-07");
  });
});

describe("formatJournalDate", () => {
  it("writes the day out without shifting it by time zone", () => {
    expect(formatJournalDate("2026-12-07")).toBe("Monday, December 7, 2026");
    expect(formatJournalDate("2026-12-07", "short")).toBe("Mon, Dec 7");
  });
});
