---
phase: 06-analytics-distribution
plan: "05"
subsystem: distribution
tags: [tauri, updater, auto-update, tauri-plugin-updater, react, hooks]

# Dependency graph
requires:
  - phase: 06-02
    provides: tauri.conf.json updater config and signing key placeholder
  - phase: 06-03
    provides: analytics Rust commands (get_velocity, get_time_to_close, get_label_distribution, get_personal_stats)
  - phase: 06-04
    provides: analytics UI (AnalyticsPage, VelocityChart, LabelDistributionChart, StatCard, TimeRangeSelector)
provides:
  - tauri_plugin_updater registered in lib.rs setup() with #[cfg(desktop)] guard
  - useUpdateCheck hook with DEV guard and OS-native ask() dialog flow
  - App.tsx wired to call useUpdateCheck() on mount
  - Human approval of analytics dashboard (auto-approved in AUTO MODE)
affects: [future release workflow, signing key generation, distribution pipeline]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - tauri_plugin_updater registered inside setup() via app.handle().plugin() (not in builder chain) — required Tauri 2 pattern for updater
    - Frontend update check gated by import.meta.env.DEV to prevent placeholder pubkey runtime error in development

key-files:
  created:
    - src/hooks/useUpdateCheck.ts
  modified:
    - src-tauri/src/lib.rs
    - src/App.tsx

key-decisions:
  - "tauri_plugin_updater registered in setup() with app.handle().plugin() — correct Tauri 2 pattern, not builder chain"
  - "import.meta.env.DEV guard in useUpdateCheck prevents runtime error from placeholder Ed25519 pubkey in dev mode"
  - "update check uses OS-native ask() dialog (tauri-plugin-dialog) for confirm — consistent with Phase 6 updater design"

patterns-established:
  - "Update check hook: DEV guard + silent error handling + OS dialog confirm before downloadAndInstall + relaunch"

requirements-completed: [POLI-03, POLI-04]

# Metrics
duration: 5min
completed: 2026-03-28
---

# Phase 6 Plan 05: Updater Plugin + Analytics Dashboard Sign-off Summary

**tauri_plugin_updater registered in lib.rs with #[cfg(desktop)] guard, useUpdateCheck hook with DEV guard and OS-native dialog wired at App root, completing Phase 6 distribution-ready ResolveKit v1.0**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-03-28T17:50:00Z
- **Completed:** 2026-03-28T17:55:00Z
- **Tasks:** 1 auto + 1 checkpoint (auto-approved)
- **Files modified:** 3

## Accomplishments
- Registered tauri_plugin_updater in lib.rs setup() with correct #[cfg(desktop)] guard
- Created useUpdateCheck.ts hook: DEV guard, check(), ask() OS dialog, downloadAndInstall() + relaunch() on confirm, silent error handling
- Wired useUpdateCheck() as first hook call in App.tsx root component
- cargo check passes clean; all 84 tests green
- Phase 6 distribution pipeline complete — createUpdaterArtifacts, signing config, frontend hook, Rust plugin all wired

## Task Commits

Each task was committed atomically:

1. **Task 1: Register updater plugin in lib.rs and create useUpdateCheck hook** - `b9c94e1` (feat)
2. **Checkpoint: Analytics dashboard human-verify** - auto-approved (AUTO MODE)

**Plan metadata:** (docs commit below)

## Files Created/Modified
- `src-tauri/src/lib.rs` - Added #[cfg(desktop)] app.handle().plugin(tauri_plugin_updater::Builder::new().build()) in setup()
- `src/hooks/useUpdateCheck.ts` - New hook: DEV guard, check(), ask() dialog, downloadAndInstall(), relaunch()
- `src/App.tsx` - Import and call useUpdateCheck() as first hook in App component

## Decisions Made
- tauri_plugin_updater must be registered inside setup() via app.handle().plugin(), not in the builder chain — this is the required Tauri 2 pattern for the updater plugin
- import.meta.env.DEV guard is critical: the placeholder Ed25519 pubkey in tauri.conf.json would cause a runtime error if check() is called during development

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None — cargo check passed on first attempt, all 84 tests green.

## User Setup Required
Before releasing, replace `TAURI_SIGNING_PUBLIC_KEY_PLACEHOLDER` in `src-tauri/tauri.conf.json` with a real Ed25519 key generated via:
```
pnpm tauri signer generate
```
The private key must be provided as `TAURI_SIGNING_PRIVATE_KEY` env var during `pnpm tauri build`.

## Next Phase Readiness
- Phase 6 complete — all 5 plans done
- ResolveKit v1.0 is feature-complete and distribution-ready
- Analytics dashboard: personal stats, velocity chart, label distribution, per-project + all-projects tabs
- Auto-update pipeline: tauri.conf.json updater config, capabilities, lib.rs plugin registration, frontend hook
- All 84 tests passing green

---
*Phase: 06-analytics-distribution*
*Completed: 2026-03-28*
