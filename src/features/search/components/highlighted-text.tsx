import { splitHighlights } from "../highlight";

/** A search snippet with matched words in <mark>. */
export function HighlightedText({ snippet }: { snippet: string }) {
  return (
    <>
      {splitHighlights(snippet).map((segment, index) =>
        segment.match ? (
          <mark key={index} className="rounded-sm bg-brand-subtle px-0.5 text-foreground">
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}
