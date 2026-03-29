import { useRef } from "react";
import { useNavigate } from "react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { IssueRow } from "@/types/github";
import { parseLabels, parseAssignees, relativeTime } from "@/types/github";

interface IssueTableProps {
  issues: IssueRow[];
  projectId: string;
}

const COL = {
  number: "w-12",
  title: "flex-1 min-w-0",
  labels: "w-[180px]",
  assignee: "w-[100px]",
  updated: "w-[120px]",
};

export function IssueTable({ issues, projectId }: IssueTableProps) {
  const navigate = useNavigate();
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: issues.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 10,
  });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center h-9 px-4 border-b border-border text-xs text-muted-foreground font-medium shrink-0">
        <div className={COL.number}>#</div>
        <div className={COL.title}>Title</div>
        <div className={COL.labels}>Labels</div>
        <div className={COL.assignee}>Assignee</div>
        <div className={COL.updated}>Updated</div>
      </div>

      {/* Virtualized rows */}
      <div ref={parentRef} className="overflow-auto flex-1">
        <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const issue = issues[virtualRow.index];
            const labels = parseLabels(issue);
            const assignees = parseAssignees(issue);

            return (
              <div
                key={virtualRow.key}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                className="flex items-center px-4 border-b border-border hover:bg-muted cursor-pointer transition-colors"
                onClick={() => navigate(`/projects/${projectId}/issues/${issue.number}`)}
              >
                <div className={`${COL.number} text-xs text-muted-foreground`}>#{issue.number}</div>
                <div className={`${COL.title} text-sm font-semibold truncate pr-4`}>
                  {issue.title}
                </div>
                <div className={`${COL.labels} flex flex-wrap gap-1`}>
                  {labels.slice(0, 3).map((label) => (
                    <Badge
                      key={label.name}
                      variant="outline"
                      className="text-xs px-1.5 py-0"
                      style={{
                        borderColor: `${label.color}40`,
                        color: label.color,
                        backgroundColor: `${label.color}15`,
                      }}
                    >
                      {label.name}
                    </Badge>
                  ))}
                </div>
                <div className={COL.assignee}>
                  {assignees.length > 0 ? (
                    <div className="flex items-center gap-1">
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={assignees[0].avatar} alt={assignees[0].login} />
                        <AvatarFallback className="text-[10px]">
                          {assignees[0].login.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-xs text-muted-foreground truncate">
                        @{assignees[0].login}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>
                <div className={`${COL.updated} text-xs text-muted-foreground`}>
                  {relativeTime(issue.updated_at)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
