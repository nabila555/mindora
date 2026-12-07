import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  verifyOtp: vi.fn(),
  exchangeCodeForSession: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth }),
}));

import { GET } from "./route";

const request = (query: string) => new NextRequest(`https://brain.example/auth/confirm?${query}`);

beforeEach(() => vi.clearAllMocks());

describe("GET /auth/confirm", () => {
  it("verifies a token-hash link and continues to next", async () => {
    auth.verifyOtp.mockResolvedValue({ error: null });
    const response = await GET(request("token_hash=abc&type=recovery&next=/reset-password"));

    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "abc" });
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://brain.example/reset-password");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("exchanges a PKCE code", async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    const response = await GET(request("code=xyz"));
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("xyz");
    expect(response.headers.get("location")).toBe("https://brain.example/dashboard");
  });

  it("never redirects off-site", async () => {
    auth.verifyOtp.mockResolvedValue({ error: null });
    const response = await GET(request("token_hash=abc&type=email&next=//evil.example"));
    expect(response.headers.get("location")).toBe("https://brain.example/dashboard");
  });

  it.each([
    ["an expired link", "token_hash=abc&type=email", true],
    ["an unknown type", "token_hash=abc&type=sms", false],
    ["no token at all", "", false],
  ])("sends %s back to login with an error", async (_label, query, callsVerify) => {
    auth.verifyOtp.mockResolvedValue({ error: { code: "otp_expired" } });
    const response = await GET(request(query));
    expect(response.headers.get("location")).toBe("https://brain.example/login?error=link_invalid");
    expect(auth.verifyOtp).toHaveBeenCalledTimes(callsVerify ? 1 : 0);
  });
});
