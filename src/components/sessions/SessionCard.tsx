import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cmd } from "@/bindings";
import type { SessionRow } from "@/stores/session.store";
import { load } from "@tauri-apps/plugin-store";

interface SessionCardProps {
  session: SessionRow;
  issueNumber: number;
  repoSlug: string;
  onSummaryPosted?: () => void;
}

function formatDuration(secs: number | null): string {
  if (secs === null) return "active";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${s}s`;
}

function formatDate(epochSecs: number): string {
  const d = new Date(epochSecs * 1000);
  return d.toLocaleDateString() + " " + d.toLocaleTimeString();
}

function parseJsonArray(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function SessionCard({ session, issueNumber, repoSlug, onSummaryPosted }: SessionCardProps) {
  const qc = useQueryClient();
  const [postedFeedback, setPostedFeedback] = useState(false);

  const filesChangedCount = parseJsonArray(session.files_changed).length;
  const extractedCommands = parseJsonArray(session.extracted_commands);

  const generateAiSummary = useMutation({
    mutationFn: async (): Promise<string> => {
      // SESS-07: read claudeSummaryEnabled at click time — not from stale closure.
      const store = await load("settings.json");
      const claudeSummaryEnabled = (await store.get<boolean>("claudeSummaryEnabled")) ?? false;
      if (!claudeSummaryEnabled) {
        // Setting disabled: return heuristic_summary without calling claude CLI.
        return session.heuristic_summary ?? "No heuristic summary available.";
      }
      return cmd<string>("generate_ai_summary", { sessionId: session.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions", session.issue_id] });
    },
  });

  const postSummary = useMutation({
    mutationFn: () =>
      cmd<void>("post_session_summary", { sessionId: session.id, issueNumber, repoSlug }),
    onSuccess: () => {
      setPostedFeedback(true);
      onSummaryPosted?.();
      setTimeout(() => setPostedFeedback(false), 3000);
    },
    onError: () => {
      alert("Failed to post to GitHub. Check your connection and try again.");
    },
  });

  const displaySummary = session.ai_summary ?? session.heuristic_summary;

  return (
    <details className="border rounded-lg p-4 mb-3 bg-card">
      <summary className="cursor-pointer list-none flex items-center gap-3 text-sm select-none">
        <span className="font-medium">Session — {formatDate(session.started_at)}</span>
        <span className="text-muted-foreground text-xs">
          {formatDuration(session.duration_secs)}
        </span>
        <span className="text-muted-foreground text-xs">
          {session.command_count} commands
        </span>
        <span className="text-muted-foreground text-xs">
          {filesChangedCount} files changed
        </span>
      </summary>

      <div className="mt-4 space-y-4">
        {/* Summary section */}
        <div>
          {displaySummary ? (
            <pre className="whitespace-pre-wrap text-sm">{displaySummary}</pre>
          ) : (
            <p className="text-sm text-muted-foreground">No summary yet.</p>
          )}
        </div>

        {/* Action row */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={generateAiSummary.isPending}
            onClick={() => generateAiSummary.mutate()}
          >
            {generateAiSummary.isPending ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                Generating...
              </>
            ) : (
              "Generate AI Summary"
            )}
          </Button>

          <Button
            size="sm"
            variant="outline"
            disabled={postSummary.isPending || postedFeedback}
            onClick={() => postSummary.mutate()}
          >
            {postSummary.isPending ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                Posting...
              </>
            ) : postedFeedback ? (
              "Posted to GitHub"
            ) : (
              "Post to GitHub"
            )}
          </Button>
        </div>

        {/* Raw commands section */}
        {extractedCommands.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
              Commands
            </p>
            <pre className="text-xs bg-muted p-2 rounded overflow-auto max-h-48">
              {extractedCommands.join("\n")}
            </pre>
          </div>
        )}
      </div>
    </details>
  );
}
