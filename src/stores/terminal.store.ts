import { create } from "zustand";
import { killPty } from "@/lib/pty-registry";

export interface TerminalTab {
  id: string;
  projectPath: string;
  shellName: string;
  cwd: string;
  isAlive: boolean;
  /** If set, spawn this command instead of a bare shell */
  initialCommand?: string;
  /** Issue number this tab is associated with */
  issueNumber?: number;
}

interface TerminalStore {
  tabs: TerminalTab[];
  activeTabId: string | null;
  addTab: (projectPath: string, opts?: { initialCommand?: string; issueNumber?: number }) => string;
  closeTab: (tabId: string) => void;
  clearTabs: () => void;
  setActiveTab: (tabId: string) => void;
  markTabDead: (tabId: string) => void;
}

function detectShellName(): string {
  try {
    const shellPath =
      (window as { process?: { env?: { SHELL?: string } } })?.process?.env
        ?.SHELL ?? "";
    const parts = shellPath.split("/");
    if (shellPath) return parts[parts.length - 1] ?? "shell";
  } catch {
    // ignore
  }
  return "shell";
}

export const useTerminalStore = create<TerminalStore>((set, get) => ({
  tabs: [],
  activeTabId: null,
  addTab: (projectPath: string, opts?: { initialCommand?: string; issueNumber?: number }) => {
    const id = crypto.randomUUID();
    const shellName = detectShellName();
    const tab: TerminalTab = {
      id,
      projectPath,
      shellName,
      cwd: projectPath,
      isAlive: true,
      initialCommand: opts?.initialCommand,
      issueNumber: opts?.issueNumber,
    };
    set((s) => ({ tabs: [...s.tabs, tab], activeTabId: id }));
    return id;
  },
  closeTab: (tabId: string) => {
    killPty(tabId);
    const { tabs, activeTabId } = get();
    const remaining = tabs.filter((t) => t.id !== tabId);
    const newActive =
      activeTabId === tabId ? (remaining[remaining.length - 1]?.id ?? null) : activeTabId;
    set({ tabs: remaining, activeTabId: newActive });
  },
  clearTabs: () => {
    const { tabs } = get();
    for (const tab of tabs) {
      killPty(tab.id);
    }
    set({ tabs: [], activeTabId: null });
  },
  setActiveTab: (tabId: string) => set({ activeTabId: tabId }),
  markTabDead: (tabId: string) =>
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, isAlive: false } : t)),
    })),
}));
