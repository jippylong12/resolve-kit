import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Focus } from "lucide-react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { unwrap, unwrapOr } from "@/lib/utils-result";
import { IssueDetail } from "@/components/issues/IssueDetail";
import { SessionHistoryPanel } from "@/components/sessions";
import { useProjectsStore } from "@/stores/projects.store";

export default function IssueDetailPage() {
  const { projectId, issueNumber } = useParams<{ projectId: string; issueNumber: string }>();
  const navigate = useNavigate();
  const number = parseInt(issueNumber ?? "0", 10);

  const { data: issue, isLoading: issueLoading, error } = useQuery({
    queryKey: ["issue", projectId, number],
    queryFn: async () => unwrap(await commands.getIssue(projectId!, number)),
    enabled: !!projectId && !!number,
    staleTime: 60_000,
  });

  const { data: comments = [], isLoading: commentsLoading } = useQuery({
    queryKey: ["comments", projectId, number],
    queryFn: async () => unwrapOr(await commands.getComments(projectId!, number), []),
    enabled: !!projectId && !!number,
    staleTime: 30_000,
  });

  // Derive repoSlug from issue URL (e.g. "https://github.com/owner/repo/issues/42" -> "owner/repo")
  const repoSlug = issue?.url
    ? issue.url.replace(/\/issues\/\d+$/, "").replace("https://github.com/", "")
    : "";

  // Project path for Focus mode navigation
  const projectPath = useProjectsStore((s) => s.projects.find((p) => p.id === projectId)?.local_path ?? "");
  const queryClient = useQueryClient();

  const setResolution = useCallback(async (resolution: string) => {
    if (!projectId || !number) return;
    try {
      unwrap(await commands.setIssueResolution(projectId, number, resolution));
      queryClient.invalidateQueries({ queryKey: ["issue", projectId, number] });
      queryClient.invalidateQueries({ queryKey: ["issues", projectId] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      const labels: Record<string, string> = { complete: "Complete", not_viable: "Not Viable", pending: "Open", in_progress: "In Progress" };
      toast.success(`Marked as ${labels[resolution] ?? resolution}`);
    } catch (err) {
      toast.error(`Failed: ${err instanceof Error ? err.message : err}`);
    }
  }, [projectId, number, queryClient]);

  // Keyboard shortcuts: c=complete, x=not viable, o=open, i=in progress
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      switch (e.key) {
        case "c": setResolution("complete"); break;
        case "x": setResolution("not_viable"); break;
        case "o": setResolution("pending"); break;
        case "i": setResolution("in_progress"); break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setResolution]);

  // Tab state
  const [activeTab, setActiveTab] = useState<"detail" | "sessions">("detail");

  return (
    <div className="flex flex-col h-full">
      {/* Back navigation */}
      <div className="shrink-0 px-8 py-3 border-b border-border flex items-center">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to issues
        </Button>
        {issue && (
          <Button
            variant="default"
            size="sm"
            className="gap-1.5 text-sm ml-auto bg-amber-500 hover:bg-amber-600 text-black"
            onClick={() => navigate(`/projects/${projectId}/issues/${issueNumber}/focus`)}
          >
            <Focus className="h-4 w-4" />
            Focus
          </Button>
        )}
      </div>

      {/* Tab bar — only show when issue is loaded */}
      {issue && (
        <div className="shrink-0 px-8 pt-2 flex items-center gap-6 border-b border-border">
          <button
            className={`pb-2 text-sm font-medium border-b-2 transition-colors ${activeTab === "detail" ? "border-amber-500 text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            onClick={() => setActiveTab("detail")}
          >
            Overview
          </button>
          <button
            className={`pb-2 text-sm font-medium border-b-2 transition-colors ${activeTab === "sessions" ? "border-amber-500 text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            onClick={() => setActiveTab("sessions")}
          >
            Sessions
          </button>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 min-h-0">
        {issueLoading ? (
          <div className="flex gap-6 h-full p-8">
            <div className="flex-1 space-y-4">
              <div className="h-8 w-3/4 bg-muted rounded animate-pulse" />
              <div className="h-4 w-1/4 bg-muted rounded animate-pulse" />
              <div className="space-y-2 mt-6">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-4 bg-muted rounded animate-pulse" style={{ width: `${70 + (i * 5 % 25)}%` }} />
                ))}
              </div>
            </div>
            <div className="w-60 shrink-0 space-y-3">
              <div className="h-4 w-16 bg-muted rounded animate-pulse" />
              <div className="h-6 w-20 bg-muted rounded animate-pulse" />
            </div>
          </div>
        ) : error ? (
          <div className="p-8">
            <p className="text-sm text-red-500">Could not load issue — {String(error)}</p>
          </div>
        ) : issue ? (
          activeTab === "detail" ? (
            <IssueDetail
              issue={issue}
              comments={comments}
              commentsLoading={commentsLoading}
              projectId={projectId!}
            />
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto px-8 py-6">
              <SessionHistoryPanel
                issueId={issue.id}
                issueNumber={issue.number}
                repoSlug={repoSlug}
              />
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
