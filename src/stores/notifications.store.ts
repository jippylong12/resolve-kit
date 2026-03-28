import { create } from "zustand";
import type { NotificationThread } from "@/bindings";

interface NotificationsState {
  threads: NotificationThread[];
  unreadCount: number;
  setThreads: (threads: NotificationThread[]) => void;
}

export const useNotificationsStore = create<NotificationsState>((set) => ({
  threads: [],
  unreadCount: 0,
  setThreads: (threads) =>
    set({
      threads,
      unreadCount: threads.filter((t) => t.unread).length,
    }),
}));
