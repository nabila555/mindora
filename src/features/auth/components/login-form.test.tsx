import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const signIn = vi.hoisted(() => vi.fn());
vi.mock("../actions", () => ({ signIn }));

import { LoginForm } from "./login-form";

beforeEach(() => signIn.mockReset());

describe("LoginForm", () => {
  it("has labelled fields and a reset link", () => {
    render(<LoginForm />);
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  it("shows an error passed in from the URL until the first attempt", () => {
    render(<LoginForm initialError="This link has expired." />);
    expect(screen.getByRole("alert")).toHaveTextContent("This link has expired.");
  });

  it("submits the form, keeps the email and shows field errors", async () => {
    signIn.mockResolvedValue({
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Please check the highlighted fields.",
        fieldErrors: { password: ["Enter your password."] },
      },
    });
    render(<LoginForm next="/notes" />);

    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    const password = screen.getByLabelText("Password");
    expect(await screen.findByText("Enter your password.")).toBeInTheDocument();
    expect(password).toHaveAttribute("aria-invalid", "true");
    expect(password).toHaveAccessibleDescription("Enter your password.");
    expect(screen.getByLabelText("Email")).toHaveValue("ada@example.com");

    const submitted = signIn.mock.calls[0]?.[1] as FormData;
    expect(Object.fromEntries(submitted)).toEqual({
      next: "/notes",
      email: "ada@example.com",
      password: "",
    });
  });

  it("shows a form-level error for failed sign-in", async () => {
    signIn.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Email or password is incorrect." },
    });
    render(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
  });
});
