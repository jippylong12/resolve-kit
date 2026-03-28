import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { MemoryRouter } from "react-router";
import { KeyboardShortcutOverlay } from "../KeyboardShortcutOverlay";

function renderOverlay() {
  return render(
    <MemoryRouter>
      <KeyboardShortcutOverlay />
    </MemoryRouter>
  );
}

describe("KeyboardShortcutOverlay", () => {
  it("is closed by default", () => {
    renderOverlay();
    expect(screen.queryByText("Keyboard Shortcuts")).not.toBeInTheDocument();
  });

  it("opens when ? key is pressed", () => {
    renderOverlay();
    fireEvent.keyDown(window, { key: "?" });
    expect(screen.getByText("Keyboard Shortcuts")).toBeInTheDocument();
  });

  it("does not open when ? key pressed in INPUT", () => {
    renderOverlay();
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();
    fireEvent.keyDown(input, { key: "?", target: input });
    expect(screen.queryByText("Keyboard Shortcuts")).not.toBeInTheDocument();
    input.remove();
  });

  it("lists Open keyboard shortcut overlay description", () => {
    renderOverlay();
    fireEvent.keyDown(window, { key: "?" });
    expect(
      screen.getByText("Open keyboard shortcut overlay")
    ).toBeInTheDocument();
  });

  it("lists Open Settings description", () => {
    renderOverlay();
    fireEvent.keyDown(window, { key: "?" });
    expect(screen.getByText("Open Settings")).toBeInTheDocument();
  });
});
