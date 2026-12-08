import "server-only";

/**
 * The public origin of the app, used to build links in auth emails.
 *
 * Never derived from the request's Host header: an attacker could forge it and
 * have Supabase email a victim a sign-in link to their own domain.
 */

const LOCAL_SITE_URL = "http://localhost:3000";

export type SiteUrlEnv = {
  NEXT_PUBLIC_SITE_URL?: string | undefined;
  /** Set by Vercel: "production", "preview" or "development". */
  VERCEL_ENV?: string | undefined;
  /** Set by Vercel: the production domain, without a scheme. */
  VERCEL_PROJECT_PRODUCTION_URL?: string | undefined;
  /** Set by Vercel: this deployment's own domain, without a scheme. */
  VERCEL_URL?: string | undefined;
};

function origin(value: string | undefined, assumeHttps = false): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(
      assumeHttps && !/^https?:\/\//i.test(trimmed) ? `https://${trimmed}` : trimmed,
    );
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function isLocal(value: string): boolean {
  const { hostname } = new URL(value);
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/**
 * Picks the site's origin:
 * 1. `NEXT_PUBLIC_SITE_URL`, unless it is a localhost address on a deployed site;
 * 2. on Vercel production, the project's production domain;
 * 3. on other Vercel deployments, the deployment's own domain;
 * 4. `NEXT_PUBLIC_SITE_URL` or localhost.
 */
export function resolveSiteUrl(env: SiteUrlEnv): string {
  const configured = origin(env.NEXT_PUBLIC_SITE_URL);
  const deployed = env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview";

  if (configured && !(deployed && isLocal(configured))) return configured;

  if (env.VERCEL_ENV === "production") {
    const production = origin(env.VERCEL_PROJECT_PRODUCTION_URL, true);
    if (production) return production;
  }
  if (deployed) {
    const deployment = origin(env.VERCEL_URL, true);
    if (deployment) return deployment;
  }
  return configured ?? LOCAL_SITE_URL;
}

let warned = false;

/** The site's origin for this server, from the environment at runtime. */
export function siteUrl(): string {
  const env: SiteUrlEnv = {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    VERCEL_ENV: process.env.VERCEL_ENV,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
    VERCEL_URL: process.env.VERCEL_URL,
  };
  const url = resolveSiteUrl(env);
  if (!warned && process.env.NODE_ENV === "production" && isLocal(url)) {
    warned = true;
    console.error(
      `[auth] Email links point to ${url}, which only works on this machine. ` +
        "Set NEXT_PUBLIC_SITE_URL to the site's public URL and redeploy.",
    );
  }
  return url;
}
