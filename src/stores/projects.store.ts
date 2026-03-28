import { create } from "zustand";
import type { ProjectRow } from "@/types/github";

interface ProjectsState {
  projects: ProjectRow[];
  activeProjectId: string | null;
  isSyncing: Set<string>;  // project IDs currently syncing
  setProjects: (projects: ProjectRow[]) => void;
  setActiveProject: (id: string | null) => void;
  setSyncing: (id: string, syncing: boolean) => void;
}

export const useProjectsStore = create<ProjectsState>((set) => ({
  projects: [],
  activeProjectId: null,
  isSyncing: new Set(),
  setProjects: (projects) => set({ projects }),
  setActiveProject: (id) => set({ activeProjectId: id }),
  setSyncing: (id, syncing) =>
    set((state) => {
      const next = new Set(state.isSyncing);
      if (syncing) next.add(id);
      else next.delete(id);
      return { isSyncing: next };
    }),
}));
