import { describe, expect, it } from "vitest";

import { EnvValidationError, parsePublicEnv } from "./env";

const valid = {
  NEXT_PUBLIC_SITE_URL: "https://example.com",
  NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
};

describe("parsePublicEnv", () => {
  it("accepts a complete configuration", () => {
    expect(parsePublicEnv(valid)).toEqual(valid);
  });

  it("defaults the site URL to localhost", () => {
    const { NEXT_PUBLIC_SITE_URL: _omitted, ...rest } = valid;
    expect(parsePublicEnv(rest).NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
  });

  it("rejects a missing Supabase URL with a readable message", () => {
    const { NEXT_PUBLIC_SUPABASE_URL: _omitted, ...rest } = valid;
    expect(() => parsePublicEnv(rest)).toThrow(EnvValidationError);
    expect(() => parsePublicEnv(rest)).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("rejects a malformed URL and a blank key", () => {
    try {
      parsePublicEnv({
        ...valid,
        NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "   ",
      });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      expect((error as EnvValidationError).issues).toHaveLength(2);
    }
  });
});
