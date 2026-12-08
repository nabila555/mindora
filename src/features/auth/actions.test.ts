import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  resend: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

import {
  requestPasswordReset,
  resendConfirmation,
  signIn,
  signOut,
  signUp,
  updatePassword,
} from "./actions";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://brain.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubEnv("VERCEL_ENV", "");
});

describe("signIn", () => {
  it("validates before calling Supabase", async () => {
    const result = await signIn(null, form({ email: "bad", password: "" }));
    expect(result.ok).toBe(false);
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("returns a friendly error for wrong credentials", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    const result = await signIn(null, form({ email: "a@b.co", password: "wrong" }));
    expect(result).toEqual({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Email or password is incorrect." },
    });
  });

  it("flags an unconfirmed email so the form can offer to resend it", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { code: "email_not_confirmed" } });
    const result = await signIn(null, form({ email: "a@b.co", password: "pw" }));
    expect(result.ok === false && result.error.code).toBe("EMAIL_NOT_CONFIRMED");
  });

  it("redirects to a safe next path on success", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      signIn(null, form({ email: "A@B.co", password: "pw", next: "/notes/1" })),
    ).rejects.toThrow("REDIRECT:/notes/1");
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "a@b.co", password: "pw" });
  });

  it("ignores an off-site next path", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      signIn(null, form({ email: "a@b.co", password: "pw", next: "//evil.example" })),
    ).rejects.toThrow("REDIRECT:/dashboard");
  });
});

describe("signUp", () => {
  const valid = {
    displayName: "Ada",
    email: "ada@example.com",
    password: "password1",
    timezone: "Europe/London",
  };

  it("sends profile metadata and a confirmation link back to this site", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const result = await signUp(null, form(valid));

    expect(result).toEqual({
      ok: true,
      data: { needsEmailConfirmation: true, email: "ada@example.com" },
    });
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "password1",
      options: {
        data: { display_name: "Ada", timezone: "Europe/London" },
        emailRedirectTo: "https://brain.example/auth/confirm?next=%2Fdashboard",
      },
    });
  });

  it("signs straight in when no confirmation is required", async () => {
    auth.signUp.mockResolvedValue({ data: { session: {} }, error: null });
    await expect(signUp(null, form(valid))).rejects.toThrow("REDIRECT:/dashboard");
  });

  it("reports an existing account as a conflict", async () => {
    auth.signUp.mockResolvedValue({ data: {}, error: { code: "user_already_exists" } });
    const result = await signUp(null, form(valid));
    expect(result.ok === false && result.error.code).toBe("CONFLICT");
  });

  it("rejects a weak password without calling Supabase", async () => {
    const result = await signUp(null, form({ ...valid, password: "short" }));
    expect(result.ok === false && result.error.fieldErrors?.password).toBeTruthy();
    expect(auth.signUp).not.toHaveBeenCalled();
  });
});

describe("requestPasswordReset", () => {
  it("does not reveal whether an account exists", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: { code: "user_not_found" } });
    expect(await requestPasswordReset(null, form({ email: "nobody@example.com" }))).toEqual({
      ok: true,
      data: undefined,
    });
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("nobody@example.com", {
      redirectTo: "https://brain.example/auth/confirm?next=%2Freset-password",
    });
  });

  it("reports rate limits", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({
      error: { code: "over_email_send_rate_limit", status: 429 },
    });
    const result = await requestPasswordReset(null, form({ email: "a@b.co" }));
    expect(result.ok).toBe(false);
  });
});

describe("confirmation links on a deployed site", () => {
  it("use the production domain when the configured URL is localhost", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "mindora.vercel.app");
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });

    await signUp(
      null,
      form({ displayName: "Ada", email: "ada@example.com", password: "password1" }),
    );
    expect(auth.signUp.mock.calls[0]?.[0]).toMatchObject({
      options: { emailRedirectTo: "https://mindora.vercel.app/auth/confirm?next=%2Fdashboard" },
    });
  });
});

describe("resendConfirmation", () => {
  it("validates the email before calling Supabase", async () => {
    const result = await resendConfirmation(null, form({ email: "nope" }));
    expect(result.ok === false && result.error.fieldErrors?.email).toBeTruthy();
    expect(auth.resend).not.toHaveBeenCalled();
  });

  it("sends a new sign-up link back to this site", async () => {
    auth.resend.mockResolvedValue({ error: null });
    const result = await resendConfirmation(null, form({ email: " Ada@Example.com " }));
    expect(result).toEqual({ ok: true, data: undefined });
    expect(auth.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "ada@example.com",
      options: { emailRedirectTo: "https://brain.example/auth/confirm?next=%2Fdashboard" },
    });
  });

  it("reports rate limits", async () => {
    auth.resend.mockResolvedValue({
      error: { code: "over_email_send_rate_limit", status: 429 },
    });
    const result = await resendConfirmation(null, form({ email: "ada@example.com" }));
    expect(result).toEqual({
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Too many emails requested. Please wait a minute and try again.",
      },
    });
  });

  it("answers the same way whatever else goes wrong, so accounts can't be probed", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    auth.resend.mockResolvedValue({ error: { code: "unexpected_failure", status: 500 } });
    const result = await resendConfirmation(null, form({ email: "ada@example.com" }));
    expect(result.ok).toBe(true);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("updatePassword", () => {
  it("updates the password when both entries match", async () => {
    auth.updateUser.mockResolvedValue({ error: null });
    const result = await updatePassword(
      null,
      form({ password: "newpass12", confirmPassword: "newpass12" }),
    );
    expect(result.ok).toBe(true);
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "newpass12" });
  });

  it("attaches a reused password error to the field", async () => {
    auth.updateUser.mockResolvedValue({ error: { code: "same_password" } });
    const result = await updatePassword(
      null,
      form({ password: "newpass12", confirmPassword: "newpass12" }),
    );
    expect(result.ok === false && result.error.fieldErrors?.password).toEqual([
      "Choose a password that is different from your current one.",
    ]);
  });
});

describe("signOut", () => {
  it("ends the session and returns to login", async () => {
    auth.signOut.mockResolvedValue({ error: null });
    await expect(signOut()).rejects.toThrow("REDIRECT:/login");
    expect(auth.signOut).toHaveBeenCalled();
  });
});
