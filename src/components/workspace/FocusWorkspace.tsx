import { useCallback, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Panel, Group as PanelGroup } from "react-resizable-panels";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { unwrap, unwrapOr } from "@/lib/utils-result";
import { IssueDetail } from "@/components/issues/IssueDetail";
import { TerminalPanel } from "@/components/terminal/TerminalPanel";
import { useTerminalStore } from "@/stores/terminal.store";
import { ActionBar } from "./ActionBar";
import { ResizeHandle } from "./ResizeHandle";
import type { CommentRow } from "@/bindings";

interface FocusWorkspaceProps {
  issueId: string;
  issueNumber: number;
  projectId: string;
  projectPath: string;
  repoSlug: string;
}

/**
 * Build the Claude system prompt with issue context and the full workflow.
 */
function buildContextPrompt(
  issueNumber: number,
  title: string,
  body: string | null,
  comments: CommentRow[],
  repoSlug: string,
): string {
  let context = "";

  // --- Issue context ---
  context += `# GitHub Issue #${issueNumber} — ${repoSlug}\n\n`;
  context += `## Title\n${title}\n\n`;
  if (body) {
    context += `## Description\n${body}\n\n`;
  }
  if (comments.length > 0) {
    context += `## Comment History (${comments.length} comments)\n`;
    for (const c of comments) {
      const date = new Date(c.created_at * 1000).toISOString().split("T")[0];
      context += `\n**@${c.author_login ?? "unknown"}** (${date}):\n${c.body}\n`;
    }
    context += "\n";
  }

  // --- Workflow ---
  context += `# Your Workflow

You are resolving this GitHub issue. Follow these phases in order. Do NOT skip phases. Wait for user input where indicated.

## Phase 1: Branch Setup
Before any work, ensure you're on the correct branch:
- The branch name format is: \`issue-${issueNumber}\`
- Check if the branch exists: \`git branch --list issue-${issueNumber}\`
- If it exists, check it out: \`git checkout issue-${issueNumber}\`
- If not, create it from the default dev branch: \`git checkout -b issue-${issueNumber}\`
- Confirm you're on the right branch before proceeding.

## Phase 2: Feasibility Analysis
Analyze the issue. Is this feasible to resolve? Give a clear verdict — YES or NO — with a concise justification. Consider: can you reproduce it, do you understand the root cause, is it within scope of this codebase?

## Phase 3: Decision

**If NOT feasible:**
- Explain clearly why not.
- Draft a polite GitHub comment explaining why this can't be addressed (or needs more info, or is out of scope).
- Show the draft to the user. Ask: "Should I post this comment? Any changes?"
- If approved, post it using \`gh issue comment ${issueNumber} --repo ${repoSlug} --body '<comment>'\`.
- Then stop — the issue is done.

**If feasible:**
- Continue to Phase 4.

## Phase 4: Guidance
Ask the user: "Do you have any specific guidance or constraints before I start working on this?"
Wait for their response. If they say no or just want you to proceed, use your best judgment.

## Phase 5: Implementation
Make the code changes needed to resolve the issue. Be thorough but minimal — fix the issue, don't refactor the world.

## Phase 6: Code Review (automatic — do not skip)
After making changes and before presenting to the user, automatically review your own work:

1. **Security audit** — Check for injection vulnerabilities, auth issues, data exposure. Fix anything above low severity immediately.
2. **Cleanup** — Remove all debugging code, console.log/println statements, commented-out code, and anything not relevant to the fix.
3. **Quality** — Review for readability and elegance. If changes could be done more cleanly, refactor now.

Report what you found and fixed in the review. Then proceed.

## Phase 7: Test Plan
After code review, provide:
1. Specific steps the user should take to verify the fix
2. What the expected behavior should be
3. Any edge cases to watch for

Then wait — let the user test and report back.

## Phase 8: PR Creation
Once the user confirms the fix works:
- Ask: "Anything specific you want included in the PR description?"
- Draft the PR title and description. Show it to the user for approval.
- Once approved, create the PR using \`gh pr create --repo ${repoSlug} --head issue-${issueNumber}\`.

## Phase 9: Issue Comment
Draft a comment for the GitHub issue thread summarizing what was done and linking the PR.
Show the draft. Ask: "Should I post this? Any changes?"
If approved, post it.

## Important Rules
- Always wait for user confirmation before posting comments or creating PRs.
- Show drafts before executing any GitHub action.
- Be concise in your analysis. Lead with the verdict, then the reasoning.
- The user will tell you when to move between phases if they need to.
- All work must happen on the \`issue-${issueNumber}\` branch.
`;

  return context;
}

/**
 * Build the claude CLI command. If a previous session exists, resume it.
 * Otherwise start fresh with the full context prompt.
 */
function buildClaudeCommand(
  issueNumber: number,
  contextPrompt: string,
  sessionId: string | null,
  isResume: boolean,
): string {
  const escaped = contextPrompt.replace(/'/g, "'\\''");

  if (isResume && sessionId) {
    return `claude --resume '${sessionId}' --name 'issue-${issueNumber}'`;
  }

  // New session with a known session-id so we can resume later
  let cmd = `claude --append-system-prompt '${escaped}' --name 'issue-${issueNumber}'`;
  if (sessionId) {
    cmd += ` --session-id '${sessionId}'`;
  }
  return cmd;
}

export function FocusWorkspace({
  issueId,
  issueNumber,
  projectId,
  projectPath,
  repoSlug,
}: FocusWorkspaceProps) {
  const addTab = useTerminalStore((s) => s.addTab);
  const setPortalTarget = useTerminalStore((s) => s.setPortalTarget);
  const queryClient = useQueryClient();
  const terminalSlotRef = useRef<HTMLDivElement>(null);

  // Register/unregister this panel as the portal target for terminals
  useEffect(() => {
    if (terminalSlotRef.current) {
      setPortalTarget(terminalSlotRef.current);
    }
    return () => setPortalTarget(null);
  }, [setPortalTarget]);

  const { data: issue } = useQuery({
    queryKey: ["issue", projectId, issueNumber],
    queryFn: async () => unwrap(await commands.getIssue(projectId, issueNumber)),
    staleTime: 60_000,
  });

  const { data: comments = [], isLoading: commentsLoading } = useQuery({
    queryKey: ["comments", projectId, issueNumber],
    queryFn: async () => unwrapOr(await commands.getComments(projectId, issueNumber), []),
    staleTime: 30_000,
  });

  const { data: claudeSessionId } = useQuery({
    queryKey: ["claude-session", projectId, issueNumber],
    queryFn: async () => unwrapOr(await commands.getClaudeSession(projectId, issueNumber), null),
    staleTime: Infinity,
  });

  const handleStartClaude = useCallback(async () => {
    if (!issue) return;

    const contextPrompt = buildContextPrompt(
      issueNumber,
      issue.title,
      issue.body,
      comments,
      repoSlug,
    );

    let sessionId = claudeSessionId ?? null;

    if (sessionId) {
      // Resume existing session
      toast.info(`Resuming Claude session for #${issueNumber}`);
    } else {
      // Generate a new session ID and persist it
      sessionId = crypto.randomUUID();
      try {
        unwrap(await commands.setClaudeSession(projectId, issueNumber, sessionId));
        queryClient.invalidateQueries({ queryKey: ["claude-session", projectId, issueNumber] });
      } catch {
        // Non-fatal — session just won't be resumable
      }
    }

    const cmd = buildClaudeCommand(issueNumber, contextPrompt, sessionId, !!claudeSessionId);
    addTab(projectPath, { initialCommand: cmd, issueNumber });
  }, [issue, comments, issueNumber, repoSlug, projectPath, projectId, addTab, claudeSessionId, queryClient]);

  return (
    <div className="flex flex-col h-full">
      <ActionBar
        issueNumber={issueNumber}
        repoSlug={repoSlug}
        projectPath={projectPath}
        projectId={projectId}
        onStartClaude={handleStartClaude}
      />
      <PanelGroup
        orientation="horizontal"
        id={`focus-${issueId}`}
        className="flex-1 min-h-0"
      >
        <Panel defaultSize={50} minSize={20} className="overflow-hidden">
          <div className="h-full overflow-y-auto">
            {issue && (
              <IssueDetail
                issue={issue}
                comments={comments}
                commentsLoading={commentsLoading}
                projectId={projectId}
              />
            )}
          </div>
        </Panel>
        <ResizeHandle />
        <Panel defaultSize={50} minSize={20} className="overflow-hidden">
          <div className="flex flex-col h-full">
            <TerminalPanel projectPath={projectPath} />
            <div ref={terminalSlotRef} className="flex-1 min-h-0 relative" />
          </div>
        </Panel>
      </PanelGroup>
    </div>
  );
}
