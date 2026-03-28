import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ActionBar } from "@/components/workspace/ActionBar";

vi.mock("@tauri-apps/plugin-opener");
vi.mock("@/bindings", () => ({ commands: { createBranch: vi.fn(), createPr: vi.fn() } }));

import { openPath } from "@tauri-apps/plugin-opener";

const defaultProps = {
  issueNumber: 42,
  repoSlug: "owner/repo",
  projectPath: "/home/user/project",
};

describe("ActionBar", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders Create Branch button", () => {
    render(<ActionBar {...defaultProps} />);
    expect(screen.getByRole("button", { name: /create branch/i })).toBeTruthy();
  });

  it("renders Create PR button", () => {
    render(<ActionBar {...defaultProps} />);
    expect(screen.getByRole("button", { name: /create pr/i })).toBeTruthy();
  });

  it("renders Open in Editor button", () => {
    render(<ActionBar {...defaultProps} />);
    expect(screen.getByRole("button", { name: /open in editor/i })).toBeTruthy();
  });

  it("clicking Open in Editor calls openPath with projectPath", async () => {
    render(<ActionBar {...defaultProps} />);
    fireEvent.click(screen.getByRole("button", { name: /open in editor/i }));
    await vi.runAllTimersAsync();
    expect(openPath).toHaveBeenCalledWith("/home/user/project", expect.anything());
  });
});
