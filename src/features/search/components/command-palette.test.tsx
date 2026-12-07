import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  searchNotesAction: vi.fn(),
  createNoteAction: vi.fn(),
  listRecentNotesAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("../actions", () => ({ searchNotesAction: mocks.searchNotesAction }));
vi.mock("@/features/notes/actions", () => ({
  createNoteAction: mocks.createNoteAction,
  listRecentNotesAction: mocks.listRecentNotesAction,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import { emitAppEvent } from "@/lib/app-events";

import { CommandPalette } from "./command-palette";

const NOTE_ID = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  vi.clearAllMocks();
  // cmdk measures and scrolls its list, which jsdom can't do.
  Element.prototype.scrollIntoView = vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  mocks.listRecentNotesAction.mockResolvedValue({ ok: true, data: [] });
  mocks.searchNotesAction.mockResolvedValue({
    ok: true,
    data: [
      {
        id: NOTE_ID,
        kind: "note",
        title: "Garden plan",
        url: null,
        urlMeta: null,
        journalDate: null,
        isArchived: false,
        updatedAt: "2026-12-07T10:00:00Z",
        snippet: "Plant \u0001tomatoes\u0002",
      },
    ],
  });
});

describe("CommandPalette", () => {
  it("opens with Ctrl+K and closes with Escape", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.keyboard("{Control>}k{/Control}");
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("opens when asked from elsewhere in the app, listing pages and actions", async () => {
    render(<CommandPalette />);
    act(() => emitAppEvent("open-palette"));
    expect(await screen.findByRole("option", { name: /New note/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Trash" })).toBeInTheDocument();
  });

  it("lists recently viewed notes until you type", async () => {
    mocks.listRecentNotesAction.mockResolvedValue({
      ok: true,
      data: [{ id: NOTE_ID, kind: "journal", title: "Monday, December 7, 2026" }],
    });
    const user = userEvent.setup();
    render(<CommandPalette />);
    act(() => emitAppEvent("open-palette"));

    const recent = await screen.findByRole("group", { name: "Recently viewed" });
    expect(recent).toHaveTextContent("Monday, December 7, 2026");
    await user.type(screen.getByRole("combobox"), "x");
    expect(screen.queryByRole("group", { name: "Recently viewed" })).not.toBeInTheDocument();
  });

  it("searches notes as you type and opens the chosen one", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);
    act(() => emitAppEvent("open-palette"));

    await user.type(screen.getByRole("combobox"), "tomat");
    const result = await screen.findByRole("option", { name: /Garden plan/ });
    expect(result).toHaveTextContent("Plant tomatoes");
    // Typing quickly sends one request, for the final text.
    expect(mocks.searchNotesAction).toHaveBeenCalledTimes(1);
    expect(mocks.searchNotesAction).toHaveBeenCalledWith({ query: "tomat", limit: 8 });

    await user.click(result);
    expect(mocks.push).toHaveBeenCalledWith(`/notes/${NOTE_ID}`);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("offers the full results page and filters pages by name", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);
    act(() => emitAppEvent("open-palette"));

    await user.type(screen.getByRole("combobox"), "tra");
    expect(screen.getByRole("option", { name: "Trash" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Dashboard" })).not.toBeInTheDocument();

    await user.click(await screen.findByRole("option", { name: /See all results for “tra”/ }));
    expect(mocks.push).toHaveBeenCalledWith("/search?q=tra");
  });

  it("shows the server's error message when search fails", async () => {
    mocks.searchNotesAction.mockResolvedValue({
      ok: false,
      error: { code: "INTERNAL", message: "Search isn't working right now." },
    });
    const user = userEvent.setup();
    render(<CommandPalette />);
    act(() => emitAppEvent("open-palette"));
    await user.type(screen.getByRole("combobox"), "zzz");
    expect(await screen.findByText("Search isn't working right now.")).toBeInTheDocument();
  });
});

describe("CommandPalette when closed", () => {
  it("leaves no title or description in the page", () => {
    render(<CommandPalette />);
    expect(screen.queryByRole("heading", { name: "Command palette" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Search your notes, jump to a page/)).not.toBeInTheDocument();
  });
});
