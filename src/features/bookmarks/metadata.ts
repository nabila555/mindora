import "server-only";

import { lookup, type LookupAddress, type LookupOptions } from "node:dns";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { isIP } from "node:net";

import type { UrlMeta } from "@/features/notes/types";

import { parseHtmlMeta } from "./html-meta";
import { isPublicAddress } from "./url";

/**
 * Fetches a bookmarked page's details on the server.
 *
 * Safety limits: http(s) on the default ports only; every address is checked
 * when the connection is made (so DNS tricks cannot reach private networks);
 * at most 4 redirects, each re-checked; 6 s overall; at most 512 KB read;
 * HTML only. Any failure yields null and the bookmark is saved without details.
 */

const MAX_REDIRECTS = 4;
const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 6000;
const USER_AGENT = "SecondBrainBot/1.0 (bookmark preview)";

export class BlockedAddressError extends Error {
  constructor(host: string) {
    super(`Refusing to connect to non-public address for ${host}`);
  }
}

type LookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number,
) => void;

/** dns.lookup that refuses any non-public address. */
function publicLookup(hostname: string, options: LookupOptions, callback: LookupCallback) {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, []);
    if (addresses.length === 0 || addresses.some((entry) => !isPublicAddress(entry.address))) {
      return callback(new BlockedAddressError(hostname), []);
    }
    if (options.all) return callback(null, addresses);
    const first = addresses[0]!;
    return callback(null, first.address, first.family);
  });
}

function isAllowedTarget(url: URL): boolean {
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== "80" && url.port !== "443") return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // IP literals skip DNS, so check them here.
  return isIP(host) ? isPublicAddress(host) : true;
}

type Page = { status: number; location?: string; contentType?: string; body?: string };

function charsetOf(contentType: string | undefined): string {
  const charset = /charset=["']?([\w-]+)/i.exec(contentType ?? "")?.[1]?.toLowerCase();
  try {
    return charset ? new TextDecoder(charset).encoding : "utf-8";
  } catch {
    return "utf-8";
  }
}

function requestOnce(url: URL, signal: AbortSignal): Promise<Page> {
  const client = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const request = client.request(
      url,
      {
        method: "GET",
        signal,
        lookup: publicLookup,
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml;q=0.9",
          "accept-encoding": "identity",
        },
      },
      (response: IncomingMessage) => {
        const status = response.statusCode ?? 0;
        const contentType = response.headers["content-type"];
        if (status >= 300 && status < 400) {
          response.resume();
          resolve({ status, location: response.headers.location, contentType });
          return;
        }
        if (status !== 200 || !/text\/html|application\/xhtml\+xml/i.test(contentType ?? "")) {
          response.resume();
          resolve({ status, contentType });
          return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        const finish = () => {
          const buffer = Buffer.concat(chunks);
          resolve({
            status,
            contentType,
            body: new TextDecoder(charsetOf(contentType)).decode(buffer),
          });
        };
        response.on("data", (chunk: Buffer) => {
          const room = MAX_BYTES - size;
          chunks.push(chunk.subarray(0, room));
          size += Math.min(chunk.length, room);
          if (size >= MAX_BYTES) {
            response.destroy();
            finish();
          }
        });
        response.on("end", finish);
        response.on("error", reject);
      },
    );
    request.on("error", reject);
    request.end();
  });
}

/** The final URL and HTML of a page, following safe redirects, or null. */
export async function fetchPage(rawUrl: string): Promise<{ url: string; html: string } | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = new URL(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedTarget(url)) return null;
    const page = await requestOnce(url, signal);
    if (page.status >= 300 && page.status < 400 && page.location) {
      url = new URL(page.location, url);
      continue;
    }
    return page.body === undefined ? null : { url: url.toString(), html: page.body };
  }
  return null;
}

export async function fetchUrlMetadata(url: string): Promise<UrlMeta | null> {
  try {
    const page = await fetchPage(url);
    return page ? parseHtmlMeta(page.html, page.url) : null;
  } catch {
    return null;
  }
}
