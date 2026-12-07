import "server-only";

import { cache } from "react";

import { requireUser } from "@/features/auth/session";
import { createSupabaseServerClient, type SupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/db";

import type { UpdateProfileInput } from "./schemas";

export type CurrentProfile = Pick<Profile, "id" | "display_name" | "timezone" | "avatar_url"> & {
  email: string;
};

/** The signed-in user's profile. Redirects to login when signed out. Memoised per request. */
export const getCurrentProfile = cache(async (): Promise<CurrentProfile> => {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, timezone, avatar_url")
    .eq("id", user.id)
    .single();

  if (error) throw new Error(`Could not load profile: ${error.message}`);
  return { ...data, email: user.email };
});

export type UpdateProfileOutcome = "updated" | "not_found" | "invalid_timezone" | "failed";

export async function updateProfile(
  supabase: SupabaseServerClient,
  userId: string,
  input: UpdateProfileInput,
): Promise<UpdateProfileOutcome> {
  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: input.displayName, timezone: input.timezone })
    .eq("id", userId)
    .select("id");

  if (error) {
    // 23514: check constraint, here the database's own time zone list.
    return error.code === "23514" ? "invalid_timezone" : "failed";
  }
  return data.length === 1 ? "updated" : "not_found";
}
