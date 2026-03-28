import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, it, expect, vi } from "vitest";
import { Sidebar } from "../Sidebar";

// Mock zustand store
const mockToggle = vi.fn();
vi.mock("../../stores/ui.store", () => ({
  useUiStore: () => ({
    sidebarCollapsed: false,
    toggleSidebar: mockToggle,
  }),
}));

function renderSidebar() {
  return render(
    <MemoryRouter initialEntries={["/projects"]}>
      <Sidebar />
    </MemoryRouter>
  );
}

describe("Sidebar", () => {
  it("renders 4 nav items", () => {
    renderSidebar();
    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.getByText("Analytics")).toBeInTheDocument();
    expect(screen.getByText("Notifications")).toBeInTheDocument();
    expect(screen.getByText("Settings")).toBeInTheDocument();
  });

  it("renders ResolveKit wordmark", () => {
    renderSidebar();
    expect(screen.getByText("ResolveKit")).toBeInTheDocument();
  });

  it("calls toggleSidebar when chevron button clicked", () => {
    renderSidebar();
    fireEvent.click(screen.getByTestId("sidebar-toggle"));
    expect(mockToggle).toHaveBeenCalled();
  });
});
