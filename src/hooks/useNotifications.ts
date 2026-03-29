import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { commands } from "@/bindings";
import type { NotificationThread } from "@/bindings";
import { unwrapOr } from "@/lib/utils-result";
import { useNotificationsStore } from "@/stores/notifications.store";

export function useNotifications() {
  const seenIds = useRef(new Set<string>());
  const permissionChecked = useRef(false);
  const setThreads = useNotificationsStore((s) => s.setThreads);

  const { data: threads = [] } = useQuery<NotificationThread[]>({
    queryKey: ["notifications"],
    queryFn: async () => unwrapOr(await commands.listNotifications(), []),
    refetchInterval: 60_000,
    staleTime: 55_000,
  });

  // Permission check — once per hook mount
  useEffect(() => {
    if (permissionChecked.current) return;
    permissionChecked.current = true;
    isPermissionGranted().then(async (granted) => {
      if (!granted) {
        await requestPermission();
      }
    });
  }, []);

  // Sync threads to store
  useEffect(() => {
    setThreads(threads);
  }, [threads, setThreads]);

  // Fire OS notifications for new high-signal threads only
  useEffect(() => {
    if (threads.length === 0) return;

    const highSignal = threads.filter(
      (t) => t.reason === "mention" || t.reason === "review_requested"
    );
    const newThreads = highSignal.filter((t) => !seenIds.current.has(t.id));
    if (newThreads.length === 0) return;

    newThreads.forEach((t) => {
      seenIds.current.add(t.id);
      sendNotification({
        title: `${t.repository_name}: ${t.subject_title}`,
        body: t.reason === "mention" ? "You were mentioned" : "Review requested",
      });
    });
  }, [threads]);

  return { threads, unreadCount: threads.filter((t) => t.unread).length };
}
