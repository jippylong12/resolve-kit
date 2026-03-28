---
phase: 04-session-logging
plan: "06"
subsystem: ui
tags: [react, zustand, tauri, session, useEffect]

requires:
  - phase: 04-session-logging
    provides: session store with startSession/endSession actions and isSessionActive state

provides:
  - IssueDetailPage auto-starts a session when issue data loads (SESS-01)
  - IssueDetailPage auto-ends session on unmount (SESS-03)
  - isSessionActive becomes true immediately after issue loads without manual user action

affects:
  - phase 05 focus-mode (will supersede this trigger with focus mode trigger)

tech-stack:
  added: []
  patterns:
    - useEffect with issue?.id / issue?.project_id deps wires session lifecycle to route mount/unmount
    - isSessionActive guard inside effect body prevents double-start on remount

key-files:
  created: []
  modified:
    - src/routes/projects/[id]/issues/[number].tsx

key-decisions:
  - "isSessionActive guard inside useEffect body (not dependency array) prevents double-start on remount without suppressing the effect entirely"
  - "eslint-disable-next-line react-hooks/exhaustive-deps used because startSession/endSession are stable Zustand refs — listing them would cause spurious lint warnings without adding correctness"
  - "endSession called with empty string repoPath — Rust end_session command resolves repo path internally via project_id"

patterns-established:
  - "Session lifecycle tied to route mount/unmount via useEffect cleanup return — not to explicit user gesture"

requirements-completed:
  - SESS-01
  - SESS-03

duration: 5min
completed: 2026-03-28
---

# Phase 4 Plan 06: Session Auto-Start Wiring Summary

**useEffect in IssueDetailPage now calls startSession(issueId, projectId) on issue load and endSession on unmount, closing the gap where startSession had zero callers in production**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-03-28T22:10:00Z
- **Completed:** 2026-03-28T22:15:00Z
- **Tasks:** 1
- **Files modified:** 1

## Accomplishments

- Added `startSession` to the `useSessionStore` destructure in IssueDetailPage
- Added auto-start `useEffect` that fires when `issue.id` and `issue.project_id` are available
- `isSessionActive` guard inside effect prevents double-start when component remounts mid-session
- Cleanup function calls `endSession("")` on unmount so sessions are always ended when navigating away
- All 11 session store unit tests still pass; zero TypeScript errors in modified file

## Task Commits

1. **Task 1: Add session auto-start/stop useEffect to IssueDetailPage** - `764dc24` (feat)

**Plan metadata:** (final docs commit — see below)

## Files Created/Modified

- `src/routes/projects/[id]/issues/[number].tsx` - Added `startSession` to destructure; added auto-start/stop `useEffect`

## Decisions Made

- `isSessionActive` guard is inside the effect body, not in the dependency array — prevents double-start without needing the store action in deps
- `eslint-disable-next-line react-hooks/exhaustive-deps` placed above the closing bracket since `startSession`/`endSession` are stable Zustand references
- `endSession("")` uses empty string repoPath — the Rust command resolves the repo path via `project_id` internally (consistent with existing End Session button)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- SESS-01 and SESS-03 are now satisfied — sessions start automatically on issue detail navigation and end on back-navigation
- Phase 5 (Focus mode) will supersede this trigger with an explicit focus-mode activation; the `isSessionActive` guard ensures no double-start occurs when that happens

---
*Phase: 04-session-logging*
*Completed: 2026-03-28*
