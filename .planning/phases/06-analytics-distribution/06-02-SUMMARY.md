---
phase: 06-analytics-distribution
plan: "02"
subsystem: infra
tags: [tauri, updater, distribution, signing, capabilities]

# Dependency graph
requires: []
provides:
  - Tauri bundler configured to produce signed update artifacts (createUpdaterArtifacts: true)
  - Updater plugin config with GitHub Releases endpoint and pubkey placeholder
  - updater:default capability granted to main window
affects: [06-05]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Updater config uses pubkey placeholder — replace with generated Ed25519 key before release builds"
    - "Release endpoint follows GitHub Releases latest.json pattern"

key-files:
  created: []
  modified:
    - src-tauri/tauri.conf.json
    - src-tauri/capabilities/default.json

key-decisions:
  - "pubkey set to placeholder string TAURI_SIGNING_PUBLIC_KEY_PLACEHOLDER — developer must run pnpm tauri signer generate and replace before shipping"
  - "Update check in frontend (plan 06-05) will be guarded by import.meta.env.DEV to prevent errors with placeholder pubkey during development"

patterns-established:
  - "New Tauri plugin: add config to tauri.conf.json plugins section, add permission to capabilities/default.json permissions array"

requirements-completed: [POLI-03, POLI-04]

# Metrics
duration: 1min
completed: 2026-03-28
---

# Phase 06 Plan 02: Distribution Config Summary

**Tauri updater plugin wired to GitHub Releases with createUpdaterArtifacts + updater:default capability — pnpm tauri build with a real Ed25519 signing key will produce .sig artifacts**

## Performance

- **Duration:** 1 min
- **Started:** 2026-03-28T22:37:30Z
- **Completed:** 2026-03-28T22:38:08Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Added `createUpdaterArtifacts: true` to bundle section so release builds generate .tar.gz.sig files
- Added `plugins.updater` block with pubkey placeholder and GitHub Releases endpoint
- Added `updater:default` permission to capabilities so the frontend can call the updater plugin

## Task Commits

Each task was committed atomically:

1. **Task 1: Add updater config to tauri.conf.json** - `fb6c35d` (chore)
2. **Task 2: Add updater permission to capabilities** - `6a68a67` (chore)

## Files Created/Modified
- `src-tauri/tauri.conf.json` - Added createUpdaterArtifacts: true and plugins.updater section
- `src-tauri/capabilities/default.json` - Appended updater:default to permissions array

## Decisions Made
- pubkey set to `TAURI_SIGNING_PUBLIC_KEY_PLACEHOLDER` — a literal placeholder string. Before shipping, developer must run `pnpm tauri signer generate -w ~/.tauri/resolvekit.key` and replace it with the real Ed25519 public key.
- Frontend update check (plan 06-05) will gate the updater.check() call behind `import.meta.env.DEV` guard so the placeholder pubkey never triggers errors during development.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required

Before building a signed release:
1. `pnpm tauri signer generate -w ~/.tauri/resolvekit.key`
2. Copy the generated public key and replace `TAURI_SIGNING_PUBLIC_KEY_PLACEHOLDER` in `src-tauri/tauri.conf.json`
3. Set `TAURI_SIGNING_PRIVATE_KEY` env var (path to the .key file) for the build environment

## Next Phase Readiness
- Distribution config is complete — plan 06-05 can now wire the frontend update-check dialog
- Plans 06-01, 06-03, 06-04 run in parallel in Wave 1; this plan does not block them

---
*Phase: 06-analytics-distribution*
*Completed: 2026-03-28*
