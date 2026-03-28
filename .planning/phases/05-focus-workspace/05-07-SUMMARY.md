---
phase: 05-focus-workspace
plan: 07
subsystem: workspace-ui
tags: [action-bar, comment, focus-workspace, gap-fix]
dependency_graph:
  requires: [05-04]
  provides: [WORK-03-complete]
  affects: [ActionBar, CommentComposer]
tech_stack:
  added: []
  patterns: [window-custom-event, useRef-focus]
key_files:
  created: []
  modified:
    - src/components/workspace/ActionBar.tsx
    - src/components/issues/CommentComposer.tsx
decisions:
  - window custom event (focus-comment-composer) used to decouple ActionBar from CommentComposer across the split-pane subtree boundary — no prop drilling or shared ref needed
metrics:
  duration: 5m
  completed: 2026-03-28
  tasks: 1
  files: 2
---

# Phase 5 Plan 07: WORK-03 Comment Button Gap Fix Summary

**One-liner:** Comment button in ActionBar dispatches a custom event that scrolls and focuses the CommentComposer textarea in the issue detail panel.

## What Was Built

Added a "Comment" button (MessageSquare icon) to `ActionBar` as the fourth action alongside Create Branch, Create PR, and Open in Editor. Clicking it dispatches `window.dispatchEvent(new CustomEvent("focus-comment-composer"))`. `CommentComposer` gained a `useEffect` listener that calls `scrollIntoView` on its container ref and `focus()` on the textarea ref when that event fires.

## Tasks

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | Add Comment button + scroll-focus wiring | 6587864 | ActionBar.tsx, CommentComposer.tsx |

## Deviations from Plan

None — plan executed exactly as written.

## Verification

- 79/79 tests pass (no regressions)
- Comment button renders with MessageSquare icon and aria-label="Comment"
- Custom event approach keeps ActionBar and CommentComposer fully decoupled

## Known Stubs

None — button dispatches a real event; CommentComposer is wired to a real `postComment` binding.

## Self-Check: PASSED

- `src/components/workspace/ActionBar.tsx` — exists, Comment button present
- `src/components/issues/CommentComposer.tsx` — exists, event listener wired
- Commit `6587864` — verified via git log
