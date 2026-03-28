---
phase: 04-session-logging
plan: "07"
subsystem: session-ui
tags: [settings, tauri-plugin-store, mutations, claude-gate]
dependency_graph:
  requires: []
  provides: [SESS-07]
  affects: [SessionCard, generate_ai_summary]
tech_stack:
  added: []
  patterns: [tauri-plugin-store read-at-call-time, async mutationFn]
key_files:
  created: []
  modified:
    - src/components/sessions/SessionCard.tsx
key_decisions:
  - claudeSummaryEnabled is read at mutation call time (not component mount) to avoid stale closure
  - Disabled path returns heuristic_summary inline — no new Rust command, no IPC overhead
metrics:
  duration_minutes: 1
  completed_date: "2026-03-28T21:15:11Z"
  tasks_completed: 1
  files_modified: 1
requirements_satisfied: [SESS-07]
---

# Phase 04 Plan 07: claudeSummaryEnabled gate in SessionCard Summary

## One-liner

Gate `generate_ai_summary` mutation behind `claudeSummaryEnabled` tauri-plugin-store flag — reads setting at click time, returns `heuristic_summary` immediately when disabled.

## What Was Built

Modified `SessionCard.tsx` to make the `generateAiSummary` mutation setting-aware:

1. Added `import { load } from "@tauri-apps/plugin-store"` alongside existing imports.
2. Replaced the synchronous `mutationFn` with an `async` version that:
   - Loads `settings.json` at click time via `load("settings.json")`
   - Reads `claudeSummaryEnabled` (boolean | null) — treats null as false
   - When disabled: returns `session.heuristic_summary ?? "No heuristic summary available."` — no IPC call, no claude CLI spawn
   - When enabled: calls `cmd<string>("generate_ai_summary", { sessionId: session.id })` unchanged

## Tasks

| # | Name | Commit | Files |
|---|------|--------|-------|
| 1 | Gate generate_ai_summary behind claudeSummaryEnabled setting | fd7a1c8 | src/components/sessions/SessionCard.tsx |

## Verification Results

- `grep -n "claudeSummaryEnabled" SessionCard.tsx` — 3 lines (comment + get call + if-guard)
- `grep -n "load.*settings" SessionCard.tsx` — 1 line
- `pnpm tsc --noEmit | grep SessionCard` — zero TypeScript errors
- `pnpm vitest run session.store.test.ts` — 11/11 tests passing

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None. The mutation returns real data in both branches (heuristic_summary or IPC result).

## Self-Check: PASSED
