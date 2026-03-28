---
phase: 02-github-data-layer
plan: "06"
subsystem: ui
tags: [react, tanstack-virtual, dnd-kit, zustand, tailwind, issues, kanban, table, filters]

requires:
  - phase: 02-04
    provides: issues.store, types/github.ts, bindings (listIssues, getLabels, getMilestones, syncIssues)

provides:
  - IssueFilterBar with state/label/assignee/milestone dropdowns, sort, view toggle
  - IssueTable with TanStack Virtual virtualization at 44px rows
  - IssueKanban with dnd-kit DndContext + useSortable, OPEN/CLOSED columns
  - Issue list route (/projects/:projectId/issues) replacing stub
  - useDebounce hook for 300ms keyword debounce
  - shadcn input, scroll-area, select UI components installed

affects:
  - 02-07 (issue detail page links back to list; viewMode/filters persist across navigation)
  - 03-focus-mode (issue list entry point for starting sessions)

tech-stack:
  added:
    - "@tanstack/react-virtual: useVirtualizer (already in package.json)"
    - "@dnd-kit/core + @dnd-kit/sortable + @dnd-kit/utilities (already in package.json)"
    - "shadcn: input, scroll-area, select components"
  patterns:
    - "TanStack Query for all Tauri command calls (staleTime, queryKey invalidation)"
    - "useDebounce wraps keyword filter before passing to queryKey to minimize Rust calls"
    - "Virtualized table with absolute positioning via TanStack Virtual"
    - "dnd-kit visual-only drag in Phase 2; API state changes deferred to later phase"
    - "F/V keyboard shortcuts registered in page effect, ignored when input focused"

key-files:
  created:
    - src/components/issues/IssueFilterBar.tsx
    - src/components/issues/IssueTable.tsx
    - src/components/issues/IssueKanban.tsx
    - src/hooks/useDebounce.ts
    - src/components/ui/input.tsx
    - src/components/ui/scroll-area.tsx
    - src/components/ui/select.tsx
  modified:
    - src/routes/projects/[id]/issues/index.tsx

key-decisions:
  - "dnd-kit drag is visual-only in Phase 2 — toast informs user that state changes come in future update"
  - "Keyword debounced 300ms before updating queryKey — avoids redundant Rust listIssues calls on every keystroke"
  - "Assignees list derived in-memory from current issues set (not a separate query) — cheaper and always in sync"

patterns-established:
  - "Filter-aware empty state: different copy when filters active vs no issues at all"
  - "44px fixed row height for virtualized table — consistent with UI spec"
  - "Amber 500 tint for active view toggle button"

requirements-completed:
  - ISSU-01
  - ISSU-02

duration: 2min
completed: "2026-03-28"
---

# Phase 02 Plan 06: Issue List Views Summary

**Virtualized issue table (TanStack Virtual 44px rows) and kanban board (dnd-kit) with SQL-backed filter bar wired to /projects/:id/issues**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-28T19:02:11Z
- **Completed:** 2026-03-28T19:04:28Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- IssueFilterBar with 5 filter dimensions (state/label/assignee/milestone/keyword), sort dropdown, view toggle, and sync button
- IssueTable with TanStack Virtual virtualization at spec-correct 44px row height and label badge/assignee avatar columns
- IssueKanban with dnd-kit DndContext + useSortable, OPEN/CLOSED columns, drag overlay
- Issue list page fully wired: TanStack Query fetching, 300ms debounced search, F/V keyboard shortcuts, loading skeleton, empty states

## Task Commits

1. **Task 1: Build IssueFilterBar** - `4847d7b` (feat)
2. **Task 2: Build IssueTable, IssueKanban, wire issue list route** - `444d226` (feat)

## Files Created/Modified

- `src/components/issues/IssueFilterBar.tsx` - Filter chips, sort, view toggle, sync button
- `src/components/issues/IssueTable.tsx` - Virtualized table via TanStack Virtual at 44px rows
- `src/components/issues/IssueKanban.tsx` - Kanban board with dnd-kit, OPEN/CLOSED columns
- `src/routes/projects/[id]/issues/index.tsx` - Issue list page replacing stub
- `src/hooks/useDebounce.ts` - Generic debounce hook (300ms keyword search)
- `src/components/ui/input.tsx` - shadcn Input component (new)
- `src/components/ui/scroll-area.tsx` - shadcn ScrollArea component (new)
- `src/components/ui/select.tsx` - shadcn Select component (new)

## Decisions Made

- dnd-kit drag is visual-only in Phase 2 — toast "state changes coming in a future update" informs users without false API calls
- Keyword debounced 300ms before updating queryKey — avoids a Rust `list_issues` call on every keystroke
- Assignees list derived in-memory from current issue set (not a separate query) — cheaper and always in sync with filtered results

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed missing shadcn UI components (input, scroll-area, select)**
- **Found during:** Task 1 (IssueFilterBar)
- **Issue:** `input.tsx`, `scroll-area.tsx`, and `select.tsx` were not in `src/components/ui/` but referenced by both FilterBar and Kanban components
- **Fix:** Ran `npx shadcn@latest add input scroll-area select`
- **Files modified:** src/components/ui/input.tsx, scroll-area.tsx, select.tsx
- **Verification:** pnpm tsc --noEmit exits 0
- **Committed in:** 444d226 (Task 2 commit)

**2. [Rule 2 - Missing Critical] Created useDebounce hook**
- **Found during:** Task 2 (issue list page)
- **Issue:** Page imported `@/hooks/useDebounce` but file didn't exist
- **Fix:** Created `src/hooks/useDebounce.ts` with generic debounce implementation
- **Files modified:** src/hooks/useDebounce.ts
- **Verification:** pnpm tsc --noEmit exits 0
- **Committed in:** 444d226 (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 missing critical)
**Impact on plan:** Both fixes required for compilation. No scope creep.

## Issues Encountered

None beyond the auto-fixed deviations above.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Issue list page fully functional for /projects/:projectId/issues route
- Filter bar, table view, and kanban view all operational
- viewMode and filters persist in Zustand store across navigation
- Ready for Phase 3 (PTY/terminal) and Focus mode (Phase 5) which use this list as entry point

---
*Phase: 02-github-data-layer*
*Completed: 2026-03-28*
