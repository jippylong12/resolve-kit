---
phase: 03-pty-terminal
plan: "01"
subsystem: terminal
tags: [tauri-pty, xterm, vitest, mocks, dependencies]

requires:
  - phase: 02-github-data-layer
    provides: established Tauri plugin pattern, vitest config with jsdom, test setup infrastructure

provides:
  - tauri-pty@0.2.1 and @xterm/* npm packages installed
  - tauri-plugin-pty and tauri-plugin-os Cargo dependencies declared
  - src/__mocks__/tauri-pty.ts — fake IPty for vitest
  - src/__mocks__/@xterm/xterm.ts — fake Terminal for vitest

affects:
  - 03-02 (TerminalPane component tests use these mocks)
  - 03-03 (PTY transport layer imports tauri-pty)
  - all Phase 3 plans

tech-stack:
  added:
    - tauri-pty@0.2.1
    - "@xterm/xterm@6.0.0"
    - "@xterm/addon-fit@0.11.0"
    - "@xterm/addon-web-links@0.12.0"
    - "@tauri-apps/plugin-os@2.3.2"
    - tauri-plugin-pty = "0.1" (Cargo)
    - tauri-plugin-os = "2" (Cargo)
  patterns:
    - vitest manual mocks in src/__mocks__/ for native/WebGL modules that cannot run in jsdom
    - scoped npm package mock paths: src/__mocks__/@xterm/xterm.ts for @xterm/xterm

key-files:
  created:
    - src/__mocks__/tauri-pty.ts
    - src/__mocks__/@xterm/xterm.ts
  modified:
    - package.json
    - pnpm-lock.yaml
    - src-tauri/Cargo.toml

key-decisions:
  - "src/__mocks__/@xterm/xterm.ts path mirrors scoped npm package structure — required for vi.mock('@xterm/xterm') auto-resolution in vitest"
  - "mockPty and mockTerminal exported as named exports alongside spawn/Terminal factories — allows per-test reset via vi.clearAllMocks()"

patterns-established:
  - "Manual mock pattern: create src/__mocks__/<package>.ts with vi.fn() stubs; tests call vi.mock('<package>') to activate"
  - "Scoped package mocks: src/__mocks__/@scope/package.ts mirrors npm scoped package path"

requirements-completed:
  - TERM-05
  - TERM-06

duration: 5min
completed: 2026-03-28
---

# Phase 3 Plan 01: Dependencies and Mock Scaffolding Summary

**tauri-pty, @xterm/*, and OS plugin installed with vitest manual mocks that prevent jsdom Canvas/WebGL errors in component tests**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-03-28T21:00:27Z
- **Completed:** 2026-03-28T21:05:30Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- Installed all 5 Phase 3 npm packages (tauri-pty, @xterm/xterm, @xterm/addon-fit, @xterm/addon-web-links, @tauri-apps/plugin-os)
- Added tauri-plugin-pty and tauri-plugin-os to src-tauri/Cargo.toml without disturbing existing deps
- Created src/__mocks__/tauri-pty.ts with full IPty shape (spawn factory + mockPty object)
- Created src/__mocks__/@xterm/xterm.ts with Terminal class mock (Terminal factory + mockTerminal object)
- Existing test suite: 5 files, 17 tests — all still green

## Task Commits

1. **Task 1: Install npm and Cargo deps** - `c2c5808` (chore)
2. **Task 2: Create vitest manual mocks** - `786fc35` (chore)

**Plan metadata:** (to be committed with this SUMMARY)

## Files Created/Modified

- `src/__mocks__/tauri-pty.ts` - Vitest manual mock for tauri-pty; exports `spawn` vi.fn and `mockPty` with full IPty shape
- `src/__mocks__/@xterm/xterm.ts` - Vitest manual mock for @xterm/xterm; exports `Terminal` vi.fn and `mockTerminal`
- `package.json` - Added tauri-pty, @xterm/xterm, @xterm/addon-fit, @xterm/addon-web-links, @tauri-apps/plugin-os
- `pnpm-lock.yaml` - Lock file updated
- `src-tauri/Cargo.toml` - Added tauri-plugin-pty = "0.1" and tauri-plugin-os = "2"

## Decisions Made

- Mock files placed in `src/__mocks__/` (not project root `__mocks__/`) since vitest resolves manual mocks relative to where `vi.mock()` is called from, and all test files live under `src/`. Tests will explicitly call `vi.mock('tauri-pty')` and `vi.mock('@xterm/xterm')`.
- `mockPty` and `mockTerminal` exported as named exports in addition to the factory functions — enables `import { mockPty } from 'tauri-pty'` in test files for assertion access without re-importing.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All Phase 3 npm and Cargo dependencies are available
- Mock scaffolding is in place for 03-02 (TerminalPane component tests)
- No blockers — ready to proceed to 03-02

---
*Phase: 03-pty-terminal*
*Completed: 2026-03-28*
