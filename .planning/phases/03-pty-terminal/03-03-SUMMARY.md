---
phase: 03-pty-terminal
plan: 03
subsystem: ui
tags: [zustand, typescript, terminal, store, tdd, vitest]

# Dependency graph
requires:
  - phase: 03-pty-terminal plan 01
    provides: vitest mock scaffolding and test infrastructure

provides:
  - Zustand terminal tab store (useTerminalStore) with addTab, closeTab, setActiveTab, markTabDead
  - TerminalTab TypeScript interface with id, projectPath, shellName, cwd, isAlive fields
  - 13 unit tests covering all store actions and edge cases

affects:
  - 03-04 (TerminalPanel and TerminalPane consume useTerminalStore)
  - 03-05 (session logging will read activeTabId and tab state)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Zustand store with getState() in tests — no renderHook needed for plain stores"
    - "useTerminalStore.setState({ tabs: [], activeTabId: null }) in beforeEach for test isolation"
    - "detectShellName() reads window.process.env.SHELL with try/catch — safe in both Node and WebView"

key-files:
  created:
    - src/stores/terminal.store.ts
    - src/stores/__tests__/terminal.store.test.ts
  modified: []

key-decisions:
  - "crypto.randomUUID() for tab IDs — not nanoid (not in project per research anti-patterns)"
  - "detectShellName() reads window.process.env.SHELL — actual shell resolved at PTY spawn time, not store creation"
  - "closeTab selects remaining.at(-1) as new active — last tab in array, not first"

patterns-established:
  - "Store tests call useTerminalStore.getState() directly — no React hook testing overhead"
  - "Store reset via setState in beforeEach — clean isolation across tests"

requirements-completed:
  - TERM-03

# Metrics
duration: 3min
completed: 2026-03-28
---

# Phase 03 Plan 03: Terminal Tab Store Summary

**Zustand terminal tab store with addTab/closeTab/setActiveTab/markTabDead and full TDD test coverage (13 tests, all green)**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-03-28T20:03:30Z
- **Completed:** 2026-03-28T20:06:00Z
- **Tasks:** 1
- **Files modified:** 2

## Accomplishments
- TerminalTab interface with all required fields (id, projectPath, shellName, cwd, isAlive)
- useTerminalStore with four lifecycle actions: addTab, closeTab, setActiveTab, markTabDead
- detectShellName() helper for safe shell name detection in WebView context
- 13 unit tests across all actions and edge cases — all passing

## Task Commits

1. **Task 1: Create terminal.store.ts with full CRUD actions** - `5792ece` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified
- `src/stores/terminal.store.ts` - Zustand store with TerminalTab type and all lifecycle actions
- `src/stores/__tests__/terminal.store.test.ts` - 13 unit tests covering all behaviors from plan spec

## Decisions Made
- crypto.randomUUID() for tab IDs (not nanoid — not in project)
- detectShellName() uses window.process.env.SHELL with a safe fallback to "shell" — actual shell resolved at PTY spawn time
- closeTab selects `remaining.at(-1)` as new active tab when closing the active tab

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- terminal.store.ts is ready for TerminalPanel and TerminalPane to import (plan 03-04)
- Both exports (useTerminalStore, TerminalTab) are in place
- Store is fully tested; consuming components can trust tab lifecycle behavior

---
*Phase: 03-pty-terminal*
*Completed: 2026-03-28*
