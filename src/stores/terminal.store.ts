import { create } from "zustand";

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

export interface PanelRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface TerminalStore {
  tabs: TerminalTab[];
  activeTabId: string | null;
  /** Position of the terminal panel area in FocusWorkspace */
  panelRect: PanelRect | null;
  addTab: (projectPath: string, opts?: { initialCommand?: string; issueNumber?: number }) => string;
  closeTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  markTabDead: (tabId: string) => void;
  setPanelRect: (rect: PanelRect | null) => void;
}

function detectShellName(): string {
  // In browser/Tauri WebView, process.env is undefined — default to "shell"
  // Actual shell resolution happens at PTY spawn time via platform detection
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
  panelRect: null,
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
    const { tabs, activeTabId } = get();
    const remaining = tabs.filter((t) => t.id !== tabId);
    const newActive =
      activeTabId === tabId ? (remaining[remaining.length - 1]?.id ?? null) : activeTabId;
    set({ tabs: remaining, activeTabId: newActive });
  },
  setActiveTab: (tabId: string) => set({ activeTabId: tabId }),
  markTabDead: (tabId: string) =>
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, isAlive: false } : t)),
    })),
  setPanelRect: (rect: PanelRect | null) => set({ panelRect: rect }),
}));
