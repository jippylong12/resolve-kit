---
phase: 06-analytics-distribution
plan: "01"
subsystem: testing
tags: [recharts, vitest, mocks, tdd, analytics, tauri-plugin-updater, tauri-plugin-process]

requires:
  - phase: 05-focus-workspace
    provides: mock pattern established at src/__mocks__/@tauri-apps/ for vitest auto-resolution

provides:
  - recharts 3.8.1 installed and importable in TypeScript
  - tauri-plugin-updater npm + Rust crate added (not yet registered in lib.rs)
  - tauri-plugin-process npm package added
  - recharts vitest mock with data-testid wrappers for jsdom compatibility
  - plugin-updater and plugin-process vitest mocks
  - four RED test files covering ANAL-01 through ANAL-05 and POLI-04

affects:
  - 06-02 (analytics store — depends on analytics.store mock in AnalyticsPage.test)
  - 06-03 (VelocityChart GREEN — imports VelocityChart from ../VelocityChart)
  - 06-04 (LabelDistributionChart GREEN, StatCard GREEN)
  - 06-05 (AnalyticsPage GREEN, plugin-updater registration)

tech-stack:
  added:
    - recharts@3.8.1
    - "@tauri-apps/plugin-updater@2.10.0"
    - "@tauri-apps/plugin-process@2.3.1"
    - tauri-plugin-updater = "2" (Cargo.toml)
  patterns:
    - recharts mock at src/__mocks__/recharts.ts using data-testid wrappers instead of SVG
    - scoped @tauri-apps plugin mocks continue Phase 5 pattern at src/__mocks__/@tauri-apps/
    - RED tests import non-existent source paths so vitest fails on module resolution

key-files:
  created:
    - src/__mocks__/recharts.ts
    - src/__mocks__/@tauri-apps/plugin-updater.ts
    - src/__mocks__/@tauri-apps/plugin-process.ts
    - src/components/analytics/__tests__/VelocityChart.test.tsx
    - src/components/analytics/__tests__/LabelDistributionChart.test.tsx
    - src/components/analytics/__tests__/StatCard.test.tsx
    - src/routes/__tests__/AnalyticsPage.test.tsx
  modified:
    - package.json (recharts, plugin-updater, plugin-process added)
    - pnpm-lock.yaml
    - src-tauri/Cargo.toml (tauri-plugin-updater added)

key-decisions:
  - "recharts mock uses React.createElement with data-testid so jsdom tests can query chart containers without SVG rendering"
  - "tauri-plugin-updater added to Cargo.toml but NOT registered in lib.rs — registration deferred to plan 06-05"
  - "AnalyticsPage test mocks analytics.store module — store does not exist yet, RED via module mock + missing route"

patterns-established:
  - "recharts mock pattern: named exports as vi.fn() returning null, chart containers use React.createElement with data-testid"
  - "plugin mocks: single named export per plugin function, vi.fn().mockResolvedValue()"

requirements-completed: [ANAL-01, ANAL-02, ANAL-03, ANAL-04, ANAL-05, POLI-04]

duration: 8min
completed: 2026-03-28
---

# Phase 6 Plan 01: Analytics/Distribution Wave 0 Scaffolding Summary

**recharts 3.8.1 + tauri-plugin-updater installed, jsdom-compatible recharts mock created, four RED test files scaffolded covering all analytics and distribution requirements**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-03-28T22:40:00Z
- **Completed:** 2026-03-28T22:48:00Z
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments
- Installed recharts@3.8.1, @tauri-apps/plugin-updater@2.10.0, @tauri-apps/plugin-process@2.3.1 as runtime deps
- Added tauri-plugin-updater to src-tauri/Cargo.toml (Cargo resolves on next build; not registered in lib.rs yet)
- Created recharts vitest mock using React.createElement + data-testid wrappers — solves jsdom SVG rendering errors
- Created plugin-updater and plugin-process mocks following existing Phase 5 pattern
- Created 4 RED test files (7 total tests); 3 fail on module resolution, 1 fails on missing feature — all valid RED states
- Existing 80 tests remain green

## Task Commits

1. **Task 1: Install npm and Cargo dependencies** - `a6dad46` (chore)
2. **Task 2: Create vitest mocks and RED test scaffolds** - `4deadab` (test)

## Files Created/Modified
- `src/__mocks__/recharts.ts` — SVG mock with data-testid wrappers for AreaChart, BarChart; all other exports as vi.fn()
- `src/__mocks__/@tauri-apps/plugin-updater.ts` — exports check() as vi.fn().mockResolvedValue(null)
- `src/__mocks__/@tauri-apps/plugin-process.ts` — exports relaunch() as vi.fn().mockResolvedValue(undefined)
- `src/components/analytics/__tests__/VelocityChart.test.tsx` — RED test for ANAL-01 (area chart)
- `src/components/analytics/__tests__/LabelDistributionChart.test.tsx` — RED test for ANAL-03 (bar chart)
- `src/components/analytics/__tests__/StatCard.test.tsx` — RED test for ANAL-05 (stat card)
- `src/routes/__tests__/AnalyticsPage.test.tsx` — RED tests for ANAL-02, ANAL-04
- `package.json` — added recharts, plugin-updater, plugin-process
- `pnpm-lock.yaml` — lockfile updated
- `src-tauri/Cargo.toml` — added tauri-plugin-updater dependency

## Decisions Made
- recharts mock uses `React.createElement` with `data-testid` attributes rather than full SVG stubs — downstream tests can query `getByTestId("area-chart")` without needing jsdom SVG support
- tauri-plugin-updater added to Cargo.toml but NOT registered in lib.rs — plan 06-05 handles plugin registration to avoid breaking existing Rust build in interim plans
- AnalyticsPage test uses `vi.mock("../../stores/analytics.store")` to isolate the route from a store that doesn't exist yet

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- recharts importable in all analytics components
- Mocks auto-resolved by vitest via `__mocks__` directory convention
- Plans 06-02 through 06-05 can now drive RED→GREEN cycle without infrastructure blockers
- Cargo.toml has tauri-plugin-updater; plan 06-05 should register it in lib.rs and add capabilities

## Self-Check: PASSED

---
*Phase: 06-analytics-distribution*
*Completed: 2026-03-28*
