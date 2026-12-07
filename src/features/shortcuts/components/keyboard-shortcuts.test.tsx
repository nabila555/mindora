import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ push: vi.fn(), createNoteAction: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/features/notes/actions", () => ({ createNoteAction: mocks.createNoteAction }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import { useAppEvent } from "@/lib/app-events";

import { SHORTCUTS_STORAGE_KEY } from "../preference";
import { KeyboardShortcuts } from "./keyboard-shortcuts";

function Listener({ onCapture }: { onCapture: () => void }) {
  useAppEvent("open-capture", onCapture);
  return null;
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  mocks.createNoteAction.mockResolvedValue(undefined);
});

describe("KeyboardShortcuts", () => {
  it("goes to a page with g then a letter", async () => {
    const user = userEvent.setup();
    render(<KeyboardShortcuts />);
    await user.keyboard("gd");
    expect(mocks.push).toHaveBeenCalledWith("/dashboard");
  });

  it("creates a note with n and opens capture with c", async () => {
    const onCapture = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <KeyboardShortcuts />
        <Listener onCapture={onCapture} />
      </>,
    );
    await user.keyboard("n");
    expect(mocks.createNoteAction).toHaveBeenCalledTimes(1);
    await user.keyboard("c");
    expect(onCapture).toHaveBeenCalledTimes(1);
  });

  it("ignores keys typed into a field", async () => {
    const user = userEvent.setup();
    render(
      <>
        <KeyboardShortcuts />
        <label>
          Name
          <input />
        </label>
      </>,
    );
    await user.click(screen.getByRole("textbox", { name: "Name" }));
    await user.keyboard("gdn");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.createNoteAction).not.toHaveBeenCalled();
  });

  it("shows the help dialog with ?, and ignores shortcuts while it is open", async () => {
    const user = userEvent.setup();
    render(<KeyboardShortcuts />);
    await user.keyboard("?");
    const dialog = await screen.findByRole("dialog", { name: "Keyboard shortcuts" });
    expect(dialog).toHaveTextContent("Capture an idea");

    await user.keyboard("n");
    expect(mocks.createNoteAction).not.toHaveBeenCalled();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("does nothing when single-key shortcuts are turned off", async () => {
    window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, "off");
    const user = userEvent.setup();
    render(<KeyboardShortcuts />);
    await user.keyboard("gdn?");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.createNoteAction).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
