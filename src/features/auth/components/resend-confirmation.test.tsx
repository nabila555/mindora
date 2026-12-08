import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ resendConfirmation: vi.fn(), signIn: vi.fn() }));
vi.mock("../actions", () => actions);

import { LoginForm } from "./login-form";
import {
  RESEND_COOLDOWN_SECONDS,
  ResendConfirmationButton,
  ResendConfirmationForm,
} from "./resend-confirmation";

beforeEach(() => {
  actions.resendConfirmation.mockReset();
  actions.signIn.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("ResendConfirmationButton", () => {
  it("resends to the given address, then waits before it can send again", async () => {
    actions.resendConfirmation.mockResolvedValue({ ok: true, data: undefined });
    render(<ResendConfirmationButton email="ada@example.com" />);

    await userEvent.click(screen.getByRole("button", { name: "Resend confirmation email" }));

    expect(await screen.findByRole("status")).toHaveTextContent("We sent a new confirmation link.");
    const sent = actions.resendConfirmation.mock.calls[0]?.[1] as FormData;
    expect(sent.get("email")).toBe("ada@example.com");
    expect(screen.getByRole("button", { name: /^Resend in \d+s$/ })).toBeDisabled();
  });

  it("starts with a cooldown when the first email has just gone out", () => {
    vi.useFakeTimers();
    render(<ResendConfirmationButton email="ada@example.com" sentAt={Date.now()} />);
    const button = screen.getByRole("button", { name: `Resend in ${RESEND_COOLDOWN_SECONDS}s` });
    expect(button).toBeDisabled();

    act(() => vi.advanceTimersByTime(RESEND_COOLDOWN_SECONDS * 1000));
    expect(screen.getByRole("button", { name: "Resend confirmation email" })).toBeEnabled();
  });

  it("shows a rate-limit error", async () => {
    actions.resendConfirmation.mockResolvedValue({
      ok: false,
      error: { code: "INTERNAL", message: "Too many emails requested." },
    });
    render(<ResendConfirmationButton email="ada@example.com" />);

    await userEvent.click(screen.getByRole("button", { name: "Resend confirmation email" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many emails requested.");
    expect(screen.getByRole("button", { name: "Resend confirmation email" })).toBeEnabled();
  });
});

describe("ResendConfirmationForm", () => {
  it("asks for an email and confirms without saying whether an account exists", async () => {
    actions.resendConfirmation.mockResolvedValue({ ok: true, data: undefined });
    render(<ResendConfirmationForm />);

    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send confirmation link" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "If ada@example.com is waiting to be confirmed",
    );
  });

  it("marks an invalid email", async () => {
    actions.resendConfirmation.mockResolvedValue({
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Please check the highlighted fields.",
        fieldErrors: { email: ["Enter a valid email address."] },
      },
    });
    render(<ResendConfirmationForm />);

    await userEvent.type(screen.getByLabelText("Email"), "nope");
    await userEvent.click(screen.getByRole("button", { name: "Send confirmation link" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });
});

describe("LoginForm with an unconfirmed email", () => {
  it("links to the resend page before any attempt", () => {
    render(<LoginForm />);
    expect(screen.getByRole("link", { name: "Send it again" })).toHaveAttribute(
      "href",
      "/resend-confirmation",
    );
  });

  it("offers to resend the email to the address that was tried", async () => {
    actions.signIn.mockResolvedValue({
      ok: false,
      error: { code: "EMAIL_NOT_CONFIRMED", message: "Confirm your email address first." },
    });
    actions.resendConfirmation.mockResolvedValue({ ok: true, data: undefined });
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "password1");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await userEvent.click(await screen.findByRole("button", { name: "Resend confirmation email" }));

    expect(await screen.findByRole("status")).toHaveTextContent("We sent a new confirmation link.");
    const sent = actions.resendConfirmation.mock.calls[0]?.[1] as FormData;
    expect(sent.get("email")).toBe("ada@example.com");
  });
});
