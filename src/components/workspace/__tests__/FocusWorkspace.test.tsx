import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { FocusWorkspace } from "@/components/workspace/FocusWorkspace";

vi.mock("@/bindings", () => ({ commands: { getIssue: vi.fn(), getComments: vi.fn() } }));
vi.mock("react-resizable-panels", () => ({
  PanelGroup: ({ children, ...props }: any) => <div data-panel-group {...props}>{children}</div>,
  Panel: ({ children }: any) => <div data-panel>{children}</div>,
  PanelResizeHandle: () => <div data-resize-handle />,
}));

const defaultProps = {
  issueId: "issue-1",
  issueNumber: 42,
  projectId: "proj-1",
  projectPath: "/home/user/project",
  repoSlug: "owner/repo",
};

describe("FocusWorkspace", () => {
  it("renders a PanelGroup container", () => {
    render(<FocusWorkspace {...defaultProps} />);
    expect(document.querySelector("[data-panel-group]")).toBeTruthy();
  });

  it("renders a PanelResizeHandle", () => {
    render(<FocusWorkspace {...defaultProps} />);
    expect(document.querySelector("[data-resize-handle]")).toBeTruthy();
  });

  it("renders two panels", () => {
    render(<FocusWorkspace {...defaultProps} />);
    expect(document.querySelectorAll("[data-panel]").length).toBeGreaterThanOrEqual(2);
  });
});
