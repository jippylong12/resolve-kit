import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ExternalLink } from "lucide-react";
import { IssueMarkdown } from "./IssueMarkdown";
import { CommentThread } from "./CommentThread";
import { LinkedPRBadges } from "./LinkedPRBadges";
import type { IssueDetail as IssueDetailType, CommentRow } from "@/types/github";
import { parseLabels, parseAssignees, relativeTime } from "@/types/github";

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

        {/* Linked PRs — placeholder section for Phase 5 */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Linked PRs</p>
          <LinkedPRBadges prs={[]} />
          <p className="text-xs text-muted-foreground">No linked PRs</p>
        </div>
      </div>
    </div>
  );
}
