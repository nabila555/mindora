import { describe, expect, it } from "vitest";

import { allNavItems, findNavItem, getNavItem, isNavItemActive } from "./navigation";

describe("navigation config", () => {
  it("has unique routes", () => {
    const hrefs = allNavItems.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("matches a route and its sub-routes, not look-alike prefixes", () => {
    expect(isNavItemActive("/notes", "/notes")).toBe(true);
    expect(isNavItemActive("/notes/abc", "/notes")).toBe(true);
    expect(isNavItemActive("/notesxyz", "/notes")).toBe(false);
    expect(isNavItemActive("/", "/notes")).toBe(false);
  });

  it("finds the item for the current path", () => {
    expect(findNavItem("/tags/work")?.title).toBe("Tags");
    expect(findNavItem("/unknown")).toBeUndefined();
  });

  it("throws for an unregistered route", () => {
    expect(getNavItem("/settings").title).toBe("Settings");
    expect(() => getNavItem("/nope")).toThrow(/No navigation item/);
  });
});
