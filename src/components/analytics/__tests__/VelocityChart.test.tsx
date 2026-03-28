import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { VelocityChart } from "../VelocityChart"; // does not exist yet

describe("VelocityChart", () => {
  it("renders area chart with opened and closed data series", () => {
    const data = [
      { bucket: "2026-W01", opened: 3, closed: 2 },
      { bucket: "2026-W02", opened: 5, closed: 4 },
    ];
    render(<VelocityChart data={data} />);
    expect(screen.getByTestId("area-chart")).toBeInTheDocument();
  });
});
