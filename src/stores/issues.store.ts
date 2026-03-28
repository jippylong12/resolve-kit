import { create } from "zustand";
import type { IssueFilters } from "@/types/github";

type IssueViewMode = "table" | "kanban";

interface IssuesState {
  filters: IssueFilters;
  viewMode: IssueViewMode;
  setFilters: (filters: Partial<IssueFilters>) => void;
  clearFilters: () => void;
  setViewMode: (mode: IssueViewMode) => void;
}

const DEFAULT_FILTERS: IssueFilters = {
  state: "OPEN",
  sort_by: "updated_at",
  sort_dir: "DESC",
};

export const useIssuesStore = create<IssuesState>((set) => ({
  filters: DEFAULT_FILTERS,
  viewMode: "table",
  setFilters: (partial) =>
    set((state) => ({ filters: { ...state.filters, ...partial } })),
  clearFilters: () => set({ filters: DEFAULT_FILTERS }),
  setViewMode: (mode) => set({ viewMode: mode }),
}));
