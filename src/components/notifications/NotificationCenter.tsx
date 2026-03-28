import type { NotificationThread } from "@/bindings";
import { NotificationGroup } from "./NotificationGroup";

interface NotificationCenterProps {
  threads: NotificationThread[];
}

export function NotificationCenter({ threads }: NotificationCenterProps) {
  if (threads.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
        <p className="text-sm">No notifications</p>
        <p className="text-xs mt-1">You're all caught up</p>
      </div>
    );
  }

  // Group by repository
  const groups = new Map<string, NotificationThread[]>();
  for (const t of threads) {
    const key = t.repository_full_name;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(t);
  }

  // Sort groups: repos with unread first
  const sortedGroups = [...groups.entries()].sort(([, a], [, b]) => {
    const aUnread = a.some((t) => t.unread) ? 1 : 0;
    const bUnread = b.some((t) => t.unread) ? 1 : 0;
    return bUnread - aUnread;
  });

  return (
    <div>
      {sortedGroups.map(([fullName, groupThreads]) => (
        <NotificationGroup
          key={fullName}
          repositoryName={groupThreads[0].repository_name}
          threads={groupThreads}
        />
      ))}
    </div>
  );
}
