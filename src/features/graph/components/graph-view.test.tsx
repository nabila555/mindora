import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  linkNotesAction: vi.fn(),
  unlinkNotesAction: vi.fn(),
  saveGraphPositionsAction: vi.fn(),
  resetGraphLayoutAction: vi.fn(),
  searchLinkTargetsAction: vi.fn(),
}));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock("../actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import type { GraphData } from "../types";
import { GraphView } from "./graph-view";

beforeAll(() => {
  // jsdom has no layout. React Flow measures elements, so give them a size
  // (the approach React Flow documents for testing).
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  globalThis.DOMMatrixReadOnly ??= class {
    m22: number;
    constructor(transform?: string) {
      const scale = /scale(([d.]+))/.exec(transform ?? "")?.[1];
      this.m22 = scale ? Number(scale) : 1;
    }
  } as unknown as typeof DOMMatrixReadOnly;
  Object.defineProperties(HTMLElement.prototype, {
    offsetHeight: { configurable: true, get: () => 600 },
    offsetWidth: { configurable: true, get: () => 800 },
  });
  HTMLElement.prototype.getBoundingClientRect = () =>
    ({ x: 0, y: 0, top: 0, left: 0, right: 800, bottom: 600, width: 800, height: 600 }) as DOMRect;
});

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";

const graph: GraphData = {
  nodes: [
    { id: A, kind: "note", title: "Alpha", position: { x: 0, y: 0 } },
    { id: B, kind: "idea", title: "Beta", position: null },
    { id: C, kind: "bookmark", title: "Gamma", position: null },
  ],
  edges: [{ id: "link-1", source: A, target: B }],
  truncated: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  actions.saveGraphPositionsAction.mockResolvedValue({ ok: true, data: undefined });
  actions.resetGraphLayoutAction.mockResolvedValue({ ok: true, data: undefined });
});

describe("GraphView", () => {
  it("shows every note with its type for screen readers", () => {
    const { container } = render(<GraphView {...graph} />);
    const nodes = [...container.querySelectorAll(".react-flow__node")];
    expect(nodes.map((node) => node.textContent)).toEqual([
      "Note: Alpha",
      "Idea: Beta",
      "Bookmark: Gamma",
    ]);
  });

  it("saves positions for notes the layout placed, and only those", async () => {
    render(<GraphView {...graph} />);
    await waitFor(() => expect(actions.saveGraphPositionsAction).toHaveBeenCalledTimes(1));
    const [saved] = actions.saveGraphPositionsAction.mock.calls[0] as [{ noteId: string }[]];
    expect(saved.map((position) => position.noteId).sort()).toEqual([B, C]);
  });

  it("does not save anything when every note already has a place", async () => {
    render(
      <GraphView
        {...graph}
        nodes={graph.nodes.map((node, index) => ({ ...node, position: { x: index * 300, y: 0 } }))}
      />,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(actions.saveGraphPositionsAction).not.toHaveBeenCalled();
  });

  it("finds a note and offers to open it", async () => {
    const user = userEvent.setup();
    render(<GraphView {...graph} />);
    await user.selectOptions(screen.getByRole("combobox", { name: "Find a note" }), "Gamma");
    expect(await screen.findByRole("link", { name: "Open note" })).toHaveAttribute(
      "href",
      `/notes/${C}`,
    );
    expect(screen.getByText("0 links")).toBeInTheDocument();
  });

  it("resets the layout after confirmation", async () => {
    const user = userEvent.setup();
    render(<GraphView {...graph} />);
    await user.click(screen.getByRole("button", { name: "Reset layout" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Reset layout" }),
    );
    await waitFor(() => expect(actions.resetGraphLayoutAction).toHaveBeenCalledTimes(1));
    // The new automatic layout is saved for every note.
    await waitFor(() =>
      expect(actions.saveGraphPositionsAction).toHaveBeenLastCalledWith(
        expect.arrayContaining([expect.objectContaining({ noteId: A })]),
      ),
    );
  });

  it("says when only the most recent notes are shown", () => {
    render(<GraphView {...graph} truncated />);
    expect(screen.getByText(/Showing your most recently edited notes/)).toBeInTheDocument();
  });
});
