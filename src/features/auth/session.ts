import "server-only";

import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";

import { LOGIN_PATH } from "@/config/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string;
};

/**
 * The signed-in user for this request, or null. Verifies the session JWT rather
 * than trusting cookie contents. Memoised per request.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // getClaims() checks token expiry against the clock (Date.now()). io() keeps that
  // read out of prerendering, so it happens per request, never in a reused shell.
  await io();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims.sub) return null;
  return {
    id: data.claims.sub,
    email: typeof data.claims.email === "string" ? data.claims.email : "",
  };
});

/** The signed-in user; redirects to the login page when there is none. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);
  return user;
}
