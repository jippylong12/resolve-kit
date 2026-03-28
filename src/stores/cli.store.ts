import { create } from "zustand";

export interface CliStatus {
  found: boolean;
  path: string | null;
  auth_ok: boolean | null;
}

interface CliState {
  gh: CliStatus | null;
  claude: CliStatus | null;
  loading: boolean;
  ghBannerDismissed: boolean;
  claudeBannerDismissed: boolean;
  setGh: (status: CliStatus) => void;
  setClaude: (status: CliStatus) => void;
  setLoading: (loading: boolean) => void;
  dismissGhBanner: () => void;
  dismissClaudeBanner: () => void;
}

export const useCliStore = create<CliState>((set) => ({
  gh: null,
  claude: null,
  loading: true,
  ghBannerDismissed: false,
  claudeBannerDismissed: false,
  setGh: (status) => set({ gh: status }),
  setClaude: (status) => set({ claude: status }),
  setLoading: (loading) => set({ loading }),
  dismissGhBanner: () => set({ ghBannerDismissed: true }),
  dismissClaudeBanner: () => set({ claudeBannerDismissed: true }),
}));
