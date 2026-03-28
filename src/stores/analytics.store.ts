import { create } from "zustand";

interface AnalyticsState {
  timeRange: string; // "7" | "30" | "90" | "-1"
  setTimeRange: (range: string) => void;
}

export const useAnalyticsStore = create<AnalyticsState>((set) => ({
  timeRange: "30",
  setTimeRange: (timeRange) => set({ timeRange }),
}));
