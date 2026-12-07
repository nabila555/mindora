import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { decodeEntities, parseHtmlMeta } from "./html-meta";
import { fetchPage, fetchUrlMetadata } from "./metadata";
import { isPublicAddress, normalizeBookmarkUrl } from "./url";

describe("isPublicAddress", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254", // cloud metadata
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "not-an-ip",
  ])("blocks %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(["93.184.216.34", "1.1.1.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"])(
    "allows %s",
    (address) => {
      expect(isPublicAddress(address)).toBe(true);
    },
  );
});

describe("normalizeBookmarkUrl", () => {
  it.each([
    ["example.com", "https://example.com/"],
    ["  https://example.com/a?b=1#c ", "https://example.com/a?b=1#c"],
    ["http://example.com", "http://example.com/"],
  ])("accepts %s", (input, expected) => {
    expect(normalizeBookmarkUrl(input)).toBe(expected);
  });

  it.each([
    "",
    "javascript:alert(1)",
    "ftp://example.com/file",
    "https://user:pass@example.com",
    "localhost",
    "not a url",
    `https://example.com/${"a".repeat(2100)}`,
  ])("rejects %s", (input) => {
    expect(normalizeBookmarkUrl(input)).toBeNull();
  });
});

describe("parseHtmlMeta", () => {
  const html = `<!doctype html><html><head>
    <title>Fallback title</title>
    <meta property="og:title" content="Rock &amp; Roll &#8212; A History">
    <meta name='description' content='  A long   read. '>
    <meta property="og:site_name" content="Music Mag">
    <link rel="shortcut icon" href="/static/icon.png">
    <link rel="apple-touch-icon" href="/touch.png">
  </head><body><meta property="og:title" content="ignored"></body></html>`;

  it("prefers Open Graph values and resolves the icon", () => {
    expect(parseHtmlMeta(html, "https://mag.example/articles/1")).toEqual({
      title: "Rock & Roll — A History",
      description: "A long read.",
      siteName: "Music Mag",
      iconUrl: "https://mag.example/static/icon.png",
    });
  });

  it("falls back to <title> and ignores unsafe icon links", () => {
    expect(
      parseHtmlMeta(
        `<title>Plain</title><link rel="icon" href="javascript:alert(1)">`,
        "https://a.example/",
      ),
    ).toEqual({ title: "Plain" });
  });

  it("returns nothing for a page without details", () => {
    expect(parseHtmlMeta("<p>hi</p>", "https://a.example/")).toEqual({});
  });

  it("decodes entities safely", () => {
    expect(decodeEntities("&lt;b&gt; &#x1F600; &bogus; &#0;")).toBe("<b> 😀 &bogus; &#0;");
  });
});

describe("fetching", () => {
  let server: Server;
  let base: string;

  beforeAll(async () => {
    server = createServer((_request, response) => {
      response.writeHead(200, { "content-type": "text/html" });
      response.end("<title>Internal admin</title>");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it("refuses to contact this machine or the local network", async () => {
    expect(await fetchPage(base)).toBeNull();
    expect(await fetchPage("http://127.0.0.1/")).toBeNull();
    expect(await fetchPage("http://169.254.169.254/latest/meta-data/")).toBeNull();
    expect(await fetchUrlMetadata("http://[::1]/")).toBeNull();
  });

  it("refuses host names that resolve to private addresses", async () => {
    await expect(fetchPage("http://localhost/")).rejects.toThrow(/non-public/);
    expect(await fetchUrlMetadata("http://localhost/")).toBeNull();
  });
});
