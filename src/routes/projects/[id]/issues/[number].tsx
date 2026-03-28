import { useParams, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { commands } from "@/bindings";
import { IssueDetail } from "@/components/issues/IssueDetail";

export default function IssueDetailPage() {
  const { projectId, issueNumber } = useParams<{ projectId: string; issueNumber: string }>();
  const navigate = useNavigate();
  const number = parseInt(issueNumber ?? "0", 10);

  const { data: issue, isLoading: issueLoading, error } = useQuery({
    queryKey: ["issue", projectId, number],
    queryFn: () => commands.getIssue(projectId!, number),
    enabled: !!projectId && !!number,
    staleTime: 60_000,
  });

  const { data: comments = [], isLoading: commentsLoading } = useQuery({
    queryKey: ["comments", projectId, number],
    queryFn: () => commands.getComments(projectId!, number),
    enabled: !!projectId && !!number,
    staleTime: 30_000,
  });

  return (
    <div className="flex flex-col h-full">
      {/* Back navigation */}
      <div className="shrink-0 px-8 py-3 border-b border-border">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-sm text-[#6B7280] hover:text-foreground"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to issues
        </Button>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0">
        {issueLoading ? (
          <div className="flex gap-6 h-full p-8">
            <div className="flex-1 space-y-4">
              <div className="h-8 w-3/4 bg-[#1F2937] rounded animate-pulse" />
              <div className="h-4 w-1/4 bg-[#1F2937] rounded animate-pulse" />
              <div className="space-y-2 mt-6">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-4 bg-[#1F2937] rounded animate-pulse" style={{ width: `${70 + (i * 5 % 25)}%` }} />
                ))}
              </div>
            </div>
            <div className="w-60 shrink-0 space-y-3">
              <div className="h-4 w-16 bg-[#1F2937] rounded animate-pulse" />
              <div className="h-6 w-20 bg-[#1F2937] rounded animate-pulse" />
            </div>
          </div>
        ) : error ? (
          <div className="p-8">
            <p className="text-sm text-red-500">Could not load issue — {String(error)}</p>
          </div>
        ) : issue ? (
          <IssueDetail
            issue={issue}
            comments={comments}
            commentsLoading={commentsLoading}
            projectId={projectId!}
          />
        ) : null}
      </div>
    </div>
  );
}
