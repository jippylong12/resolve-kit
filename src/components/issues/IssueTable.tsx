import { useRef, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { unwrap } from "@/lib/utils-result";
import type { IssueRow } from "@/types/github";
import { parseLabels, parseAssignees, relativeTime } from "@/types/github";

const RESOLUTION_DISPLAY: Record<string, { icon: typeof Clock; color: string; label: string }> = {
  pending: { icon: Clock, color: "text-muted-foreground", label: "Open" },
  in_progress: { icon: Loader2, color: "text-amber-500", label: "In Progress" },
  complete: { icon: CheckCircle2, color: "text-green-500", label: "Complete" },
  not_viable: { icon: XCircle, color: "text-red-400", label: "Not Viable" },
};

interface IssueTableProps {
  issues: IssueRow[];
  projectId: string;
}

const COL = {
  number: "w-12",
  status: "w-[90px]",
  title: "flex-1 min-w-0",
  labels: "w-[180px]",
  assignee: "w-[100px]",
  updated: "w-[120px]",
};

export function IssueTable({ issues, projectId }: IssueTableProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const parentRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const virtualizer = useVirtualizer({
    count: issues.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 10,
  });

  const setResolution = useCallback(async (issue: IssueRow, resolution: string) => {
    try {
      unwrap(await commands.setIssueResolution(projectId, issue.number, resolution));
      queryClient.invalidateQueries({ queryKey: ["issues", projectId] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      const label = RESOLUTION_DISPLAY[resolution]?.label ?? resolution;
      toast.success(`#${issue.number} → ${label}`);
    } catch (err) {
      toast.error(`Failed: ${err instanceof Error ? err.message : err}`);
    }
  }, [projectId, queryClient]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const selected = selectedIndex >= 0 && selectedIndex < issues.length ? issues[selectedIndex] : null;

      switch (e.key) {
        case "j":
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((i) => Math.min(i + 1, issues.length - 1));
          break;
        case "k":
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((i) => Math.max(i - 1, 0));
          break;
        case "Enter":
          if (selected) navigate(`/projects/${projectId}/issues/${selected.number}`);
          break;
        case "c":
          if (selected) setResolution(selected, "complete");
          break;
        case "x":
          if (selected) setResolution(selected, "not_viable");
          break;
        case "o":
          if (selected) setResolution(selected, "pending");
          break;
        case "i":
          if (selected) setResolution(selected, "in_progress");
          break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selectedIndex, issues, projectId, navigate, setResolution]);

  // Scroll selected row into view
  useEffect(() => {
    if (selectedIndex >= 0) {
      virtualizer.scrollToIndex(selectedIndex, { align: "auto" });
    }
  }, [selectedIndex, virtualizer]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center h-9 px-4 border-b border-border text-xs text-muted-foreground font-medium shrink-0">
        <div className={COL.number}>#</div>
        <div className={COL.status}>Status</div>
        <div className={COL.title}>Title</div>
        <div className={COL.labels}>Labels</div>
        <div className={COL.assignee}>Assignee</div>
        <div className={COL.updated}>Updated</div>
      </div>

      {/* Shortcuts hint */}
      <div className="flex items-center gap-4 px-4 py-1 text-[10px] text-muted-foreground border-b border-border shrink-0">
        <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">j/k</kbd> navigate</span>
        <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">Enter</kbd> open</span>
        <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">c</kbd> complete</span>
        <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">x</kbd> not viable</span>
        <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">o</kbd> open</span>
        <span><kbd className="px-1 py-0.5 rounded bg-muted font-mono">i</kbd> in progress</span>
      </div>

      {/* Virtualized rows */}
      <div ref={parentRef} className="overflow-auto flex-1">
        <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const issue = issues[virtualRow.index];
            const labels = parseLabels(issue);
            const assignees = parseAssignees(issue);
            const isSelected = virtualRow.index === selectedIndex;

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
                className={`flex items-center px-4 border-b border-border cursor-pointer transition-colors ${
                  isSelected ? "bg-amber-500/10 border-l-2 border-l-amber-500" : "hover:bg-muted"
                }`}
                onClick={() => {
                  setSelectedIndex(virtualRow.index);
                }}
                onDoubleClick={() => navigate(`/projects/${projectId}/issues/${issue.number}`)}
              >
                <div className={`${COL.number} text-xs text-muted-foreground`}>#{issue.number}</div>
                <div className={COL.status}>
                  {(() => {
                    const res = RESOLUTION_DISPLAY[issue.resolution] ?? RESOLUTION_DISPLAY.pending;
                    const Icon = res.icon;
                    return (
                      <span className={`flex items-center gap-1 text-xs ${res.color}`}>
                        <Icon className="h-3.5 w-3.5" />
                        {res.label}
                      </span>
                    );
                  })()}
                </div>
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
