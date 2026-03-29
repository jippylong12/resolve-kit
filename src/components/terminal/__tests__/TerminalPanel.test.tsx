import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../TerminalPane", () => ({
  TerminalPane: ({ tabId, isActive }: { tabId: string; isActive: boolean }) => (
    <div data-testid="terminal-pane" data-tab-id={tabId} data-active={isActive} />
  ),
}));

const mockAddTab = vi.fn();
const mockCloseTab = vi.fn();
const mockSetActiveTab = vi.fn();

const createMockStore = (overrides: Partial<{
  tabs: Array<{ id: string; shellName: string; cwd: string; projectPath: string; isAlive: boolean }>;
  activeTabId: string | null;
}> = {}) => ({
  tabs: [],
  activeTabId: null,
  addTab: mockAddTab,
  closeTab: mockCloseTab,
  setActiveTab: mockSetActiveTab,
  markTabDead: vi.fn(),
  ...overrides,
});

vi.mock("../../../stores/terminal.store", () => ({
  useTerminalStore: vi.fn((selector: (s: ReturnType<typeof createMockStore>) => unknown) =>
    selector(createMockStore())
  ),
}));

import { useTerminalStore } from "../../../stores/terminal.store";
import { TerminalPanel } from "../TerminalPanel";

function setStoreState(state: Parameters<typeof createMockStore>[0]) {
  (useTerminalStore as unknown as ReturnType<typeof vi.fn>).mockImplementation(
    (selector: (s: ReturnType<typeof createMockStore>) => unknown) =>
      selector(createMockStore(state))
  );
}

describe("TerminalPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setStoreState({});
  });

  describe("empty state", () => {
    it("renders an 'Open Terminal' button when there are no tabs", () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      expect(screen.getByText(/open terminal/i)).toBeTruthy();
    });

    it("clicking 'Open Terminal' calls addTab with projectPath", () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      fireEvent.click(screen.getByText(/open terminal/i));
      expect(mockAddTab).toHaveBeenCalledWith("/projects/foo");
    });
  });

  describe("tab strip", () => {
    const tabs = [
      { id: "tab-1", shellName: "zsh", cwd: "/projects/foo", projectPath: "/projects/foo", isAlive: true },
      { id: "tab-2", shellName: "bash", cwd: "/projects/bar", projectPath: "/projects/bar", isAlive: false },
    ];

    beforeEach(() => {
      setStoreState({ tabs, activeTabId: "tab-1" });
    });

    it("renders a tab for each item", () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      expect(screen.getByText(/zsh/)).toBeTruthy();
      expect(screen.getByText(/bash/)).toBeTruthy();
    });

    it("renders a + button", () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      // Plus button should be present — look for a button without text or with aria-label
      const plusBtn = document.querySelector("[data-testid='add-tab-btn']");
      expect(plusBtn).toBeTruthy();
    });

    it("clicking + button calls addTab with projectPath", () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      const plusBtn = document.querySelector<HTMLButtonElement>("[data-testid='add-tab-btn']");
      expect(plusBtn).toBeTruthy();
      fireEvent.click(plusBtn!);
      expect(mockAddTab).toHaveBeenCalledWith("/projects/foo");
    });

    it("clicking a tab calls setActiveTab with tab id", () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      fireEvent.click(screen.getByText(/bash/));
      expect(mockSetActiveTab).toHaveBeenCalledWith("tab-2");
    });

    it("renders TerminalPane for each tab", () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      const panes = screen.getAllByTestId("terminal-pane");
      expect(panes).toHaveLength(2);
    });

    it("active tab pane has isActive=true; inactive has isActive=false", () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      const panes = screen.getAllByTestId("terminal-pane");
      const activePane = panes.find((p) => p.dataset.tabId === "tab-1");
      const inactivePane = panes.find((p) => p.dataset.tabId === "tab-2");
      expect(activePane?.dataset.active).toBe("true");
      expect(inactivePane?.dataset.active).toBe("false");
    });

    it("truncates cwd longer than 20 chars", () => {
      setStoreState({
        tabs: [{ id: "tab-1", shellName: "zsh", cwd: "/very/long/path/that/overflows", projectPath: "/projects/foo", isAlive: true }],
        activeTabId: "tab-1",
      });
      render(<TerminalPanel projectPath="/projects/foo" />);
      expect(screen.getByText(/\.\.\./)).toBeTruthy();
    });
  });

  describe("close tab — dead tab (isAlive=false)", () => {
    it("clicking × on a dead tab calls closeTab immediately", () => {
      setStoreState({
        tabs: [{ id: "tab-1", shellName: "zsh", cwd: "/projects/foo", projectPath: "/projects/foo", isAlive: false }],
        activeTabId: "tab-1",
      });
      render(<TerminalPanel projectPath="/projects/foo" />);
      const closeBtn = document.querySelector<HTMLButtonElement>("[data-testid='close-tab-tab-1']");
      expect(closeBtn).toBeTruthy();
      fireEvent.click(closeBtn!);
      expect(mockCloseTab).toHaveBeenCalledWith("tab-1");
    });

    it("does not open a dialog for a dead tab", () => {
      setStoreState({
        tabs: [{ id: "tab-1", shellName: "zsh", cwd: "/projects/foo", projectPath: "/projects/foo", isAlive: false }],
        activeTabId: "tab-1",
      });
      render(<TerminalPanel projectPath="/projects/foo" />);
      const closeBtn = document.querySelector<HTMLButtonElement>("[data-testid='close-tab-tab-1']");
      fireEvent.click(closeBtn!);
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  describe("close tab — alive tab (isAlive=true)", () => {
    beforeEach(() => {
      setStoreState({
        tabs: [{ id: "tab-1", shellName: "zsh", cwd: "/projects/foo", projectPath: "/projects/foo", isAlive: true }],
        activeTabId: "tab-1",
      });
    });

    it("clicking × on alive tab opens a confirmation dialog", async () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      const closeBtn = document.querySelector<HTMLButtonElement>("[data-testid='close-tab-tab-1']");
      await act(async () => {
        fireEvent.click(closeBtn!);
      });
      expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("clicking Confirm in dialog calls closeTab", async () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      const closeBtn = document.querySelector<HTMLButtonElement>("[data-testid='close-tab-tab-1']");
      await act(async () => {
        fireEvent.click(closeBtn!);
      });
      const confirmBtn = screen.getByTestId("confirm-close-tab");
      await act(async () => {
        fireEvent.click(confirmBtn);
      });
      expect(mockCloseTab).toHaveBeenCalledWith("tab-1");
    });

    it("clicking Cancel in dialog does NOT call closeTab", async () => {
      render(<TerminalPanel projectPath="/projects/foo" />);
      const closeBtn = document.querySelector<HTMLButtonElement>("[data-testid='close-tab-tab-1']");
      await act(async () => {
        fireEvent.click(closeBtn!);
      });
      const cancelBtn = screen.getByTestId("cancel-close-tab");
      await act(async () => {
        fireEvent.click(cancelBtn);
      });
      expect(mockCloseTab).not.toHaveBeenCalled();
    });
  });
});
