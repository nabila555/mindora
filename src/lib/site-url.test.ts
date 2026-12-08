import { describe, expect, it } from "vitest";

import { resolveSiteUrl } from "./site-url";

describe("resolveSiteUrl", () => {
  it("uses NEXT_PUBLIC_SITE_URL, reduced to its origin", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://mindora.app/some/path/" })).toBe(
      "https://mindora.app",
    );
  });

  it("prefers a configured public URL over Vercel's domains", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: "https://mindora.app",
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "mindora.vercel.app",
      }),
    ).toBe("https://mindora.app");
  });

  it("ignores a localhost URL on a Vercel production deployment", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "mindora.vercel.app",
        VERCEL_URL: "mindora-abc123.vercel.app",
      }),
    ).toBe("https://mindora.vercel.app");
  });

  it("falls back to the production domain when nothing is configured", () => {
    expect(
      resolveSiteUrl({
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "mindora.vercel.app",
      }),
    ).toBe("https://mindora.vercel.app");
  });

  it("uses the deployment's own domain on previews", () => {
    expect(
      resolveSiteUrl({
        VERCEL_ENV: "preview",
        VERCEL_PROJECT_PRODUCTION_URL: "mindora.vercel.app",
        VERCEL_URL: "mindora-git-branch.vercel.app",
      }),
    ).toBe("https://mindora-git-branch.vercel.app");
  });

  it("keeps localhost for local development", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toBe(
      "http://localhost:3000",
    );
    expect(resolveSiteUrl({})).toBe("http://localhost:3000");
    expect(resolveSiteUrl({ VERCEL_ENV: "development" })).toBe("http://localhost:3000");
  });

  it("skips values that are not web URLs", () => {
    expect(
      resolveSiteUrl({
        NEXT_PUBLIC_SITE_URL: "javascript:alert(1)",
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "mindora.vercel.app",
      }),
    ).toBe("https://mindora.vercel.app");
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "not a url" })).toBe("http://localhost:3000");
  });
});
