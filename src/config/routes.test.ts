import { describe, expect, it } from "vitest";

import { allNavItems } from "./navigation";
import {
  decideRoute,
  isGuestOnlyPath,
  isProtectedPath,
  LOGIN_PATH,
  safeRedirectPath,
} from "./routes";

describe("safeRedirectPath", () => {
  it.each([
    ["/notes", "/notes"],
    ["/notes/abc?view=edit#top", "/notes/abc?view=edit#top"],
    ["/dashboard", "/dashboard"],
  ])("keeps same-site path %s", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "notes",
    "//evil.example",
    "/\\evil.example",
    "https://evil.example/notes",
    "javascript:alert(1)",
  ])("falls back for unsafe value %s", (input) => {
    expect(safeRedirectPath(input)).toBe("/dashboard");
    expect(safeRedirectPath(input, "/profile")).toBe("/profile");
  });
});

describe("route groups", () => {
  it("protects every app navigation item", () => {
    for (const item of allNavItems) expect(isProtectedPath(item.href), item.href).toBe(true);
  });

  it("protects sub-routes but not look-alike paths or public pages", () => {
    expect(isProtectedPath("/notes/123")).toBe(true);
    expect(isProtectedPath("/notesxyz")).toBe(false);
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath(LOGIN_PATH)).toBe(false);
    expect(isProtectedPath("/auth/confirm")).toBe(false);
  });

  it("marks only the sign-in pages as guest-only", () => {
    expect(isGuestOnlyPath("/login")).toBe(true);
    expect(isGuestOnlyPath("/signup")).toBe(true);
    expect(isGuestOnlyPath("/forgot-password")).toBe(true);
    expect(isGuestOnlyPath("/reset-password")).toBe(false);
  });
});

describe("decideRoute", () => {
  it("sends signed-out visitors to login, remembering where they were going", () => {
    expect(decideRoute("/notes/1", "?q=a", false)).toEqual({
      type: "redirect",
      location: "/login?next=%2Fnotes%2F1%3Fq%3Da",
    });
  });

  it("sends signed-in users away from the sign-in pages", () => {
    expect(decideRoute("/login", "", true)).toEqual({ type: "redirect", location: "/dashboard" });
  });

  it("lets everything else through", () => {
    expect(decideRoute("/", "", false)).toEqual({ type: "next" });
    expect(decideRoute("/login", "", false)).toEqual({ type: "next" });
    expect(decideRoute("/dashboard", "", true)).toEqual({ type: "next" });
    expect(decideRoute("/reset-password", "", true)).toEqual({ type: "next" });
  });
});
