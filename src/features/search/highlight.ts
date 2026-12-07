/** Markers the database puts around matched words (see the search migration). */
const START = "\u0001";
const STOP = "\u0002";

export type Segment = { text: string; match: boolean };

/**
 * Splits a search snippet into plain and matched parts, so matches can be
 * highlighted with React elements instead of rendering HTML.
 */
export function splitHighlights(snippet: string): Segment[] {
  const segments: Segment[] = [];
  let match = false;
  let text = "";
  for (const char of snippet) {
    if (char === START || char === STOP) {
      if (text) segments.push({ text, match });
      text = "";
      match = char === START;
    } else {
      text += char;
    }
  }
  if (text) segments.push({ text, match });
  return segments;
}

/** The snippet without markers, e.g. for labels. */
export function plainSnippet(snippet: string): string {
  return snippet.replaceAll(START, "").replaceAll(STOP, "");
}
