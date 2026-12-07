import { describe, expect, it } from "vitest";

import { docToPlainText, EMPTY_DOC, parseEditorDoc, textToDoc, titleFromText } from "./content";

const doc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Plan" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Read " },
        {
          type: "text",
          text: "the docs",
          marks: [{ type: "link", attrs: { href: "https://example.com" } }],
        },
        { type: "hardBreak" },
        { type: "text", text: "then build" },
      ],
    },
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }],
        },
        {
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: "two" }] }],
        },
      ],
    },
  ],
};

describe("parseEditorDoc", () => {
  it("accepts a valid document", () => {
    expect(parseEditorDoc(doc)?.type).toBe("doc");
    expect(parseEditorDoc(EMPTY_DOC)).not.toBeNull();
    // The database's column default.
    expect(parseEditorDoc({ type: "doc", content: [] })).toEqual(EMPTY_DOC);
  });

  it.each([
    ["not an object", "hello"],
    ["null", null],
    ["a non-doc root", { type: "paragraph" }],
    ["an unknown node", { type: "doc", content: [{ type: "script", text: "x" }] }],
    ["invalid nesting", { type: "doc", content: [{ type: "text", text: "bare" }] }],
    [
      "a javascript: link",
      {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "x",
                marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
              },
            ],
          },
        ],
      },
    ],
  ])("rejects %s", (_label, value) => {
    expect(parseEditorDoc(value)).toBeNull();
  });

  it("rejects documents over the size limit", () => {
    const huge = textToDoc("x".repeat(1_100_000));
    expect(parseEditorDoc(huge)).toBeNull();
  });
});

describe("docToPlainText", () => {
  it("joins blocks with newlines and keeps line breaks", () => {
    expect(docToPlainText(doc)).toBe("Plan\nRead the docs\nthen build\none\ntwo");
  });

  it("is empty for an empty document", () => {
    expect(docToPlainText(EMPTY_DOC)).toBe("");
  });
});

describe("textToDoc", () => {
  it("makes one paragraph per line, collapsing repeated blank lines", () => {
    const result = textToDoc("first\n\n\n\nsecond  ");
    expect(result.content).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "first" }] },
      { type: "paragraph" },
      { type: "paragraph", content: [{ type: "text", text: "second" }] },
    ]);
    expect(parseEditorDoc(result)).not.toBeNull();
    expect(docToPlainText(result)).toBe("first\nsecond");
  });
});

describe("titleFromText", () => {
  it("uses the first line", () => {
    expect(titleFromText("  Buy milk\nand eggs")).toBe("Buy milk");
  });

  it("shortens long lines at a word boundary", () => {
    const title = titleFromText("word ".repeat(40), 30);
    expect(title.length).toBeLessThanOrEqual(30);
    expect(title.endsWith("word…")).toBe(true);
  });
});
