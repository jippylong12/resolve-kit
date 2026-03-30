import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ExternalLink, CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { unwrap } from "@/lib/utils-result";
import { IssueMarkdown } from "./IssueMarkdown";
import { CommentThread } from "./CommentThread";
import { LinkedPRBadges } from "./LinkedPRBadges";
import type { IssueDetail as IssueDetailType, CommentRow } from "@/types/github";
import { parseLabels, parseAssignees, relativeTime } from "@/types/github";

const RESOLUTION_CONFIG = {
  pending: { label: "Open", icon: Clock, color: "text-muted-foreground", bg: "" },
  in_progress: { label: "In Progress", icon: Loader2, color: "text-amber-500", bg: "bg-amber-500/10 border-amber-500/30" },
  complete: { label: "Complete", icon: CheckCircle2, color: "text-green-500", bg: "bg-green-500/10 border-green-500/30" },
  not_viable: { label: "Not Viable", icon: XCircle, color: "text-red-400", bg: "bg-red-500/10 border-red-500/30" },
} as const;

interface IssueDetailProps {
  issue: IssueDetailType;
  comments: CommentRow[];
  commentsLoading: boolean;
  projectId: string;
}

export function IssueDetail({ issue, comments, commentsLoading, projectId }: IssueDetailProps) {
  const labels = parseLabels(issue);
  const assignees = parseAssignees(issue);
  const isOpen = issue.state === "OPEN";
  const queryClient = useQueryClient();

  const resolution = (issue.resolution ?? "pending") as keyof typeof RESOLUTION_CONFIG;
  const resConfig = RESOLUTION_CONFIG[resolution] ?? RESOLUTION_CONFIG.pending;

  async function setResolution(value: string) {
    try {
      unwrap(await commands.setIssueResolution(projectId, issue.number, value));
      queryClient.invalidateQueries({ queryKey: ["issue", projectId, issue.number] });
      queryClient.invalidateQueries({ queryKey: ["issues", projectId] });
      toast.success(`Marked as ${RESOLUTION_CONFIG[value as keyof typeof RESOLUTION_CONFIG]?.label ?? value}`);
    } catch (err) {
      toast.error(`Failed: ${err instanceof Error ? err.message : err}`);
    }
  }

  return (
    <div className="flex h-full">
      {/* Main content */}
      <div className="flex-1 min-w-0 overflow-y-auto px-8 py-6">
        {/* Issue header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-xs text-muted-foreground">#{issue.number}</span>
            <Badge
              variant="outline"
              className="text-xs"
              style={
                isOpen
                  ? { backgroundColor: "#22C55E15", color: "#22C55E", borderColor: "#22C55E40" }
                  : { backgroundColor: "#6B728015", color: "#6B7280", borderColor: "#6B728040" }
              }
            >
              {isOpen ? "Open" : "Closed"}
            </Badge>
            <a
              href={issue.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-muted-foreground hover:text-amber-500 flex items-center gap-1 ml-auto"
            >
              View on GitHub <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <h1 className="text-[20px] font-semibold leading-[1.2] mb-2">{issue.title}</h1>
          <p className="text-xs text-muted-foreground">
            Opened by {issue.author_login ?? "unknown"} · {relativeTime(issue.created_at)}
            {issue.updated_at !== issue.created_at && ` · Updated ${relativeTime(issue.updated_at)}`}
          </p>
        </div>

        <Separator className="mb-6" />

        {/* Issue body */}
        <div className="max-w-3xl">
          {issue.body ? (
            <IssueMarkdown body={issue.body} />
          ) : (
            <p className="text-sm text-muted-foreground italic">No description provided.</p>
          )}
        </div>

        {/* Comment thread */}
        <div className="max-w-3xl">
          <CommentThread
            comments={comments}
            isLoading={commentsLoading}
            projectId={projectId}
            issueNumber={issue.number}
          />
        </div>
      </div>

      {/* Metadata sidebar */}
      <div className="w-60 shrink-0 border-l border-border overflow-y-auto py-6 px-4 space-y-4">
        {/* Labels */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Labels</p>
          {labels.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {labels.map((label) => (
                <Badge
                  key={label.name}
                  variant="outline"
                  className="text-xs"
                  style={{
                    backgroundColor: `${label.color}15`,
                    color: label.color,
                    borderColor: `${label.color}40`,
                  }}
                >
                  {label.name}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">None yet</p>
          )}
        </div>

        <Separator />

        {/* Assignees */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Assignees</p>
          {assignees.length > 0 ? (
            <div className="space-y-1.5">
              {assignees.map((a) => (
                <div key={a.login} className="flex items-center gap-2">
                  <Avatar className="h-5 w-5">
                    <AvatarImage src={a.avatar} alt={a.login} />
                    <AvatarFallback className="text-[10px]">
                      {a.login.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-xs">@{a.login}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Unassigned</p>
          )}
        </div>

        <Separator />

        {/* Milestone */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Milestone</p>
          {issue.milestone_title ? (
            <p className="text-xs">{issue.milestone_title}</p>
          ) : (
            <p className="text-xs text-muted-foreground">No milestone</p>
          )}
        </div>

        <Separator />

        {/* Resolution status */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Resolution</p>
          <div className={`flex items-center gap-2 px-2 py-1.5 rounded border text-sm mb-3 ${resConfig.bg || "border-border"}`}>
            <resConfig.icon className={`h-4 w-4 ${resConfig.color}`} />
            <span className={resConfig.color}>{resConfig.label}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {resolution !== "in_progress" && (
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-between text-xs text-amber-500 hover:text-amber-400 hover:bg-amber-500/10"
                onClick={() => setResolution("in_progress")}
              >
                <span className="flex items-center gap-2"><Loader2 className="h-3.5 w-3.5" /> In Progress</span>
                <kbd className="px-1 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[10px]">i</kbd>
              </Button>
            )}
            {resolution !== "complete" && (
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-between text-xs text-green-500 hover:text-green-400 hover:bg-green-500/10"
                onClick={() => setResolution("complete")}
              >
                <span className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5" /> Complete</span>
                <kbd className="px-1 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[10px]">c</kbd>
              </Button>
            )}
            {resolution !== "not_viable" && (
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-between text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10"
                onClick={() => setResolution("not_viable")}
              >
                <span className="flex items-center gap-2"><XCircle className="h-3.5 w-3.5" /> Not Viable</span>
                <kbd className="px-1 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[10px]">x</kbd>
              </Button>
            )}
            {resolution !== "pending" && (
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-between text-xs"
                onClick={() => setResolution("pending")}
              >
                <span className="flex items-center gap-2"><Clock className="h-3.5 w-3.5" /> Open</span>
                <kbd className="px-1 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[10px]">o</kbd>
              </Button>
            )}
          </div>
        </div>

        <Separator />

        {/* Linked PRs — placeholder */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Linked PRs</p>
          <LinkedPRBadges prs={[]} />
          <p className="text-xs text-muted-foreground">No linked PRs</p>
        </div>
      </div>
    </div>
  );
}
