import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { LabelDistributionChart } from "../LabelDistributionChart"; // does not exist yet

describe("LabelDistributionChart", () => {
  it("renders bar chart with label data", () => {
    const data = [
      { name: "bug", color: "d73a4a", issue_count: 5 },
      { name: "feature", color: "0075ca", issue_count: 3 },
    ];
    render(<LabelDistributionChart data={data} />);
    expect(screen.getByTestId("bar-chart")).toBeInTheDocument();
  });
});
