import { getSchema, type JSONContent } from "@tiptap/core";
import { Node as ProseMirrorNode } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";

/**
 * The editor's document model, shared by the browser editor and server-side
 * validation. Plain module (no "use client"), so the server gets real values.
 */

const SAFE_LINK = /^(https?:\/\/|mailto:)/i;

export const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
      // Only web and mail links, never javascript: or data: URLs.
      isAllowedUri: (url, { defaultValidate }) => SAFE_LINK.test(url) && defaultValidate(url),
      HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
    },
  }),
];

export type EditorDoc = JSONContent & { type: "doc" };

export const EMPTY_DOC: EditorDoc = { type: "doc", content: [{ type: "paragraph" }] };

/** Largest stored document, as serialised JSON. */
export const MAX_DOC_BYTES = 1_000_000;

let cachedSchema: ReturnType<typeof getSchema> | undefined;
function editorSchema() {
  cachedSchema ??= getSchema(editorExtensions);
  return cachedSchema;
}

/**
 * Parses untrusted JSON into a document the editor can render, or returns null.
 * Unknown node types, invalid nesting and unsafe link targets are rejected.
 */
export function parseEditorDoc(value: unknown): EditorDoc | null {
  if (typeof value !== "object" || value === null) return null;
  // The database default (`{"type":"doc","content":[]}`) means an empty note.
  if (
    "type" in value &&
    value.type === "doc" &&
    (!("content" in value) || (Array.isArray(value.content) && value.content.length === 0))
  ) {
    return EMPTY_DOC;
  }
  try {
    if (new TextEncoder().encode(JSON.stringify(value)).length > MAX_DOC_BYTES) return null;
    const node = ProseMirrorNode.fromJSON(editorSchema(), value);
    if (node.type.name !== "doc") return null;
    node.check();
    let safe = true;
    node.descendants((child) => {
      for (const mark of child.marks) {
        const href: unknown = mark.attrs.href;
        if (mark.type.name === "link" && (typeof href !== "string" || !SAFE_LINK.test(href))) {
          safe = false;
        }
      }
      return safe;
    });
    return safe ? (node.toJSON() as EditorDoc) : null;
  } catch {
    return null;
  }
}

const BLOCK_SEPARATOR = "\n";

/** Plain text of a document, for search, previews and the stored `content_text`. */
export function docToPlainText(doc: JSONContent): string {
  const blocks: string[] = [];

  function inline(node: JSONContent): string {
    if (node.type === "text") return node.text ?? "";
    if (node.type === "hardBreak") return "\n";
    return (node.content ?? []).map(inline).join("");
  }

  function walk(node: JSONContent) {
    const children = node.content ?? [];
    const hasBlockChildren = children.some(
      (child) => child.type !== "text" && child.type !== "hardBreak",
    );
    if (node.type !== "doc" && !hasBlockChildren) {
      const text = inline(node).trim();
      if (text) blocks.push(text);
      return;
    }
    children.forEach(walk);
  }

  walk(doc);
  return blocks.join(BLOCK_SEPARATOR);
}

/** A document of plain paragraphs, one per non-empty line. Used by quick capture. */
export function textToDoc(text: string): EditorDoc {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line, index, all) => line !== "" || (index > 0 && all[index - 1] !== ""));
  return {
    type: "doc",
    content: lines.map((line) =>
      line ? { type: "paragraph", content: [{ type: "text", text: line }] } : { type: "paragraph" },
    ),
  };
}

/** A title for text captured without one: its first line, shortened. */
export function titleFromText(text: string, maxLength = 80): string {
  const firstLine = text.trim().split(/\r?\n/, 1)[0]?.trim() ?? "";
  if (firstLine.length <= maxLength) return firstLine;
  const cut = firstLine.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
