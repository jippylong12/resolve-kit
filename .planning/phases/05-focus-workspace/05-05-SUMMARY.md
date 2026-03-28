---
phase: "05-focus-workspace"
plan: "05"
subsystem: "notifications"
tags: [notifications, polling, zustand, tanstack-query, os-notifications, tauri-plugin-notification]
dependency_graph:
  requires: ["05-03"]
  provides: [notification-polling, notification-center, sidebar-badge]
  affects: [layout, sidebar, notifications-route]
tech_stack:
  added: []
  patterns: [tanstack-query-refetch-interval, zustand-store, useRef-deduplication, tdd-red-green]
key_files:
  created:
    - src/hooks/useNotifications.ts
    - src/stores/notifications.store.ts
    - src/components/notifications/NotificationCenter.tsx
    - src/components/notifications/NotificationGroup.tsx
    - src/components/notifications/NotificationBadge.tsx
  modified:
    - src/routes/notifications.tsx
    - src/components/Sidebar.tsx
    - src/routes/layout.tsx
    - src/bindings.ts
decisions:
  - "NotificationThread interface changed from camelCase to snake_case in bindings.ts to match actual Tauri serde serialization output"
metrics:
  duration: "5 minutes"
  completed_date: "2026-03-28"
  tasks_completed: 2
  files_changed: 9
---

# Phase 05 Plan 05: Notification Polling System Summary

Notification polling pipeline from gh API to OS notifications and in-app center, with 60s TanStack Query polling, useRef deduplication, Zustand store sync, grouped NotificationCenter UI, amber badge on Sidebar Bell icon, and layout-level global polling.

## Tasks Completed

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | useNotifications hook + notifications store | e4f4b4f | src/hooks/useNotifications.ts, src/stores/notifications.store.ts, src/bindings.ts |
| 2 | NotificationCenter, badge, stub route, sidebar + layout wiring | 4edfe4c | NotificationCenter.tsx, NotificationGroup.tsx, NotificationBadge.tsx, notifications.tsx, Sidebar.tsx, layout.tsx |

## What Was Built

**useNotifications hook** (`src/hooks/useNotifications.ts`):
- TanStack Query with `refetchInterval: 60_000` and `staleTime: 55_000`
- `useRef<Set<string>>` deduplication — same thread ID never fires OS notification twice
- One-time permission check on mount via `isPermissionGranted` / `requestPermission`
- Filters for `reason === "mention" || reason === "review_requested"` only
- Syncs all threads to Zustand store via `setThreads`

**Notifications Zustand store** (`src/stores/notifications.store.ts`):
- `threads`, `unreadCount` (derived), `setThreads` action
- `unreadCount` recalculated on every `setThreads` call

**NotificationCenter** (`src/components/notifications/NotificationCenter.tsx`):
- Groups threads by `repository_full_name`, sorts unread repos first
- Empty state: "No notifications / You're all caught up"
- Delegates per-group rendering to `NotificationGroup`

**NotificationGroup** (`src/components/notifications/NotificationGroup.tsx`):
- Group header with repo name and thread count badge
- Per-thread item: subject title, reason label, relative timestamp, unread dot

**NotificationBadge** (`src/components/notifications/NotificationBadge.tsx`):
- Renders nothing when `count === 0`
- Amber pill overlay with capped display at "99+"

**Sidebar** (`src/components/Sidebar.tsx`):
- Reads `unreadCount` from `useNotificationsStore`
- Wraps Bell NavItem in `relative` div with `NotificationBadge` overlay

**Layout** (`src/routes/layout.tsx`):
- `useNotifications()` called at layout level — polling runs globally while app is open

**Notifications route** (`src/routes/notifications.tsx`):
- Stub replaced with full `NotificationCenter` wired to store threads

## Test Results

```
Test Files  2 passed (2)
Tests       6 passed (6)
```

All tests GREEN:
- `useNotifications.test.ts`: 3 tests (mention fires notification, subscribed does not, dedup prevents double-fire)
- `NotificationCenter.test.tsx`: 3 tests (groups by repo, shows subject titles, empty state)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed NotificationThread interface snake_case mismatch**
- **Found during:** Task 1, when reviewing test fixtures and Rust struct
- **Issue:** `bindings.ts` had manually-set camelCase fields (`subjectTitle`, `repositoryFullName`, etc.) but Rust struct uses snake_case without `serde(rename_all = "camelCase")` — actual Tauri IPC output would be snake_case, matching the pre-written test fixtures
- **Fix:** Updated `NotificationThread` interface in `bindings.ts` to use snake_case (`subject_title`, `repository_full_name`, `repository_name`, `updated_at`). Components use snake_case field access throughout.
- **Files modified:** `src/bindings.ts`
- **Commit:** e4f4b4f

## Known Stubs

None. All data paths are wired: polling hook → Zustand store → NotificationCenter renders live store data.

## Self-Check: PASSED

All created files exist on disk. Both task commits verified in git log.
