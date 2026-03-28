---
phase: 05-focus-workspace
plan: "02"
subsystem: testing
tags: [vitest, testing-library, tauri-plugin-notification, tauri-plugin-opener, tdd, red-state]

requires:
  - phase: 05-focus-workspace-01
    provides: react-resizable-panels installed, Phase 5 test infrastructure ready

provides:
  - vi.fn() mock for @tauri-apps/plugin-notification (isPermissionGranted, requestPermission, sendNotification)
  - vi.fn() mock for @tauri-apps/plugin-opener (openPath)
  - RED test scaffold for FocusWorkspace (PanelGroup, PanelResizeHandle, two panels)
  - RED test scaffold for ActionBar (Create Branch, Create PR, Open in Editor buttons)
  - RED test scaffold for useNotifications (mention fires, subscribed skips, dedup same ID)
  - RED test scaffold for NotificationCenter (grouped by repo, subject titles, empty state)

affects:
  - 05-focus-workspace-04 (FocusWorkspace + ActionBar implementation — must turn these tests GREEN)
  - 05-focus-workspace-05 (useNotifications + NotificationCenter implementation)

tech-stack:
  added: []
  patterns:
    - "src/__mocks__/@tauri-apps/ mirrors scoped npm package path for vi.mock() auto-resolution"
    - "RED test scaffolds import from non-existent source paths to encode spec before implementation"

key-files:
  created:
    - src/__mocks__/@tauri-apps/plugin-notification.ts
    - src/__mocks__/@tauri-apps/plugin-opener.ts
    - src/components/workspace/__tests__/FocusWorkspace.test.tsx
    - src/components/workspace/__tests__/ActionBar.test.tsx
    - src/hooks/__tests__/useNotifications.test.ts
    - src/components/notifications/__tests__/NotificationCenter.test.tsx
  modified: []

key-decisions:
  - "src/__mocks__/@tauri-apps/ directory mirrors scoped npm package structure — same pattern as @xterm/xterm mock — required for vitest auto-mock resolution"
  - "openPath mock signature: vi.fn().mockResolvedValue(undefined) — matches Tauri 2.x plugin-opener API which returns Promise<void>"

patterns-established:
  - "Tauri plugin mock pattern: import vi from vitest, export named vi.fn() stubs matching plugin's export surface"
  - "RED test files import from source paths that do not yet exist — vitest fails on module resolution (not test assertion), which is valid RED state"

requirements-completed: [WORK-01, WORK-02, WORK-03, WORK-06, NOTF-03, NOTF-04]

duration: 2min
completed: 2026-03-28
---

# Phase 05 Plan 02: Test Scaffolds and Plugin Mocks Summary

**Six RED-state test/mock files establishing the TDD spec for FocusWorkspace, ActionBar, useNotifications, and NotificationCenter — all four fail on missing-module import errors, confirming clean RED baseline**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-28T22:01:25Z
- **Completed:** 2026-03-28T22:03:31Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- Two Tauri plugin mocks created under `src/__mocks__/@tauri-apps/` following the existing `@xterm/xterm` scoped-package mock pattern
- Four RED test scaffolds created encoding behavior contracts for the four components/hooks to be built in plans 04 and 05
- `pnpm vitest run` on all four test files exits non-zero with `FAIL` on module resolution — confirmed clean RED state

## Task Commits

1. **Task 1: Create Tauri plugin mocks** - `8e06652` (feat)
2. **Task 2: Write RED test scaffolds** - `470f180` (test)

**Plan metadata:** (docs commit — pending)

## Files Created/Modified

- `src/__mocks__/@tauri-apps/plugin-notification.ts` - vi.fn() stubs: isPermissionGranted, requestPermission, sendNotification
- `src/__mocks__/@tauri-apps/plugin-opener.ts` - vi.fn() stub: openPath
- `src/components/workspace/__tests__/FocusWorkspace.test.tsx` - RED tests: PanelGroup/PanelResizeHandle/two-panel layout
- `src/components/workspace/__tests__/ActionBar.test.tsx` - RED tests: Create Branch/Create PR/Open in Editor buttons + openPath assertion
- `src/hooks/__tests__/useNotifications.test.ts` - RED tests: mention fires, subscribed skips, same-ID dedup
- `src/components/notifications/__tests__/NotificationCenter.test.tsx` - RED tests: repo grouping, subject titles, empty state

## Decisions Made

- `src/__mocks__/@tauri-apps/` directory mirrors the npm scoped package path — required for vitest's `vi.mock('@tauri-apps/plugin-notification')` auto-resolution, same reason as `@xterm/xterm` mock in `src/__mocks__/@xterm/`
- `openPath` mock returns `Promise<void>` (`.mockResolvedValue(undefined)`) matching the Tauri plugin-opener API surface

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Plans 03 (deps), 04 (FocusWorkspace + ActionBar), and 05 (useNotifications + NotificationCenter) can now run with a concrete RED target
- Implementors receive exact prop interfaces from test defaultProps objects
- Mock files ensure Tauri plugin calls are interceptable without Tauri runtime during tests

---
*Phase: 05-focus-workspace*
*Completed: 2026-03-28*
