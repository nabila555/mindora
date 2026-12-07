import { describe, expect, it } from "vitest";

import { authErrorMessage, GENERIC_AUTH_ERROR } from "./errors";
import { newPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema } from "./schemas";

describe("auth schemas", () => {
  it("normalises email addresses", () => {
    const parsed = signInSchema.parse({ email: "  Ada@Example.COM ", password: "x" });
    expect(parsed.email).toBe("ada@example.com");
  });

  it("rejects invalid email and empty password", () => {
    const result = signInSchema.safeParse({ email: "nope", password: "" });
    expect(result.success).toBe(false);
    const fields = result.error?.issues.map((issue) => issue.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["email", "password"]));
  });

  it.each([
    ["short1", "Use at least 8 characters."],
    ["onlyletters", "Include at least one letter and one number."],
    ["12345678", "Include at least one letter and one number."],
    [`a1${"é".repeat(40)}`, "That password is too long."],
  ])("rejects weak password %s", (password, message) => {
    const result = newPasswordSchema.safeParse(password);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it("accepts a password with letters and digits", () => {
    expect(newPasswordSchema.safeParse("correct horse 1").success).toBe(true);
  });

  it("trims and requires a display name on sign-up", () => {
    const base = { email: "a@b.co", password: "password1" };
    expect(signUpSchema.parse({ ...base, displayName: " Ada " }).displayName).toBe("Ada");
    expect(signUpSchema.safeParse({ ...base, displayName: "   " }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, displayName: "x".repeat(81) }).success).toBe(false);
  });

  it("requires the confirmation to match", () => {
    const result = resetPasswordSchema.safeParse({
      password: "password1",
      confirmPassword: "password2",
    });
    expect(result.error?.issues[0]).toMatchObject({
      path: ["confirmPassword"],
      message: "Passwords don't match.",
    });
  });
});

describe("authErrorMessage", () => {
  it("maps known codes to friendly messages", () => {
    expect(authErrorMessage({ code: "invalid_credentials" })).toBe(
      "Email or password is incorrect.",
    );
  });

  it("treats HTTP 429 as a rate limit", () => {
    expect(authErrorMessage({ status: 429 })).toMatch(/Too many attempts/);
  });

  it("never echoes unknown server messages", () => {
    expect(authErrorMessage({ code: "unexpected", message: "db exploded at 10.0.0.1" })).toBe(
      GENERIC_AUTH_ERROR,
    );
  });
});
