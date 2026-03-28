---
phase: 01-foundation
plan: 04
subsystem: frontend-shell
tags: [tailwind, dark-mode, react-router, zustand, sidebar, fouc, tdd]
dependency_graph:
  requires: [01-02, 01-03]
  provides: [app-shell, routing, sidebar, dark-mode, zustand-stores]
  affects: [all-subsequent-plans]
tech_stack:
  added: []
  patterns:
    - Tailwind v4 @custom-variant dark class-based dark mode
    - FOUC prevention via async theme init before ReactDOM.createRoot
    - createHashRouter for Tauri WebView compatibility
    - Zustand stores for UI and CLI state management
    - TDD: RED test commit → GREEN implementation commit
key_files:
  created:
    - src/styles/app.css
    - src/stores/ui.store.ts
    - src/stores/cli.store.ts
    - src/components/Sidebar.tsx
    - src/components/NavItem.tsx
    - src/routes/layout.tsx
    - src/routes/projects.tsx
    - src/routes/analytics.tsx
    - src/routes/notifications.tsx
    - src/routes/settings.tsx
    - src/components/__tests__/Sidebar.test.tsx
  modified:
    - src/main.tsx
    - src/App.tsx
decisions:
  - "Kept globals.css for shadcn CSS variables; app.css adds @custom-variant dark and @theme tokens on top — no conflict"
  - "createHashRouter used per Pitfall 5 (Tauri WebView custom protocol makes history routing unreliable)"
  - "FOUC prevention: async init() in main.tsx loads tauri-plugin-store and applies dark class before ReactDOM.createRoot"
metrics:
  duration_minutes: 6
  completed_date: "2026-03-28"
  tasks_completed: 2
  files_created: 11
  files_modified: 2
requirements_met: [FOUND-05, POLI-01]
---

# Phase 01 Plan 04: App Shell — CSS, Routing, Sidebar Summary

**One-liner:** Tailwind v4 dark-mode with FOUC prevention, createHashRouter with 4-view routing, collapsible Zustand-backed sidebar, and typed CLI/UI stores.

## What Was Built

The complete app shell for ResolveKit — the visual skeleton every subsequent phase fills with content.

**Task 1:** Tailwind v4 CSS foundation, FOUC-preventing theme init, Zustand stores
- `src/styles/app.css`: Tailwind v4 import, `@custom-variant dark (&:where(.dark, .dark *))`, `@theme` block with accent/success/warning/error/muted colors and Inter/JetBrains Mono fonts
- `src/main.tsx`: async `init()` reads `tauri-plugin-store` settings.json, applies `dark` class to `<html>` BEFORE `ReactDOM.createRoot()` — zero FOUC
- `src/stores/ui.store.ts`: `useUiStore` with `sidebarCollapsed`, `setSidebarCollapsed`, `toggleSidebar`
- `src/stores/cli.store.ts`: `useCliStore` with `gh`, `claude`, `loading`, banner dismissed state

**Task 2 (TDD):** React Router, layout, Sidebar component, route stubs
- `src/App.tsx`: `createHashRouter` with 5 routes (index + projects, analytics, notifications, settings) wrapped in `QueryClientProvider`
- `src/routes/layout.tsx`: Root layout — `<Sidebar />` + `<Outlet />` in full-height flex container
- `src/components/Sidebar.tsx`: Collapsible sidebar (240px ↔ 64px via inline `style.width`), 200ms CSS transition, 4 NavItems, chevron toggle button with `data-testid="sidebar-toggle"`
- `src/components/NavItem.tsx`: `NavLink` with amber-500 active state (2px left border + bg-amber-500/10), tooltip when collapsed
- Route stubs: `projects.tsx`, `analytics.tsx`, `notifications.tsx`, `settings.tsx`

## Test Results

```
Test Files  2 passed (2)
     Tests  4 passed (4)
  Duration  576ms
```

All Sidebar tests pass:
- renders 4 nav items (Projects, Analytics, Notifications, Settings)
- renders ResolveKit wordmark
- calls toggleSidebar when chevron button clicked

## Commits

| Hash | Type | Description |
|------|------|-------------|
| 50086c5 | feat | Tailwind v4 CSS setup, FOUC-preventing theme init, and Zustand stores |
| 37361b4 | test | Add failing Sidebar tests (TDD RED) |
| ef1a19b | feat | React Router setup, layout route, Sidebar component, and route stubs |

## Deviations from Plan

### Auto-fixed Issues

None — plan executed exactly as written.

### Notes

- `globals.css` (shadcn CSS variables) was preserved alongside the new `src/styles/app.css`. Both are compatible — globals.css has shadcn's HSL CSS variables under `@layer base`, app.css adds the Tailwind v4 `@custom-variant dark` directive and `@theme` tokens. No conflict.
- `vite.config.ts` already had `@tailwindcss/vite` plugin — no changes needed.

## Known Stubs

Route pages are intentional stubs — they render minimal heading content. Each will be wired with real data in subsequent plans:
- `src/routes/projects.tsx` — stub, Plan 05+ will add project dashboard
- `src/routes/analytics.tsx` — stub, Phase 2 will add analytics views
- `src/routes/notifications.tsx` — stub, Phase 2 will add notification list
- `src/routes/settings.tsx` — stub, Plan 06 will add CLI status indicators and theme toggle

These stubs are expected per the plan spec ("no content yet except stubs") and do not block the plan's goal of a navigable app shell.
