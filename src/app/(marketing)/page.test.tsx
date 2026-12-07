import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { siteConfig } from "@/config/site";

import { renderWithProviders } from "../../../tests/utils/render";

import HomePage from "./page";

describe("HomePage", () => {
  it("renders the product name as the main heading", () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByRole("heading", { level: 1, name: siteConfig.name })).toBeInTheDocument();
  });

  it("renders the tagline", () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByText(siteConfig.tagline)).toBeInTheDocument();
  });

  it("links into the app", () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByRole("link", { name: /open your second brain/i })).toHaveAttribute(
      "href",
      "/dashboard",
    );
  });
});
