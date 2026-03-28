---
phase: 02-github-data-layer
plan: "05"
subsystem: frontend-project-dashboard
tags: [react, shadcn, zustand, tanstack-query, projects, dashboard]
dependency_graph:
  requires: ["02-04"]
  provides: ["project-dashboard", "add-project-modal", "project-card", "project-grid"]
  affects: ["02-06", "02-07", "02-08"]
tech_stack:
  added:
    - card (shadcn)
    - progress (shadcn)
    - avatar (shadcn)
    - dropdown-menu (shadcn)
    - alert-dialog (shadcn)
    - input (shadcn)
  patterns:
    - TanStack Query + Zustand sync pattern (useQuery data flows into setProjects via useEffect)
    - Shadcn AlertDialog for destructive confirmation (remove project)
    - Keyboard shortcut registered via window.addEventListener in useEffect
key_files:
  created:
    - src/components/projects/ProjectCard.tsx
    - src/components/projects/ProjectGrid.tsx
    - src/components/projects/AddProjectModal.tsx
    - src/components/ui/card.tsx
    - src/components/ui/progress.tsx
    - src/components/ui/avatar.tsx
    - src/components/ui/dropdown-menu.tsx
    - src/components/ui/alert-dialog.tsx
    - src/components/ui/input.tsx
  modified:
    - src/routes/projects.tsx
decisions:
  - "Progress bar shows 0% when open_issue_count > 0 — Phase 2 has no closed_count field; will update in Phase 3+ when closed issue tracking is added"
  - "handleAddSuccess receives projectId but only invalidates query — card appears via query refetch, not optimistic insert"
metrics:
  duration_minutes: 8
  tasks_completed: 2
  files_created: 9
  files_modified: 1
  completed_date: "2026-03-28"
---

# Phase 2 Plan 5: Project Dashboard Summary

**One-liner:** Project card grid dashboard with shadcn Card/Progress/AlertDialog, Add Project modal with URL validation, and N-key shortcut.

## What Was Built

Full `/projects` route dashboard replacing the empty stub:

- **ProjectCard** — shadcn Card with amber hover border, owner/name heading, description line-clamp-2, issue+PR count row, relative time, Progress bar, RefreshCw sync spinner, AlertDialog remove confirmation, DropdownMenu for sync/remove actions, stale health indicator (30+ day AlertCircle tooltip)
- **ProjectGrid** — responsive `grid-cols-1 sm:2 lg:3 xl:4` wrapper over ProjectCard list
- **AddProjectModal** — shadcn Dialog with URL input (validate on blur via `validateRepo` command), inline validation errors, mode Select (watch/clone/fork_clone), disabled submit until valid, loading spinners, success/error toasts
- **projects.tsx** — TanStack Query fetching `listProjects`, syncing to Zustand `setProjects`, loading skeleton, empty state with CTA, grid view, N-key keyboard shortcut

## Deviations from Plan

None — plan executed exactly as written. All shadcn component installs succeeded. TypeScript passed clean on first check.

## Known Stubs

- **Progress bar value** (`src/components/projects/ProjectCard.tsx`, line with `progressValue`): Shows 0% when project has open issues, 100% when zero. Phase 2 stores no `closed_issue_count` — real progress tracking deferred to a future plan that adds this field to `ProjectRow`.

## Self-Check: PASSED

- [x] `src/components/projects/ProjectCard.tsx` — exists
- [x] `src/components/projects/ProjectGrid.tsx` — exists
- [x] `src/components/projects/AddProjectModal.tsx` — exists
- [x] `src/routes/projects.tsx` — updated (empty state + grid)
- [x] Commit `3a5bd8b` — Task 1
- [x] Commit `0701570` — Task 2
- [x] `pnpm tsc --noEmit` — clean
