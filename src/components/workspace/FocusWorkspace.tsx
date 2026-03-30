import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { Panel, Group as PanelGroup } from "react-resizable-panels";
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
 * Build a claude CLI command with issue context and workflow injected as --append-system-prompt.
 * Claude gets the issue details + a structured workflow to follow.
 */
function buildClaudeCommand(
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

## Phase 1: Feasibility Analysis
Analyze the issue. Is this feasible to resolve? Give a clear verdict — YES or NO — with a concise justification. Consider: can you reproduce it, do you understand the root cause, is it within scope of this codebase?

## Phase 2: Decision

**If NOT feasible:**
- Explain clearly why not.
- Draft a polite GitHub comment explaining why this can't be addressed (or needs more info, or is out of scope).
- Show the draft to the user. Ask: "Should I post this comment? Any changes?"
- If approved, post it using \`gh issue comment ${issueNumber} --repo ${repoSlug} --body '<comment>'\`.
- Then stop — the issue is done.

**If feasible:**
- Continue to Phase 3.

## Phase 3: Guidance
Ask the user: "Do you have any specific guidance or constraints before I start working on this?"
Wait for their response. If they say no or just want you to proceed, use your best judgment.

## Phase 4: Implementation
Make the code changes needed to resolve the issue. Be thorough but minimal — fix the issue, don't refactor the world.

## Phase 5: Test Plan
After making changes, provide:
1. Specific steps the user should take to verify the fix
2. What the expected behavior should be
3. Any edge cases to watch for

Then wait — let the user test and report back.

## Phase 6: PR Creation
Once the user confirms the fix works:
- Ask: "Anything specific you want included in the PR description?"
- Draft the PR title and description. Show it to the user for approval.
- Once approved, create the PR using \`gh pr create --repo ${repoSlug}\`.

## Phase 7: Issue Comment
Draft a comment for the GitHub issue thread summarizing what was done and linking the PR.
Show the draft. Ask: "Should I post this? Any changes?"
If approved, post it.

## Important Rules
- Always wait for user confirmation before posting comments or creating PRs.
- Show drafts before executing any GitHub action.
- Be concise in your analysis. Lead with the verdict, then the reasoning.
- The user will tell you when to move between phases if they need to.
`;

  // Escape single quotes for shell
  const escaped = context.replace(/'/g, "'\\''");
  return `claude --append-system-prompt '${escaped}' --name 'issue-${issueNumber}'`;
}

export function FocusWorkspace({
  issueId,
  issueNumber,
  projectId,
  projectPath,
  repoSlug,
}: FocusWorkspaceProps) {
  const addTab = useTerminalStore((s) => s.addTab);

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

  const handleStartClaude = useCallback(() => {
    if (!issue) return;
    const cmd = buildClaudeCommand(
      issueNumber,
      issue.title,
      issue.body,
      comments,
      repoSlug,
    );
    addTab(projectPath, { initialCommand: cmd, issueNumber });
  }, [issue, comments, issueNumber, repoSlug, projectPath, addTab]);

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
          <TerminalPanel projectPath={projectPath} />
        </Panel>
      </PanelGroup>
    </div>
  );
}
