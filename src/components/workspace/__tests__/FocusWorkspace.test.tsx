import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FocusWorkspace } from "@/components/workspace/FocusWorkspace";

vi.mock("@/bindings", () => ({ commands: { getIssue: vi.fn(), getComments: vi.fn() } }));
vi.mock("react-resizable-panels", () => ({
  PanelGroup: ({ children, ...props }: any) => <div data-panel-group {...props}>{children}</div>,
  Panel: ({ children }: any) => <div data-panel>{children}</div>,
  PanelResizeHandle: () => <div data-resize-handle />,
}));
vi.mock("@/components/workspace/ActionBar", () => ({
  ActionBar: () => <div data-testid="action-bar" />,
}));
vi.mock("@/components/issues/IssueDetail", () => ({
  IssueDetail: () => <div data-testid="issue-detail" />,
}));
vi.mock("@/components/terminal/TerminalPanel", () => ({
  TerminalPanel: () => <div data-testid="terminal-panel" />,
}));

const defaultProps = {
  issueId: "issue-1",
  issueNumber: 42,
  projectId: "proj-1",
  projectPath: "/home/user/project",
  repoSlug: "owner/repo",
};

function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
}

describe("FocusWorkspace", () => {
  it("renders a PanelGroup container", () => {
    render(<FocusWorkspace {...defaultProps} />, { wrapper: createWrapper() });
    expect(document.querySelector("[data-panel-group]")).toBeTruthy();
  });

  it("renders a PanelResizeHandle", () => {
    render(<FocusWorkspace {...defaultProps} />, { wrapper: createWrapper() });
    expect(document.querySelector("[data-resize-handle]")).toBeTruthy();
  });

  it("renders two panels", () => {
    render(<FocusWorkspace {...defaultProps} />, { wrapper: createWrapper() });
    expect(document.querySelectorAll("[data-panel]").length).toBeGreaterThanOrEqual(2);
  });
});
