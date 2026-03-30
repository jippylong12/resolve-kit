import { create } from "zustand";
import { load } from "@tauri-apps/plugin-store";
import type { IssueFilters } from "@/types/github";

type IssueViewMode = "table" | "kanban";

interface PerProjectPrefs {
  sort_by: string;
  sort_dir: string;
  viewMode: IssueViewMode;
}

interface IssuesState {
  filters: IssueFilters;
  viewMode: IssueViewMode;
  currentProjectId: string | null;
  setFilters: (filters: Partial<IssueFilters>) => void;
  clearFilters: () => void;
  setViewMode: (mode: IssueViewMode) => void;
  /** Load persisted sort/view prefs for a project, or apply defaults */
  loadProjectPrefs: (projectId: string) => Promise<void>;
}

const DEFAULT_FILTERS: IssueFilters = {
  state: "OPEN",
  sort_by: "created_at",
  sort_dir: "ASC",
};

async function saveProjectPrefs(projectId: string, prefs: PerProjectPrefs) {
  const store = await load("settings.json");
  await store.set(`issuePrefs:${projectId}`, prefs);
  await store.save();
}

async function getProjectPrefs(projectId: string): Promise<PerProjectPrefs | null> {
  const store = await load("settings.json");
  return (await store.get<PerProjectPrefs>(`issuePrefs:${projectId}`)) ?? null;
}

export const useIssuesStore = create<IssuesState>((set, get) => ({
  filters: DEFAULT_FILTERS,
  viewMode: "table",
  currentProjectId: null,

  setFilters: (partial) => {
    set((state) => ({ filters: { ...state.filters, ...partial } }));
    // Persist sort changes per project
    const { currentProjectId } = get();
    if (currentProjectId && (partial.sort_by || partial.sort_dir)) {
      const { filters, viewMode } = get();
      saveProjectPrefs(currentProjectId, {
        sort_by: filters.sort_by ?? "created_at",
        sort_dir: filters.sort_dir ?? "ASC",
        viewMode,
      });
    }
  },

  clearFilters: () => set({ filters: DEFAULT_FILTERS }),

  setViewMode: (mode) => {
    set({ viewMode: mode });
    const { currentProjectId, filters } = get();
    if (currentProjectId) {
      saveProjectPrefs(currentProjectId, {
        sort_by: filters.sort_by ?? "created_at",
        sort_dir: filters.sort_dir ?? "ASC",
        viewMode: mode,
      });
    }
  },

  loadProjectPrefs: async (projectId: string) => {
    set({ currentProjectId: projectId });
    const prefs = await getProjectPrefs(projectId);
    if (prefs) {
      set((state) => ({
        filters: {
          ...state.filters,
          sort_by: prefs.sort_by,
          sort_dir: prefs.sort_dir,
        },
        viewMode: prefs.viewMode,
      }));
    } else {
      // Apply defaults for new projects
      set((state) => ({
        filters: {
          ...state.filters,
          sort_by: "created_at",
          sort_dir: "ASC",
        },
        viewMode: "table",
      }));
    }
  },
}));
