/**
 * Shared between the server layout (reads it) and the client sidebar (writes it).
 * Kept out of the "use client" sidebar module: constants exported from a client
 * module are client references on the server, not their values.
 */
export const SIDEBAR_COOKIE_NAME = "sidebar_state";
