import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  trashNoteAction: vi.fn(),
  restoreNoteAction: vi.fn(),
  setArchivedAction: vi.fn(),
  updateNoteAction: vi.fn(),
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("sonner", () => ({ toast }));
vi.mock("../actions", () => ({
  trashNoteAction: mocks.trashNoteAction,
  restoreNoteAction: mocks.restoreNoteAction,
  setArchivedAction: mocks.setArchivedAction,
  updateNoteAction: mocks.updateNoteAction,
  addTagByNameAction: vi.fn(),
  addTagToNoteAction: vi.fn(),
  removeTagFromNoteAction: vi.fn(),
}));

import { NoteDetails } from "./note-details";

const NOTE_ID = "22222222-2222-4222-8222-222222222222";
const note = {
  id: NOTE_ID,
  kind: "note" as const,
  isPinned: false,
  isArchived: false,
  collectionId: null,
  tags: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.trashNoteAction.mockResolvedValue({ ok: true, data: undefined });
  mocks.restoreNoteAction.mockResolvedValue({ ok: true, data: undefined });
  mocks.setArchivedAction.mockResolvedValue({ ok: true, data: undefined });
});

function renderDetails() {
  return render(<NoteDetails note={note} collections={[]} allTags={[]} />);
}

describe("NoteDetails", () => {
  it("moves the note to the trash, goes to the list and offers Undo", async () => {
    const user = userEvent.setup();
    renderDetails();
    await user.click(screen.getByRole("button", { name: "Move to trash" }));

    expect(mocks.trashNoteAction).toHaveBeenCalledWith(NOTE_ID);
    expect(mocks.push).toHaveBeenCalledWith("/notes");
    const [message, options] = toast.success.mock.calls[0] as [
      string,
      { action: { label: string; onClick: () => Promise<void> } },
    ];
    expect(message).toBe("Note moved to the trash");

    await options.action.onClick();
    expect(mocks.restoreNoteAction).toHaveBeenCalledWith(NOTE_ID);
    expect(mocks.push).toHaveBeenLastCalledWith(`/notes/${NOTE_ID}`);
  });

  it("leaves its buttons usable afterwards, for when Next shows the page again", async () => {
    const user = userEvent.setup();
    renderDetails();
    await user.click(screen.getByRole("button", { name: "Move to trash" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Move to trash" })).toBeEnabled(),
    );
    expect(screen.getByRole("button", { name: "Archive" })).toBeEnabled();
  });

  it("keeps the note and explains a failure", async () => {
    mocks.trashNoteAction.mockResolvedValue({
      ok: false,
      error: { code: "INTERNAL", message: "The note couldn't be moved to the trash." },
    });
    const user = userEvent.setup();
    renderDetails();
    await user.click(screen.getByRole("button", { name: "Move to trash" }));
    expect(toast.error).toHaveBeenCalledWith("The note couldn't be moved to the trash.");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Move to trash" })).toBeEnabled();
  });

  it("archives the note and refreshes", async () => {
    const user = userEvent.setup();
    renderDetails();
    await user.click(screen.getByRole("button", { name: "Archive" }));
    expect(mocks.setArchivedAction).toHaveBeenCalledWith({ id: NOTE_ID, archived: true });
    expect(toast.success).toHaveBeenCalledWith("Note archived");
    expect(mocks.refresh).toHaveBeenCalled();
  });
});
