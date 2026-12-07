import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { installMatchMedia, mediaState } from "./utils/media";

// `server-only` throws outside React Server Components; tests import server modules directly.
vi.mock("server-only", () => ({}));

installMatchMedia();

beforeEach(() => {
  mediaState.prefersDark = false;
  installMatchMedia();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.removeAttribute("style");
});
