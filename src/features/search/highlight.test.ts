import { describe, expect, it } from "vitest";

import { plainSnippet, splitHighlights } from "./highlight";

describe("splitHighlights", () => {
  it("splits a snippet into plain and matched parts", () => {
    expect(splitHighlights("Plant \u0001tomatoes\u0002 in \u0001spring\u0002.")).toEqual([
      { text: "Plant ", match: false },
      { text: "tomatoes", match: true },
      { text: " in ", match: false },
      { text: "spring", match: true },
      { text: ".", match: false },
    ]);
  });

  it("keeps markup in the text as text", () => {
    expect(splitHighlights("<b>\u0001x\u0002</b>")).toEqual([
      { text: "<b>", match: false },
      { text: "x", match: true },
      { text: "</b>", match: false },
    ]);
  });

  it("handles empty snippets and snippets without matches", () => {
    expect(splitHighlights("")).toEqual([]);
    expect(splitHighlights("no matches")).toEqual([{ text: "no matches", match: false }]);
  });
});

describe("plainSnippet", () => {
  it("drops the markers", () => {
    expect(plainSnippet("a \u0001b\u0002 c")).toBe("a b c");
  });
});
