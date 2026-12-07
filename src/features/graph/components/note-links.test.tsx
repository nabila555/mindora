import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  linkNotesAction: vi.fn(),
  unlinkNotesAction: vi.fn(),
  searchLinkTargetsAction: vi.fn(),
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock("../actions", () => actions);
vi.mock("sonner", () => ({ toast }));

import { NoteLinks } from "./note-links";

const NOTE = "11111111-1111-4111-8111-111111111111";
const linked = {
  id: "22222222-2222-4222-8222-222222222222",
  kind: "note" as const,
  title: "Alpha",
};
const other = { id: "33333333-3333-4333-8333-333333333333", kind: "idea" as const, title: "Beta" };

beforeEach(() => {
  vi.clearAllMocks();
  actions.searchLinkTargetsAction.mockResolvedValue({ ok: true, data: [linked, other] });
  actions.linkNotesAction.mockResolvedValue({ ok: true, data: { id: "link" } });
  actions.unlinkNotesAction.mockResolvedValue({ ok: true, data: undefined });
});

describe("NoteLinks", () => {
  it("lists linked notes as links to them", () => {
    render(<NoteLinks noteId={NOTE} links={[linked]} />);
    const list = screen.getByRole("list", { name: "Linked notes" });
    expect(within(list).getByRole("link", { name: "Alpha" })).toHaveAttribute(
      "href",
      `/notes/${linked.id}`,
    );
  });

  it("says when nothing is linked", () => {
    render(<NoteLinks noteId={NOTE} links={[]} />);
    expect(screen.getByText("Not linked to other notes yet.")).toBeInTheDocument();
  });

  it("unlinks a note", async () => {
    const user = userEvent.setup();
    render(<NoteLinks noteId={NOTE} links={[linked]} />);
    await user.click(screen.getByRole("button", { name: "Unlink “Alpha”" }));
    expect(actions.unlinkNotesAction).toHaveBeenCalledWith({
      sourceId: NOTE,
      targetId: linked.id,
    });
  });

  it("searches notes, hides ones already linked, and links the chosen one", async () => {
    const user = userEvent.setup();
    render(<NoteLinks noteId={NOTE} links={[linked]} />);

    await user.click(screen.getByRole("button", { name: "Link a note" }));
    await user.type(screen.getByRole("textbox", { name: "Search notes to link" }), "be");

    const option = await screen.findByRole("button", { name: "Beta" });
    expect(screen.queryByRole("button", { name: "Alpha" })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(actions.searchLinkTargetsAction).toHaveBeenLastCalledWith({
        noteId: NOTE,
        query: "be",
      }),
    );

    await user.click(option);
    expect(actions.linkNotesAction).toHaveBeenCalledWith({ sourceId: NOTE, targetId: other.id });
  });

  it("shows a search error", async () => {
    actions.searchLinkTargetsAction.mockResolvedValue({
      ok: false,
      error: { code: "INTERNAL", message: "Notes couldn't be searched. Please try again." },
    });
    const user = userEvent.setup();
    render(<NoteLinks noteId={NOTE} links={[]} />);
    await user.click(screen.getByRole("button", { name: "Link a note" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Notes couldn't be searched.");
  });

  it("reports a failed link", async () => {
    actions.linkNotesAction.mockResolvedValue({
      ok: false,
      error: { code: "NOT_FOUND", message: "One of these notes no longer exists." },
    });
    const user = userEvent.setup();
    render(<NoteLinks noteId={NOTE} links={[]} />);
    await user.click(screen.getByRole("button", { name: "Link a note" }));
    await user.click(await screen.findByRole("button", { name: "Beta" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("One of these notes no longer exists."),
    );
  });
});
