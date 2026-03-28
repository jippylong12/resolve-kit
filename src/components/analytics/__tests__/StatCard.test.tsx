import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { StatCard } from "../StatCard"; // does not exist yet

describe("StatCard", () => {
  it("renders label and value", () => {
    render(<StatCard label="Streak" value="7 days" />);
    expect(screen.getByText("Streak")).toBeInTheDocument();
    expect(screen.getByText("7 days")).toBeInTheDocument();
  });
});
