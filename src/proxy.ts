import type { NextRequest } from "next/server";

import { decideRoute } from "@/config/routes";
import { redirectWithSession, updateSession } from "@/lib/supabase/proxy";

/**
 * Runs before every page request: keeps the Supabase session fresh, sends
 * signed-out visitors away from protected pages and signed-in users away from
 * the sign-in pages. Pages also check the session themselves (defence in depth).
 */
export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  const decision = decideRoute(pathname, search, userId !== null);
  if (decision.type === "redirect") {
    return redirectWithSession(new URL(decision.location, request.url), response);
  }
  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and image optimisation.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
