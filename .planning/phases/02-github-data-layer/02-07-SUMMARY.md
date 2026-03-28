---
phase: 02-github-data-layer
plan: "07"
subsystem: frontend-issue-detail
tags: [react, markdown, gfm, syntax-highlighting, comments, issue-detail]
dependency_graph:
  requires: ["02-04"]
  provides: ["issue-detail-page", "comment-compose", "gfm-rendering"]
  affects: ["src/routes/projects/[id]/issues/[number].tsx"]
tech_stack:
  added: ["react-markdown v10", "remark-gfm", "rehype-raw", "react-syntax-highlighter (Prism)"]
  patterns: ["react-query lazy fetch", "shadcn Tabs Write/Preview pattern", "Zustand-agnostic theme detection via DOM class"]
key_files:
  created:
    - src/components/issues/IssueMarkdown.tsx
    - src/components/issues/LinkedPRBadges.tsx
    - src/components/issues/CommentComposer.tsx
    - src/components/issues/CommentThread.tsx
    - src/components/issues/IssueDetail.tsx
    - src/components/ui/tabs.tsx
    - src/components/ui/textarea.tsx
  modified:
    - src/routes/projects/[id]/issues/[number].tsx
    - package.json
    - pnpm-lock.yaml
decisions:
  - "Theme detection reads document.documentElement.classList (not Zustand store) for syntax highlighter dark/light — more reliable across re-renders"
  - "LinkedPRBadges renders nothing when prs=[] — Phase 5 will wire real PR data; sidebar shows static No linked PRs text as placeholder"
  - "Math.random() removed from skeleton loader widths — replaced with deterministic i*5%25 to avoid hydration-style render diffs"
metrics:
  duration: 12
  completed_date: "2026-03-28"
  tasks_completed: 2
  files_changed: 9
---

# Phase 02 Plan 07: Issue Detail View Summary

Full issue detail view: GFM Markdown rendering, metadata sidebar, lazy-loaded comment thread, and Write/Preview comment compose.

## What Was Built

**IssueMarkdown** (`src/components/issues/IssueMarkdown.tsx`) — react-markdown v10 with remark-gfm, rehype-raw, and Prism syntax highlighting. Uses default import (`import Markdown from 'react-markdown'`) per v10 API. Dark/light theme switches syntax theme by reading the DOM class.

**LinkedPRBadges** (`src/components/issues/LinkedPRBadges.tsx`) — Phase 5 placeholder. Accepts `prs` prop, renders state-color-coded badges for open/merged/closed PRs, returns null when empty.

**CommentComposer** (`src/components/issues/CommentComposer.tsx`) — Write/Preview tabs with Textarea and Markdown preview. Submit disabled when empty, spinner + "Posting..." during mutation, toasts on success/error. Posts via `commands.postComment`, invalidates query cache on success.

**CommentThread** (`src/components/issues/CommentThread.tsx`) — Renders comment list with author avatar, relative timestamp, Markdown body. Loading skeleton (3 pulse blocks), empty state ("No comments yet. Be the first to comment."), then CommentComposer at the bottom.

**IssueDetail** (`src/components/issues/IssueDetail.tsx`) — Two-column layout: flex-1 main area (max-w-3xl body) + w-60 sidebar (border-l border-border). Sidebar sections: Labels, Assignees, Milestone, Linked PRs — all separated by shadcn Separator.

**Issue Detail Route** (`src/routes/projects/[id]/issues/[number].tsx`) — Replaces stub. Fetches issue via `commands.getIssue` and comments via `commands.getComments` with react-query (staleTime 60s/30s). Loading skeleton matches sidebar layout, error state, back navigation.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Removed Math.random() from skeleton widths**
- **Found during:** Task 2
- **Issue:** Plan spec used `Math.random() * 25` in skeleton loader widths — causes non-deterministic renders
- **Fix:** Replaced with `i * 5 % 25` for deterministic, non-repeating widths
- **Files modified:** src/routes/projects/[id]/issues/[number].tsx
- **Commit:** b7211a0

## Known Stubs

- **LinkedPRBadges** always renders null (prs=[] is hardcoded in IssueDetail sidebar). The "No linked PRs" text is shown as static placeholder. Real PR data will be wired in Phase 5.
  - File: `src/components/issues/IssueDetail.tsx`, line ~152
  - Reason: Intentional — Phase 2 scope does not include PR fetch; Phase 5 will wire `commands.getLinkedPRs`

## Self-Check

Files created:
- src/components/issues/IssueMarkdown.tsx: FOUND
- src/components/issues/LinkedPRBadges.tsx: FOUND
- src/components/issues/CommentComposer.tsx: FOUND
- src/components/issues/CommentThread.tsx: FOUND
- src/components/issues/IssueDetail.tsx: FOUND

Commits:
- e85f3ae: feat(02-07): IssueMarkdown GFM+syntax, LinkedPRBadges, CommentComposer Write/Preview tabs
- b7211a0: feat(02-07): CommentThread, IssueDetail layout, wire issue detail route

TypeScript: pnpm tsc --noEmit passes clean

## Self-Check: PASSED
