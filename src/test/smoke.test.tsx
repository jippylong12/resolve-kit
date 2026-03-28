import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

describe("Test setup", () => {
  it("renders a div", () => {
    render(<div data-testid="smoke">smoke</div>);
    expect(screen.getByTestId("smoke")).toBeInTheDocument();
  });
});
