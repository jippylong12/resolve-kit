import { useEffect, useRef, useMemo, useCallback } from "react";
import { useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import type { IssueRow, LabelRow, MilestoneRow, IssueFilters as BindingIssueFilters } from "@/bindings";
import { unwrapOr } from "@/lib/utils-result";
import { useIssuesStore } from "@/stores/issues.store";
import { useProjectsStore } from "@/stores/projects.store";
import { IssueTable } from "@/components/issues/IssueTable";
import { IssueKanban } from "@/components/issues/IssueKanban";
import { IssueFilterBar } from "@/components/issues/IssueFilterBar";
import { splitComma } from "@/types/github";
import { useDebounce } from "@/hooks/useDebounce";

export default function IssueListPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { filters, viewMode, setFilters, setViewMode } = useIssuesStore();
  const { isSyncing, setSyncing } = useProjectsStore();
  const searchRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();

  // Debounced keyword for SQL filter (300ms)
  const debouncedKeyword = useDebounce(filters.keyword ?? "", 300);

  const effectiveFilters = { ...filters, keyword: debouncedKeyword || null } as BindingIssueFilters;

  const { data: issues = [], isLoading } = useQuery({
    queryKey: ["issues", projectId, effectiveFilters],
    queryFn: async () => unwrapOr(await commands.listIssues(projectId!, effectiveFilters), []) as IssueRow[],
    enabled: !!projectId,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const { data: labels = [] } = useQuery({
    queryKey: ["labels", projectId],
    queryFn: async () => unwrapOr(await commands.getLabels(projectId!), []) as LabelRow[],
    enabled: !!projectId,
    staleTime: 300_000,
  });

  const { data: milestones = [] } = useQuery({
    queryKey: ["milestones", projectId],
    queryFn: async () => unwrapOr(await commands.getMilestones(projectId!), []) as MilestoneRow[],
    enabled: !!projectId,
    staleTime: 300_000,
  });

  // Unique assignees from current issue list
  const assignees = useMemo(() => {
    const logins = new Set<string>();
    issues.forEach((i) => splitComma(i.assignee_logins).forEach((l) => logins.add(l)));
    return Array.from(logins).sort();
  }, [issues]);

  const syncing = projectId ? isSyncing.has(projectId) : false;

  const handleSync = useCallback(async () => {
    if (!projectId) return;
    setSyncing(projectId, true);
    try {
      await commands.syncIssues(projectId);
      queryClient.invalidateQueries({ queryKey: ["issues", projectId] });
      queryClient.invalidateQueries({ queryKey: ["labels", projectId] });
    } catch {
      toast.error("Sync failed — retry");
    } finally {
      setSyncing(projectId, false);
    }
  }, [projectId, setSyncing, queryClient]);

  // Keyboard shortcuts: F = focus search, V = toggle view
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "v" || e.key === "V") {
        setViewMode(viewMode === "table" ? "kanban" : "table");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [viewMode, setViewMode]);

  if (!projectId) return null;

  return (
    <div className="flex flex-col h-full p-8 gap-4">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <h1 className="text-xl font-semibold">Issues</h1>
        {syncing && (
          <span className="text-sm text-muted-foreground flex items-center gap-1.5">
            <RefreshCw className="h-4 w-4 animate-spin text-amber-500" />
            Syncing...
          </span>
        )}
      </div>

      {/* Filter bar */}
      <div className="shrink-0 border-b border-border pb-2">
        <IssueFilterBar
          projectId={projectId}
          labels={labels}
          milestones={milestones}
          assignees={assignees}
          isSyncing={syncing}
          onSync={handleSync}
          onKeywordChange={(kw) => setFilters({ keyword: kw || undefined })}
          focusRef={searchRef}
        />
      </div>

      {/* Issue list */}
      <div className="flex-1 min-h-0">
        {isLoading ? (
          <div className="space-y-2 pt-2">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-11 bg-muted rounded animate-pulse" />
            ))}
          </div>
        ) : issues.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <h3 className="text-lg font-semibold">No issues found</h3>
            <p className="text-sm text-muted-foreground">
              {Object.values(effectiveFilters).some(Boolean)
                ? "No issues match your filters. Try adjusting them."
                : "This project has no open issues."}
            </p>
          </div>
        ) : viewMode === "table" ? (
          <IssueTable issues={issues} projectId={projectId} />
        ) : (
          <IssueKanban issues={issues} projectId={projectId} />
        )}
      </div>
    </div>
  );
}
