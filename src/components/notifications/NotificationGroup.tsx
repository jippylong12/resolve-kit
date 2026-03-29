import type { NotificationThread } from "@/bindings";

interface NotificationGroupProps {
  repositoryName: string;
  threads: NotificationThread[];
}

function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function NotificationGroup({ repositoryName, threads }: NotificationGroupProps) {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-2 px-4 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide border-b border-border">
        <span>{repositoryName}</span>
        <span className="ml-auto bg-secondary text-muted-foreground rounded-full px-1.5 py-0.5 text-[10px]">
          {threads.length}
        </span>
      </div>
      <ul>
        {threads.map((t) => (
          <li
            key={t.id}
            className={`px-4 py-3 flex items-start gap-3 border-b border-border/50 ${t.unread ? "bg-amber-500/5" : ""}`}
          >
            <div className="flex-1 min-w-0">
              <p className="text-sm text-foreground truncate">{t.subject_title}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t.reason === "mention"
                  ? "Mentioned you"
                  : t.reason === "review_requested"
                  ? "Review requested"
                  : t.reason}
                {" · "}
                {formatRelative(t.updated_at)}
              </p>
            </div>
            {t.unread && (
              <span className="mt-1 w-2 h-2 rounded-full bg-amber-500 shrink-0" />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
