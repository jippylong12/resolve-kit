---
phase: 02-github-data-layer
plan: 04
subsystem: frontend
tags: [typescript, zustand, routing, tauri-bindings, types]
dependency_graph:
  requires: ["02-02", "02-03"]
  provides: ["types/github.ts", "bindings-phase2", "projects.store", "issues.store"]
  affects: ["02-05", "02-06", "02-07"]
tech_stack:
  added: []
  patterns: ["zustand-store-per-domain", "tauri-ipc-cmd-helper", "comma-joined-flat-rows"]
key_files:
  created:
    - src/types/github.ts
    - src/stores/projects.store.ts
    - src/stores/issues.store.ts
    - "src/routes/projects/[id]/issues/index.tsx"
    - "src/routes/projects/[id]/issues/[number].tsx"
  modified:
    - src/bindings.ts
    - src/stores/ui.store.ts
    - src/App.tsx
decisions:
  - "cmd<T>() helper replaces per-command inline invoke() calls — DRY bindings with single import point"
  - "Stub route files use bracket notation matching Vite file-based routing convention"
metrics:
  duration_minutes: 2
  completed_date: "2026-03-28"
  tasks_completed: 2
  files_changed: 8
---

# Phase 2 Plan 04: Frontend Bindings, Types, and Stores Summary

**One-liner:** TypeScript IPC bridge (13 commands), GitHub type mirrors with utility helpers, two new Zustand stores, and Phase 2 routes wired into App.tsx.

## What Was Built

All frontend contracts for Phase 2 are now in place:

- **src/types/github.ts** — 7 interfaces (RepoInfo, ProjectRow, IssueFilters, IssueRow, IssueDetail, CommentRow, LabelRow, MilestoneRow) + 4 utility functions (splitComma, parseLabels, parseAssignees, relativeTime)
- **src/bindings.ts** — Extended with 11 Phase 2 commands; Phase 1 commands preserved; `cmd<T>()` helper reduces boilerplate
- **src/stores/projects.store.ts** — Zustand store: project list, active project ID, per-project sync tracking via `Set<string>`
- **src/stores/issues.store.ts** — Zustand store: IssueFilters (defaults: OPEN/updated_at/DESC), view mode (table/kanban), filter mutation and clear
- **src/stores/ui.store.ts** — Extended with `issueView: IssueView` key; existing `sidebarCollapsed` unchanged
- **src/App.tsx** — Two new routes: `/projects/:projectId/issues` and `/projects/:projectId/issues/:issueNumber`
- **Stub routes** — IssueListPage and IssueDetailPage stubs at correct paths for Plans 05–06 to fill in

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

| File | Stub | Reason |
|------|------|--------|
| `src/routes/projects/[id]/issues/index.tsx` | Returns `<div>Issues</div>` | Intentional — Plan 02-05 implements the real IssueListPage |
| `src/routes/projects/[id]/issues/[number].tsx` | Returns `<div>Issue Detail</div>` | Intentional — Plan 02-06 implements the real IssueDetailPage |

These stubs are structural placeholders, not blocking — the plan's goal (wiring contracts for downstream plans) is fully achieved.

## Self-Check: PASSED

- [x] src/types/github.ts exists with IssueRow interface
- [x] src/bindings.ts has listIssues and postComment
- [x] src/stores/projects.store.ts exists
- [x] src/stores/issues.store.ts exists
- [x] src/stores/ui.store.ts has issueView AND sidebarCollapsed
- [x] src/App.tsx has projects/:projectId/issues routes
- [x] Stub route files exist
- [x] pnpm tsc --noEmit passes
- [x] Commits 1e7971e and 1383d1b exist
