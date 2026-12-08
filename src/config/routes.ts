/**
 * Route access rules, shared by the proxy (redirects) and the app (links).
 * Kept free of UI imports so the proxy bundle stays small.
 */

export const LOGIN_PATH = "/login";
export const SIGNUP_PATH = "/signup";
export const FORGOT_PASSWORD_PATH = "/forgot-password";
export const RESET_PASSWORD_PATH = "/reset-password";
export const RESEND_CONFIRMATION_PATH = "/resend-confirmation";
export const AUTH_CONFIRM_PATH = "/auth/confirm";
export const DEFAULT_AUTHENTICATED_PATH = "/dashboard";

/** Routes that require a signed-in user. Sub-routes are included. */
export const PROTECTED_PREFIXES = [
  "/dashboard",
  "/notes",
  "/search",
  "/journal",
  "/bookmarks",
  "/graph",
  "/collections",
  "/tags",
  "/archive",
  "/trash",
  "/settings",
  "/profile",
  RESET_PASSWORD_PATH,
] as const;

/** Sign-in pages that signed-in users are sent away from. */
export const GUEST_ONLY_PATHS = [
  LOGIN_PATH,
  SIGNUP_PATH,
  FORGOT_PASSWORD_PATH,
  RESEND_CONFIRMATION_PATH,
] as const;

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

export function isGuestOnlyPath(pathname: string): boolean {
  return GUEST_ONLY_PATHS.some((prefix) => matchesPrefix(pathname, prefix));
}

/**
 * Returns `candidate` only if it is a same-site relative path, otherwise `fallback`.
 * Prevents open redirects through `?next=` parameters.
 */
export function safeRedirectPath(
  candidate: string | null | undefined,
  fallback: string = DEFAULT_AUTHENTICATED_PATH,
): string {
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  if (candidate.includes("\\")) return fallback;
  try {
    const base = "http://internal.invalid";
    const url = new URL(candidate, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export type RouteDecision = { type: "next" } | { type: "redirect"; location: string };

/** Decides what the proxy does for a request, given whether a session exists. */
export function decideRoute(
  pathname: string,
  search: string,
  isAuthenticated: boolean,
): RouteDecision {
  if (!isAuthenticated && isProtectedPath(pathname)) {
    const next = encodeURIComponent(`${pathname}${search}`);
    return { type: "redirect", location: `${LOGIN_PATH}?next=${next}` };
  }
  if (isAuthenticated && isGuestOnlyPath(pathname)) {
    return { type: "redirect", location: DEFAULT_AUTHENTICATED_PATH };
  }
  return { type: "next" };
}
