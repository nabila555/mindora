/** Minimal shape of a Supabase AuthError that we rely on. */
export type AuthErrorLike = { code?: string | undefined; message?: string; status?: number };

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email or password is incorrect.",
  email_not_confirmed: "Confirm your email address first. We sent you a link when you signed up.",
  weak_password: "Choose a stronger password: at least 8 characters with letters and numbers.",
  same_password: "Choose a password that is different from your current one.",
  user_already_exists: "An account with this email already exists. Try signing in.",
  email_exists: "An account with this email already exists. Try signing in.",
  signup_disabled: "New sign-ups are currently closed.",
  over_email_send_rate_limit: "Too many emails requested. Please wait a minute and try again.",
  over_request_rate_limit: "Too many attempts. Please wait a minute and try again.",
  reauthentication_needed: "For your security, sign in again before changing your password.",
  session_not_found: "Your session has expired. Please sign in again.",
  otp_expired: "This link has expired. Request a new one.",
};

export const GENERIC_AUTH_ERROR = "Something went wrong. Please try again.";

/** True when Supabase refused because too many requests or emails were sent. */
export function isRateLimited(error: AuthErrorLike): boolean {
  return error.status === 429 || Boolean(error.code?.startsWith("over_"));
}

/** Turns a Supabase Auth error into a message that is safe and useful to show users. */
export function authErrorMessage(error: AuthErrorLike): string {
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code]!;
  if (error.status === 429) return MESSAGES.over_request_rate_limit!;
  return GENERIC_AUTH_ERROR;
}
