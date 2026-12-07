import type { UrlMeta } from "@/features/notes/types";

/**
 * Extracts a page's title, description, site name and icon from its HTML.
 * Regex-based on purpose: it only reads <title>, <meta> and <link> tags in the
 * first part of the document, and never executes or renders anything.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code =
        entity[1] === "x" || entity[1] === "X"
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function clean(value: string | undefined, max: number): string | undefined {
  if (!value) return undefined;
  const text = decodeEntities(value).replace(/\s+/g, " ").trim();
  if (!text) return undefined;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function attributes(tag: string): Map<string, string> {
  const attrs = new Map<string, string>();
  const pattern = /([^\s=/>"']+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/g;
  for (const match of tag.matchAll(pattern)) {
    const name = match[1]?.toLowerCase();
    if (name) attrs.set(name, match[2] ?? match[3] ?? match[4] ?? "");
  }
  return attrs;
}

function resolveHttpUrl(href: string | undefined, base: string): string | undefined {
  if (!href) return undefined;
  try {
    const url = new URL(decodeEntities(href.trim()), base);
    return (url.protocol === "https:" || url.protocol === "http:") && url.toString().length <= 2048
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

/** Reads page details from `html`, resolving relative links against `pageUrl`. */
export function parseHtmlMeta(html: string, pageUrl: string): UrlMeta {
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = attributes(tag);
    const key = (attrs.get("property") ?? attrs.get("name"))?.toLowerCase();
    const content = attrs.get("content");
    if (key && content !== undefined && !meta.has(key)) meta.set(key, content);
  }

  let iconHref: string | undefined;
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const attrs = attributes(tag);
    const rel = attrs.get("rel")?.toLowerCase().split(/\s+/) ?? [];
    if (rel.includes("icon") || rel.includes("apple-touch-icon")) {
      iconHref ??= attrs.get("href");
      // Prefer a plain "icon" over the larger touch icon.
      if (rel.includes("icon")) {
        iconHref = attrs.get("href") ?? iconHref;
        break;
      }
    }
  }

  const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const result: UrlMeta = {};
  const title = clean(meta.get("og:title") ?? meta.get("twitter:title") ?? titleTag, 300);
  const description = clean(
    meta.get("og:description") ?? meta.get("description") ?? meta.get("twitter:description"),
    500,
  );
  const siteName = clean(meta.get("og:site_name") ?? meta.get("application-name"), 100);
  const iconUrl = resolveHttpUrl(iconHref, pageUrl);
  if (title) result.title = title;
  if (description) result.description = description;
  if (siteName) result.siteName = siteName;
  if (iconUrl) result.iconUrl = iconUrl;
  return result;
}
