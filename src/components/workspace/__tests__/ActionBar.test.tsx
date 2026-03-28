import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ActionBar } from "@/components/workspace/ActionBar";

vi.mock("@tauri-apps/plugin-opener");
vi.mock("@tauri-apps/plugin-store", () => ({
  load: vi.fn().mockResolvedValue({
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
    save: vi.fn().mockResolvedValue(undefined),
  }),
}));
vi.mock("@/bindings", () => ({ commands: { createBranch: vi.fn(), createPr: vi.fn() } }));

import { openPath } from "@tauri-apps/plugin-opener";

const defaultProps = {
  issueNumber: 42,
  repoSlug: "owner/repo",
  projectPath: "/home/user/project",
};

function renderActionBar(props = defaultProps) {
  return render(
    <MemoryRouter>
      <ActionBar {...props} />
    </MemoryRouter>
  );
}

describe("ActionBar", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders Create Branch button", () => {
    renderActionBar();
    expect(screen.getByRole("button", { name: /create branch/i })).toBeTruthy();
  });

  it("renders Create PR button", () => {
    renderActionBar();
    expect(screen.getByRole("button", { name: /create pr/i })).toBeTruthy();
  });

  it("renders Open in Editor button", () => {
    renderActionBar();
    expect(screen.getByRole("button", { name: /open in editor/i })).toBeTruthy();
  });

  it("clicking Open in Editor calls openPath with projectPath", async () => {
    renderActionBar();
    fireEvent.click(screen.getByRole("button", { name: /open in editor/i }));
    // openPath is async — flush microtasks
    await new Promise((r) => setTimeout(r, 0));
    expect(openPath).toHaveBeenCalledWith("/home/user/project", expect.toSatisfy((v: unknown) => v === undefined || typeof v === "string"));
  });
});
