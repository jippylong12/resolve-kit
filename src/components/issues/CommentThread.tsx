import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { IssueMarkdown } from "./IssueMarkdown";
import { CommentComposer } from "./CommentComposer";
import type { CommentRow } from "@/types/github";
import { relativeTime } from "@/types/github";

interface CommentThreadProps {
  comments: CommentRow[];
  isLoading: boolean;
  projectId: string;
  issueNumber: number;
}

export function CommentThread({ comments, isLoading, projectId, issueNumber }: CommentThreadProps) {
  return (
    <div className="space-y-4 mt-8">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
        Comments ({comments.length})
      </h3>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-20 bg-card rounded animate-pulse" />
          ))}
        </div>
      ) : comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No comments yet. Be the first to comment.
        </p>
      ) : (
        <div className="space-y-4">
          {comments.map((comment) => (
            <div key={comment.id} className="border border-border rounded-lg">
              <div className="flex items-center gap-2 px-4 py-2 bg-card border-b border-border rounded-t-lg">
                <Avatar className="h-5 w-5">
                  <AvatarFallback className="text-[10px]">
                    {(comment.author_login ?? "?").slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium">
                  {comment.author_login ?? "unknown"}
                </span>
                <span className="text-xs text-muted-foreground ml-auto">
                  {relativeTime(comment.created_at)}
                </span>
              </div>
              <div className="px-4 py-3">
                <IssueMarkdown body={comment.body} />
              </div>
            </div>
          ))}
        </div>
      )}

      <CommentComposer projectId={projectId} issueNumber={issueNumber} />
    </div>
  );
}
