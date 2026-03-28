---
phase: 01-foundation
plan: 05
subsystem: frontend-ui
tags: [cli-detection, banner, theme, settings, zustand, tauri-plugin-store, tdd]
one_liner: "CLI detection IPC wired to dismissible banners, ThemeToggle with store persistence, and Settings CLI status page with dot indicators"
dependency_graph:
  requires:
    - 01-04 (Zustand stores including useCliStore with dismiss actions, app shell layout, Sidebar)
    - 01-02 (bindings.ts with commands.detectGh and commands.detectClaude)
  provides:
    - useCliStatus hook: detects gh/claude on mount, updates useCliStore
    - CliStatusBanner: amber banner for missing gh, slate-700 for missing claude, dismissible
    - useTheme: reads from classList, persists to tauri-plugin-store
    - ThemeToggle: Sun/Moon icon button in Sidebar footer
    - Settings page: CLI Status section with StatusDot, path badges, install links
  affects:
    - src/routes/layout.tsx (wires useCliStatus and CliStatusBanner above Outlet)
    - src/components/Sidebar.tsx (adds ThemeToggle)
tech_stack:
  added: []
  patterns:
    - TDD red-green cycle for both tasks
    - vi.mock with vi.fn().mockReturnValue for mutable store mocking in tests
    - useCallback + useState for toggle logic without useReducer
    - classList.toggle("dark", bool) for controlled class mutation
key_files:
  created:
    - src/hooks/useCliStatus.ts
    - src/hooks/useTheme.ts
    - src/components/CliStatusBanner.tsx
    - src/components/ThemeToggle.tsx
    - src/components/__tests__/CliStatusBanner.test.tsx
    - src/hooks/__tests__/useTheme.test.ts
  modified:
    - src/routes/layout.tsx
    - src/routes/settings.tsx
    - src/components/Sidebar.tsx
decisions:
  - "useCliStore mock uses vi.fn().mockReturnValue pattern (not nested vi.mock factory overrides) for per-test store state control"
  - "CliStatusBanner renders null (not empty div) when both CLIs found or both banners dismissed — avoids phantom DOM nodes"
  - "useTheme reads initial theme from document.documentElement.classList rather than async store read — avoids FOUC on toggle"
metrics:
  duration_seconds: 149
  completed_date: "2026-03-28"
  tasks_completed: 2
  files_changed: 9
---

# Phase 01 Plan 05: CLI Status UI, ThemeToggle, and Settings — Summary

CLI detection IPC wired to dismissible banners, ThemeToggle with store persistence, and Settings CLI status page with dot indicators.

## Tasks Completed

| # | Name | Commit | Files |
|---|------|--------|-------|
| 1 | useCliStatus hook, CliStatusBanner, layout wiring | e9cc222 | useCliStatus.ts, CliStatusBanner.tsx, layout.tsx, CliStatusBanner.test.tsx |
| 2 | ThemeToggle, useTheme hook, Settings CLI status page | 0d2e30d | useTheme.ts, ThemeToggle.tsx, settings.tsx, Sidebar.tsx, useTheme.test.ts |

## What Was Built

**Task 1 — CLI detection + banner:**
- `useCliStatus` hook calls `commands.detectGh()` and `commands.detectClaude()` in a `useEffect` on mount, writing results to `useCliStore`
- `CliStatusBanner` renders amber banner with AlertTriangle when gh is missing, slate-700 banner with Info icon when claude is missing
- Both banners are dismissible via Zustand session state (not persisted — re-checks on next launch)
- `layout.tsx` updated to call `useCliStatus()` and render `<CliStatusBanner />` above the `<Outlet />` in a flex column
- 5 component tests cover: both found (renders null), gh missing copy, claude missing copy, dismiss click, both dismissed (renders null)

**Task 2 — Theme + Settings:**
- `useTheme` reads initial theme from `document.documentElement.classList` (avoids async FOUC), toggles `.dark` class and persists to `settings.json` via `tauri-plugin-store`
- `ThemeToggle` shows Sun icon in dark mode, Moon icon in light mode, with `aria-label` for accessibility
- `Sidebar` updated to render `<ThemeToggle />` between Settings NavItem and collapse button
- `SettingsPage` replaced stub with full CLI Status section: `StatusDot` component (green/red dot), GitHub CLI row with path badge or install link, Claude CLI row with path badge or optional install link
- 3 useTheme tests cover: initial state from classList, toggle dark→light (removes class), toggle light→dark (adds class)

## Test Results

```
Test Files  5 passed (5)
Tests       17 passed (17)
```

## Deviations from Plan

### Auto-fixed Issues

None.

### Notes

The original test file in the plan used `vi.mock` with a factory closure that couldn't be overridden per-test. Replaced with `vi.fn().mockReturnValue` pattern and a `setMockStore` helper for per-test control. This is consistent with the pattern used in Sidebar.test.tsx from Plan 04.

The linter/formatter automatically added `KeyboardShortcutOverlay` import to `layout.tsx` after our write — this was a pre-existing component from a parallel plan agent and is correct behavior.

## Known Stubs

None — all components are wired to real Zustand store state. Settings page data comes directly from `useCliStore` which is populated by `useCliStatus` on every launch.

## Self-Check: PASSED

Files verified:
- src/hooks/useCliStatus.ts — FOUND
- src/hooks/useTheme.ts — FOUND
- src/components/CliStatusBanner.tsx — FOUND
- src/components/ThemeToggle.tsx — FOUND
- src/components/__tests__/CliStatusBanner.test.tsx — FOUND
- src/hooks/__tests__/useTheme.test.ts — FOUND
- src/routes/settings.tsx — FOUND (modified)
- src/components/Sidebar.tsx — FOUND (modified)
- src/routes/layout.tsx — FOUND (modified)

Commits verified:
- e9cc222 — feat(01-05): useCliStatus hook, CliStatusBanner, and layout wiring — FOUND
- 0d2e30d — feat(01-05): ThemeToggle, useTheme hook, Settings CLI status page — FOUND
