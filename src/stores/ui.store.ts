import { create } from "zustand";

type IssueView = "table" | "kanban";

interface UiState {
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  // Phase 2: persisted issue view preference (session only — not to disk in Phase 2)
  issueView: IssueView;
  setIssueView: (view: IssueView) => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  issueView: "table",
  setIssueView: (view) => set({ issueView: view }),
}));
