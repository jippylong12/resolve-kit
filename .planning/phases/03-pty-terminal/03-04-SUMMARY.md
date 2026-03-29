---
phase: 03-pty-terminal
plan: 04
subsystem: ui
tags: [xterm, tauri-pty, react, terminal, zustand, shadcn, tdd]

# Dependency graph
requires:
  - phase: 03-pty-terminal/03-01
    provides: mocks for tauri-pty and @xterm/xterm used in tests
  - phase: 03-pty-terminal/03-02
    provides: tauri-plugin-pty registered in Tauri backend
  - phase: 03-pty-terminal/03-03
    provides: useTerminalStore with tabs, addTab, closeTab, setActiveTab, markTabDead
provides:
  - TerminalPane: xterm.js Terminal lifecycle with tauri-pty spawn/wire/cleanup
  - TerminalTab: single tab button with shell name, truncated cwd, close button
  - TerminalPanel: outer container composing tab strip + all TerminalPanes

affects:
  - 03-05-session-logging
  - focus-mode
  - workspace-layout

# Tech tracking
tech-stack:
  added: []
  patterns:
    - CSS display:none (not unmount) to keep PTY alive during tab switches
    - StrictMode guard via termRef.current check at top of useEffect
    - Debounced ResizeObserver at 200ms for fitAddon.fit()
    - Dispose order: pty.kill → fitAddon.dispose → webLinksAddon.dispose → terminal.dispose
    - vi.fn() with function keyword (not arrow) required for constructor mocks in vitest

key-files:
  created:
    - src/components/terminal/TerminalPane.tsx
    - src/components/terminal/TerminalTab.tsx
    - src/components/terminal/TerminalPanel.tsx
    - src/components/terminal/__tests__/TerminalPane.test.tsx
    - src/components/terminal/__tests__/TerminalPanel.test.tsx
  modified:
    - vitest.config.ts
    - src/test/setup.ts

key-decisions:
  - "All TerminalPanes mounted simultaneously; isActive=false uses display:none to preserve PTY connections across tab switches"
  - "tauri-pty requires vitest resolve alias (node_modules/tauri-pty/dist/index.es.js) — Vite 7 cannot resolve module field on its own"
  - "vi.fn() constructor mocks require function keyword (not arrow functions) in vitest — arrow functions cannot be used with new"
  - "ResizeObserver polyfill added to src/test/setup.ts — jsdom does not implement this browser API"

patterns-established:
  - "Terminal mock pattern: vi.fn(function(this) { return mockObj; }) for class constructors"
  - "isActive prop controls display:none/block on outer div — PTY stays alive, xterm stays rendered"

requirements-completed: [TERM-01, TERM-02, TERM-03, TERM-04]

# Metrics
duration: 25min
completed: 2026-03-28
---

# Phase 03 Plan 04: Terminal Components Summary

**xterm.js TerminalPane with PTY lifecycle, TerminalTab strip, and TerminalPanel container composing full terminal UI with tab management and close confirmation dialog**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-03-28T22:07:00Z
- **Completed:** 2026-03-28T20:11:52Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- TerminalPane mounts xterm.js, spawns PTY with TERM=xterm-256color, wires bidirectional I/O, and fully disposes in correct order on unmount
- TerminalPanel renders tab strip with + button, empty state, and all-mounted/CSS-hidden panes for PTY persistence across tab switches
- shadcn Dialog confirmation on close for alive tabs; dead tabs close immediately
- 25 new tests covering all acceptance criteria (11 TerminalPane + 14 TerminalPanel)

## Task Commits

1. **Task 1: TerminalPane xterm.js lifecycle + tauri-pty wiring** - `d9250a5` (feat)
2. **Task 2: TerminalTab + TerminalPanel with tab strip and close dialog** - `462d1b2` (feat)

## Files Created/Modified
- `src/components/terminal/TerminalPane.tsx` — xterm.js Terminal + tauri-pty spawn, resize, cleanup lifecycle
- `src/components/terminal/TerminalTab.tsx` — Single tab button: shell name, truncated cwd (20 chars), × close
- `src/components/terminal/TerminalPanel.tsx` — Outer container: tab strip + all TerminalPanes + Dialog confirmation
- `src/components/terminal/__tests__/TerminalPane.test.tsx` — 11 tests: PTY env vars, cleanup order, StrictMode, visibility
- `src/components/terminal/__tests__/TerminalPanel.test.tsx` — 14 tests: empty state, tab rendering, add/close, dialog flows
- `vitest.config.ts` — Added tauri-pty resolve alias for Vite 7 compatibility
- `src/test/setup.ts` — Added ResizeObserver polyfill for jsdom

## Decisions Made
- CSS display:none strategy for inactive panes instead of unmount — keeps PTY processes alive during tab switching
- All TerminalPanes mounted immediately when tabs exist — no lazy mount (avoids PTY re-spawn on tab switch)
- tauri-pty needs explicit vitest alias because Vite 7 fails to resolve the `module` field in package.json

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added tauri-pty resolve alias to vitest.config.ts**
- **Found during:** Task 1 (RED test phase)
- **Issue:** Vite 7 cannot resolve tauri-pty package entry — `module` field in package.json not recognized
- **Fix:** Added `"tauri-pty": path.resolve(__dirname, "./node_modules/tauri-pty/dist/index.es.js")` to vitest resolve.alias
- **Files modified:** vitest.config.ts
- **Verification:** Tests pass without resolution error
- **Committed in:** d9250a5 (Task 1 commit)

**2. [Rule 2 - Missing Critical] Added ResizeObserver polyfill to test setup**
- **Found during:** Task 1 (GREEN test phase)
- **Issue:** jsdom does not implement ResizeObserver — TerminalPane uses it for debounced fit(); tests crashed with `ReferenceError: ResizeObserver is not defined`
- **Fix:** Added global ResizeObserver no-op class to src/test/setup.ts
- **Files modified:** src/test/setup.ts
- **Verification:** All 11 TerminalPane tests pass
- **Committed in:** d9250a5 (Task 1 commit)

**3. [Rule 1 - Bug] Fixed vi.fn() constructor mocks — arrow functions not usable with new**
- **Found during:** Task 1 (GREEN test phase)
- **Issue:** `vi.fn(() => mockTerminal)` throws "() => mockTerminal is not a constructor" when used with `new Terminal()`
- **Fix:** Changed all constructor mocks to use `vi.fn(function(this) { return mockObj; })` pattern
- **Files modified:** src/components/terminal/__tests__/TerminalPane.test.tsx
- **Verification:** All tests pass with function-keyword constructor mocks
- **Committed in:** d9250a5 (Task 1 commit)

---

**Total deviations:** 3 auto-fixed (1 blocking, 1 missing critical, 1 bug)
**Impact on plan:** All fixes necessary for test infrastructure. No scope creep.

## Issues Encountered
- xterm.js `Terminal` is a class — vitest's `vi.fn()` mock requires the `function` keyword (not arrow functions) for use as constructors. This is a vitest-specific constraint documented in their API docs.
- tauri-pty has a valid dist but Vite 7's import analysis rejects the `module` field — needs explicit alias.

## User Setup Required
None — no external service configuration required.

## Next Phase Readiness
- TerminalPane, TerminalTab, and TerminalPanel are complete and tested
- Ready for Plan 05 (session logging) — TerminalPane's onData callbacks can be intercepted for session capture
- TerminalPanel.projectPath prop maps to the workspace/issue context for session association

## Self-Check: PASSED

All created files confirmed present on disk. Commits d9250a5 and 462d1b2 verified in git log.

---
*Phase: 03-pty-terminal*
*Completed: 2026-03-28*
