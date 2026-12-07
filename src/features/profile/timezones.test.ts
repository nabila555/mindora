import { describe, expect, it } from "vitest";

import { initials } from "@/components/layout/user-menu";

import { isSupportedTimeZone, timeZoneOptions } from "./timezones";

describe("time zones", () => {
  it("accepts IANA zones and UTC, rejects anything else", () => {
    expect(isSupportedTimeZone("Europe/London")).toBe(true);
    expect(isSupportedTimeZone("UTC")).toBe(true);
    expect(isSupportedTimeZone("Mars/Olympus")).toBe(false);
    expect(isSupportedTimeZone("")).toBe(false);
  });

  it("lists UTC first and always includes the current zone", () => {
    const options = timeZoneOptions("Etc/GMT+5");
    expect(options[0]).toBe("UTC");
    expect(options).toContain("Etc/GMT+5");
    expect(new Set(options).size).toBe(options.length);
  });
});

describe("initials", () => {
  it.each([
    ["Ada Lovelace", "AL"],
    ["  grace  brewster murray hopper ", "GH"],
    ["plato", "P"],
    ["", "?"],
  ])("%s → %s", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
