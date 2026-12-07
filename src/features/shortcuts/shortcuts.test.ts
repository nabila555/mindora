import { describe, expect, it } from "vitest";

import { isTypingTarget, resolveKey } from "./shortcuts";

describe("resolveKey", () => {
  it.each([
    ["/", { type: "palette" }],
    ["?", { type: "help" }],
    ["c", { type: "capture" }],
    ["N", { type: "new-note" }],
  ])("%s runs a command", (key, command) => {
    expect(resolveKey(key, false)).toEqual({ command, pending: false });
  });

  it("waits for the second key after g", () => {
    expect(resolveKey("g", false)).toEqual({ command: null, pending: true });
    expect(resolveKey("d", true)).toEqual({
      command: { type: "go", href: "/dashboard" },
      pending: false,
    });
    expect(resolveKey("g", true).command).toEqual({ type: "go", href: "/graph" });
    expect(resolveKey("J", true).command).toEqual({ type: "go", href: "/journal" });
  });

  it("ignores unknown keys and drops an unfinished sequence", () => {
    expect(resolveKey("x", false)).toEqual({ command: null, pending: false });
    expect(resolveKey("z", true)).toEqual({ command: null, pending: false });
    expect(resolveKey("Enter", false)).toEqual({ command: null, pending: false });
  });
});

describe("isTypingTarget", () => {
  it("treats text fields and editors as typing", () => {
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const editor = document.createElement("div");
    editor.setAttribute("contenteditable", "true");
    document.body.append(editor);
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(textarea)).toBe(true);
    expect(isTypingTarget(editor)).toBe(true);
    editor.remove();
  });

  it("lets shortcuts through from buttons, checkboxes and the page", () => {
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    expect(isTypingTarget(checkbox)).toBe(false);
    expect(isTypingTarget(document.createElement("button"))).toBe(false);
    expect(isTypingTarget(document.body)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
