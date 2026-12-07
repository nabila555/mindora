import { vi } from "vitest";

/** jsdom has no matchMedia. Tests flip `prefersDark` to simulate the OS setting. */
export const mediaState = { prefersDark: false };

export function installMatchMedia() {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes("prefers-color-scheme: dark") ? mediaState.prefersDark : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  })) as unknown as typeof window.matchMedia;
}
