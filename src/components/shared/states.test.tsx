import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FileText } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { EmptyState } from "./empty-state";
import { ErrorState } from "./error-state";
import { UpcomingSection } from "./upcoming-section";

describe("EmptyState", () => {
  it("renders the title, description and an optional action", () => {
    render(
      <EmptyState
        icon={FileText}
        title="No notes yet"
        description="Write your first note."
        action={<button type="button">New note</button>}
      />,
    );
    expect(screen.getByText("No notes yet")).toBeInTheDocument();
    expect(screen.getByText("Write your first note.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New note" })).toBeInTheDocument();
  });

  it("renders no action by default", () => {
    render(<EmptyState icon={FileText} title="Empty" description="Nothing here." />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("ErrorState", () => {
  it("announces the error, shows the reference and retries", async () => {
    const onRetry = vi.fn();
    render(<ErrorState digest="abc123" onRetry={onRetry} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.getByText(/abc123/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("UpcomingSection", () => {
  it("describes the section honestly and offers no actions", () => {
    render(<UpcomingSection href="/graph" />);
    expect(screen.getByRole("heading", { level: 1, name: "Graph" })).toBeInTheDocument();
    expect(screen.getByText("Not available yet")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
