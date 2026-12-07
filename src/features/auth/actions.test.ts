import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPasswordForEmail: vi.fn(),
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

import { requestPasswordReset, signIn, signOut, signUp, updatePassword } from "./actions";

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
