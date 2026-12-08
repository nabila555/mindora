import { z } from "zod";

export type ActionErrorCode =
  "UNAUTHENTICATED" | "EMAIL_NOT_CONFIRMED" | "VALIDATION" | "NOT_FOUND" | "CONFLICT" | "INTERNAL";

export type FieldErrors = Record<string, string[] | undefined>;

export type ActionError = {
  code: ActionErrorCode;
  message: string;
  fieldErrors?: FieldErrors;
};

/** Result of a server action. Expected failures are returned, never thrown. */
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: ActionError };

/** State shape for `useActionState`: `null` until the first submission. */
export type FormState<T = undefined> = ActionResult<T> | null;

export function ok(): ActionResult;
export function ok<T>(data: T): ActionResult<T>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data };
}

export function fail(
  code: ActionErrorCode,
  message: string,
  fieldErrors?: FieldErrors,
): ActionResult<never> {
  return { ok: false, error: { code, message, ...(fieldErrors ? { fieldErrors } : {}) } };
}

export const SESSION_EXPIRED_MESSAGE = "Your session has expired. Please sign in again.";

export function unauthenticated(): ActionResult<never> {
  return fail("UNAUTHENTICATED", SESSION_EXPIRED_MESSAGE);
}

export function validationFailure(error: z.ZodError): ActionResult<never> {
  return fail(
    "VALIDATION",
    "Please check the highlighted fields.",
    z.flattenError(error).fieldErrors,
  );
}

/** Reads string fields from a FormData object. Files and missing fields become undefined. */
export function formFields<K extends string>(
  formData: FormData,
  keys: readonly K[],
): Record<K, string | undefined> {
  const out = {} as Record<K, string | undefined>;
  for (const key of keys) {
    const value = formData.get(key);
    out[key] = typeof value === "string" ? value : undefined;
  }
  return out;
}
