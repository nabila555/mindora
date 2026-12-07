import { describe, expect, it } from "vitest";

import { mediaState } from "../../tests/utils/media";

import {
  THEME_STORAGE_KEY,
  applyTheme,
  isThemePreference,
  parseThemePreference,
  resolveTheme,
  themeInitScript,
} from "./theme";

describe("theme preferences", () => {
  it("recognises only valid preferences", () => {
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("dark")).toBe(true);
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("blue")).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  it("falls back to system for unknown stored values", () => {
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("garbage")).toBe("system");
    expect(parseThemePreference(null)).toBe("system");
  });

  it("resolves system against the OS setting", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("applies the dark class and color-scheme to the root element", () => {
    const root = document.documentElement;
    applyTheme(root, "dark");
    expect(root).toHaveClass("dark");
    expect(root.style.colorScheme).toBe("dark");
    applyTheme(root, "light");
    expect(root).not.toHaveClass("dark");
    expect(root.style.colorScheme).toBe("light");
  });
});

describe("themeInitScript", () => {
  const run = () => new Function(themeInitScript)();

  it("applies a stored dark preference before React loads", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    run();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("follows the OS when no preference is stored", () => {
    mediaState.prefersDark = true;
    run();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("ignores invalid stored values", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "<script>");
    run();
    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("light");
  });
});
