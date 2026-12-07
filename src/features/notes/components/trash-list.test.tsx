import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  restoreNoteAction: vi.fn(),
  deleteNoteForeverAction: vi.fn(),
  emptyTrashAction: vi.fn(),
}));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock("../actions", () => actions);
vi.mock("sonner", () => ({ toast }));

import { EmptyTrashButton, TrashList, type TrashItem } from "./trash-list";

const item: TrashItem = {
  id: "22222222-2222-4222-8222-222222222222",
  kind: "note",
  title: "Old plan",
  deletedLabel: "Trashed · Yesterday",
  deletedTitle: "Dec 6, 2026, 9:00 AM",
};

beforeEach(() => {
  vi.clearAllMocks();
  actions.restoreNoteAction.mockResolvedValue({ ok: true, data: undefined });
  actions.deleteNoteForeverAction.mockResolvedValue({ ok: true, data: undefined });
  actions.emptyTrashAction.mockResolvedValue({ ok: true, data: { count: 3 } });
});

describe("TrashList", () => {
  it("restores a note", async () => {
    const user = userEvent.setup();
    render(<TrashList items={[item]} />);
    await user.click(screen.getByRole("button", { name: "Restore Old plan" }));
    expect(actions.restoreNoteAction).toHaveBeenCalledWith(item.id);
    expect(toast.success).toHaveBeenCalledWith("Restored “Old plan”");
  });

  it("explains why a journal page can't be restored", async () => {
    actions.restoreNoteAction.mockResolvedValue({
      ok: false,
      error: { code: "CONFLICT", message: "You already have a journal page for that day." },
    });
    const user = userEvent.setup();
    render(<TrashList items={[item]} />);
    await user.click(screen.getByRole("button", { name: "Restore Old plan" }));
    expect(toast.error).toHaveBeenCalledWith("You already have a journal page for that day.");
  });

  it("deletes a note for good only after confirming", async () => {
    const user = userEvent.setup();
    render(<TrashList items={[item]} />);
    await user.click(screen.getByRole("button", { name: "Delete Old plan forever" }));
    expect(actions.deleteNoteForeverAction).not.toHaveBeenCalled();

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("can't be undone");
    await user.click(within(dialog).getByRole("button", { name: "Delete forever" }));
    expect(actions.deleteNoteForeverAction).toHaveBeenCalledWith(item.id);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });
});

describe("EmptyTrashButton", () => {
  it("empties the trash after confirming and reports the count", async () => {
    const user = userEvent.setup();
    render(<EmptyTrashButton />);
    await user.click(screen.getByRole("button", { name: "Empty trash" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Empty trash" }),
    );
    expect(actions.emptyTrashAction).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith("Deleted 3 items for good");
  });
});
