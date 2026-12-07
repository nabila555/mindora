import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";

import { ConfirmDialog } from "./confirm-dialog";

function setup(onConfirm: () => void | Promise<void>) {
  const user = userEvent.setup();
  render(
    <ConfirmDialog
      trigger={<Button>Delete note</Button>}
      title="Delete this note?"
      description="It will be moved to the trash."
      confirmLabel="Delete"
      destructive
      onConfirm={onConfirm}
    />,
  );
  return user;
}

describe("ConfirmDialog", () => {
  it("does nothing until confirmed, then runs the action and closes", async () => {
    const onConfirm = vi.fn();
    const user = setup(onConfirm);

    await user.click(screen.getByRole("button", { name: "Delete note" }));
    expect(screen.getByRole("alertdialog", { name: "Delete this note?" })).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("closes without running the action on cancel", async () => {
    const onConfirm = vi.fn();
    const user = setup(onConfirm);

    await user.click(screen.getByRole("button", { name: "Delete note" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onConfirm).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("stays open and shows the error when the action fails", async () => {
    const user = setup(() => Promise.reject(new Error("Network unavailable")));

    await user.click(screen.getByRole("button", { name: "Delete note" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Network unavailable");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
  });

  it("disables both buttons while the action is pending", async () => {
    let finish: () => void = () => {};
    const user = setup(() => new Promise<void>((resolve) => (finish = resolve)));

    await user.click(screen.getByRole("button", { name: "Delete note" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    finish();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });
});
