import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import AnalyticsPage from "../analytics"; // does not exist with full implementation yet

vi.mock("../../stores/analytics.store", () => ({
  useAnalyticsStore: vi.fn(() => ({ timeRange: "30", setTimeRange: vi.fn() })),
}));

describe("AnalyticsPage", () => {
  it("renders per-project analytics section", () => {
    render(<AnalyticsPage />);
    expect(screen.getByText(/analytics/i)).toBeInTheDocument();
  });

  it("renders all-projects aggregate section", () => {
    render(<AnalyticsPage />);
    expect(screen.getByTestId("all-projects-section")).toBeInTheDocument();
  });
});
