---
phase: 05-focus-workspace
verified: 2026-03-28T17:18:00Z
status: gaps_found
score: 9/10 must-haves verified
re_verification: false
gaps:
  - truth: "Action bar provides create branch, open in editor, create PR, AND comment"
    status: failed
    reason: "WORK-03 explicitly lists 'comment' as a required action bar button. ActionBar.tsx has Create Branch, Create PR, and Open in Editor but no comment button."
    artifacts:
      - path: "src/components/workspace/ActionBar.tsx"
        issue: "Missing comment button; WORK-03 requirement includes 'create branch, open in editor, create PR, comment'"
    missing:
      - "Add a 'Comment' button to ActionBar that invokes gh issue comment (or the existing addComment binding) for the current issue"
human_verification:
  - test: "Open any project issue and click the amber Focus button in the top bar"
    expected: "Navigates to /focus route; horizontal split pane renders with issue detail on left and terminal on right; divider handle visible between panels"
    why_human: "Split-pane layout, resize behavior, and divider hover color (amber) require visual inspection; xterm.js canvas output cannot be verified programmatically"
  - test: "Drag the center divider between issue detail and terminal panels"
    expected: "Both panels resize proportionally; divider turns amber on hover; layout respects min-size constraints"
    why_human: "Drag interaction and CSS hover state cannot be verified with grep or test suite"
  - test: "Navigate to Notifications page in sidebar"
    expected: "Page shows grouped threads by repository or 'No notifications / You're all caught up' empty state — not a placeholder stub"
    why_human: "Requires real gh auth for live data; empty-state display is UI-observable"
  - test: "Check Sidebar Bell icon when unread GitHub notifications exist"
    expected: "Amber badge with count overlays the Bell icon"
    why_human: "Requires real gh auth and unread notifications in GitHub account"
---

# Phase 5: Focus Workspace Verification Report

**Phase Goal:** Users work on issues in a split-pane workspace that combines issue context, terminal, and gh-backed actions with OS notifications keeping them informed
**Verified:** 2026-03-28T17:18:00Z
**Status:** gaps_found — 1 gap (WORK-03 missing comment button)
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Split-pane workspace renders issue detail + terminal panels | ✓ VERIFIED | FocusWorkspace.tsx uses Group+Panel from react-resizable-panels; focus route exists; tests pass |
| 2 | Panels are resizable via draggable handle | ✓ VERIFIED | ResizeHandle.tsx uses Separator from react-resizable-panels (v4 API); wired in FocusWorkspace |
| 3 | Action bar provides Create Branch, Create PR, Open in Editor | ✓ VERIFIED | ActionBar.tsx has all three with aria-labels; tests confirm button rendering |
| 4 | Action bar provides comment button (WORK-03) | ✗ FAILED | No comment button in ActionBar.tsx; WORK-03 explicitly lists "comment" as required |
| 5 | Create Branch wraps gh issue develop via Rust command | ✓ VERIFIED | workspace.rs create_branch calls gh issue develop --checkout; wired in lib.rs + bindings.ts |
| 6 | Create PR wraps gh pr create via Rust command | ✓ VERIFIED | workspace.rs create_pr calls gh pr create --fill; wired in lib.rs + bindings.ts |
| 7 | Open in Editor calls openPath with editor command from settings | ✓ VERIFIED | ActionBar loads editorCommand from settings.json; passes to openPath; settings.tsx has Editor section |
| 8 | OS notifications fire for mention/review_requested threads only | ✓ VERIFIED | useNotifications.ts filters reason; useRef deduplication; 3 passing tests confirm behavior |
| 9 | Notifications poll every 60s via TanStack Query | ✓ VERIFIED | refetchInterval: 60_000 in useNotifications.ts; useNotifications() called in layout.tsx |
| 10 | Notification center groups threads by repository | ✓ VERIFIED | NotificationCenter.tsx groups by repository_full_name; NotificationGroup renders per repo |

**Score:** 9/10 truths verified

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `package.json` | react-resizable-panels + plugin-notification deps | ✓ VERIFIED | "react-resizable-panels": "^4.8.0", "@tauri-apps/plugin-notification": "^2.3.3" |
| `src-tauri/Cargo.toml` | tauri-plugin-opener + tauri-plugin-notification crates | ✓ VERIFIED | Lines 37-38: both at version "2" |
| `src-tauri/capabilities/default.json` | opener:default + notification:default permissions | ✓ VERIFIED | Lines 18-19 |
| `src-tauri/src/lib.rs` | Plugin registrations + command registrations | ✓ VERIFIED | Lines 87-88 register plugins; lines 67-69 register commands in collect_commands! |
| `src-tauri/src/commands/workspace.rs` | create_branch + create_pr Rust commands | ✓ VERIFIED | Both functions exist with #[tauri::command] + #[specta::specta]; call app.shell() |
| `src-tauri/src/commands/notifications.rs` | list_notifications + NotificationThread type | ✓ VERIFIED | Struct defined; command calls gh api /notifications |
| `src-tauri/src/commands/mod.rs` | pub mod workspace + pub mod notifications | ✓ VERIFIED | Lines 3 and 6 |
| `src/bindings.ts` | createBranch, createPr, listNotifications, NotificationThread | ✓ VERIFIED | Lines 47-72; NotificationThread uses snake_case matching Rust output |
| `src/components/workspace/FocusWorkspace.tsx` | PanelGroup + IssueDetail + TerminalPanel + ActionBar | ✓ VERIFIED | All composed; uses react-resizable-panels v4 API (Group/orientation instead of PanelGroup/direction) |
| `src/components/workspace/ActionBar.tsx` | Create Branch, Create PR, Open in Editor buttons | ✓ VERIFIED | All three present with commands.createBranch, commands.createPr, openPath |
| `src/components/workspace/ResizeHandle.tsx` | PanelResizeHandle wrapper | ✓ VERIFIED | Uses Separator (v4 equivalent); exported and composed into FocusWorkspace |
| `src/routes/projects/[id]/issues/[number]/focus.tsx` | Focus route mounting FocusWorkspace | ✓ VERIFIED | Reads projectPath from store; derives repoSlug; renders FocusWorkspace |
| `src/routes/projects/[id]/issues/[number].tsx` | Focus button navigating to /focus | ✓ VERIFIED | Line 85: navigate to /focus route with amber Focus button |
| `src/App.tsx` | focus route registered in router | ✓ VERIFIED | Line 28: projects/:projectId/issues/:issueNumber/focus registered |
| `src/routes/settings.tsx` | editorCommand text input persisted to settings.json | ✓ VERIFIED | Lines 28-49, 144: state + load/save wired |
| `src/hooks/useNotifications.ts` | 60s polling + dedup + OS notification side-effect | ✓ VERIFIED | refetchInterval: 60_000; seenIds useRef; sendNotification filtered to mention/review_requested |
| `src/stores/notifications.store.ts` | Zustand store with unreadCount | ✓ VERIFIED | setThreads derives unreadCount; imported by Sidebar and layout |
| `src/components/notifications/NotificationCenter.tsx` | Grouped thread list with empty state | ✓ VERIFIED | Groups by repository_full_name; renders NotificationGroup; "No notifications" empty state |
| `src/components/notifications/NotificationBadge.tsx` | Badge showing unread count | ✓ VERIFIED | Returns null when count=0; amber badge otherwise |
| `src/routes/notifications.tsx` | Replaced stub with NotificationCenter | ✓ VERIFIED | Reads threads from store; renders NotificationCenter |
| `src/components/Sidebar.tsx` | Bell icon with NotificationBadge overlay | ✓ VERIFIED | useNotificationsStore imported; NotificationBadge rendered with unreadCount |
| `src/__mocks__/@tauri-apps/plugin-notification.ts` | vi.fn() stubs | ✓ VERIFIED | isPermissionGranted, requestPermission, sendNotification mocked |
| `src/__mocks__/@tauri-apps/plugin-opener.ts` | vi.fn() stub for openPath | ✓ VERIFIED | openPath mocked |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src-tauri/src/lib.rs` | tauri_plugin_opener::init() | .plugin() chain | ✓ WIRED | Line 87 |
| `src-tauri/src/lib.rs` | tauri_plugin_notification::init() | .plugin() chain | ✓ WIRED | Line 88 |
| `workspace.rs` | gh issue develop | app.shell().command("gh") | ✓ WIRED | Lines 14-27 |
| `notifications.rs` | gh api /notifications | app.shell().command("gh").args(["api","/notifications",...]) | ✓ WIRED | Lines ~50-60 |
| `src-tauri/src/lib.rs` | create_branch, create_pr, list_notifications | collect_commands! macro | ✓ WIRED | Lines 67-69 |
| `src/bindings.ts` | createBranch / createPr / listNotifications | invoke() calls | ✓ WIRED | Lines 47-54 |
| `ActionBar.tsx` | commands.createBranch | commands.createBranch(issueNumber, repoSlug) | ✓ WIRED | Line 33 |
| `ActionBar.tsx` | openPath from plugin-opener | openPath(projectPath, editorCmd) | ✓ WIRED | Line 56 |
| `FocusWorkspace.tsx` | react-resizable-panels Group | import { Panel, Group as PanelGroup } | ✓ WIRED | Line 2 |
| `[number].tsx` Focus button | focus.tsx route | navigate(`/projects/${projectId}/issues/${issueNumber}/focus`) | ✓ WIRED | Line 85 |
| `useNotifications.ts` | commands.listNotifications | queryFn: () => commands.listNotifications() | ✓ WIRED | Line 18 |
| `useNotifications.ts` | sendNotification | sendNotification({title, body}) in useEffect | ✓ WIRED | Lines 51-54 |
| `layout.tsx` | useNotifications | useNotifications() called at layout level | ✓ WIRED | Line 10 |
| `Sidebar.tsx` | useNotificationsStore unreadCount | useNotificationsStore((s) => s.unreadCount) | ✓ WIRED | Line 11 |

---

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|-------------------|--------|
| `FocusWorkspace.tsx` | issue, comments | commands.getIssue / getComments via useQuery | Yes — pre-existing Phase 4 bindings, not empty stubs | ✓ FLOWING |
| `useNotifications.ts` | threads | commands.listNotifications() via useQuery (60s interval) | Yes — gh api /notifications, parsed to NotificationThread[] | ✓ FLOWING |
| `NotificationCenter.tsx` | threads prop | useNotificationsStore (set by useNotifications) | Yes — flows from polling hook via store | ✓ FLOWING |
| `Sidebar.tsx` | unreadCount | useNotificationsStore((s) => s.unreadCount) | Yes — derived in setThreads from live data | ✓ FLOWING |
| `ActionBar.tsx` | editorCmd | settings.json via plugin-store load() | Yes — reads persisted string; falls back to undefined | ✓ FLOWING |

---

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| All Phase 5 tests pass | pnpm vitest run (scoped) | 13 passed (4 test files) | ✓ PASS |
| Full test suite (no regressions) | pnpm vitest run | 79 passed (13 test files) | ✓ PASS |
| create_branch exports from bindings | grep createBranch src/bindings.ts | Line 47 found | ✓ PASS |
| useNotifications polling interval | grep "refetchInterval: 60_000" src/hooks/useNotifications.ts | Line 19 found | ✓ PASS |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|---------|
| WORK-01 | 05-04 | Focus mode displays split-pane: issue detail + terminal panel | ✓ SATISFIED | FocusWorkspace.tsx renders PanelGroup with IssueDetail and TerminalPanel panels |
| WORK-02 | 05-04 | Panels are resizable | ✓ SATISFIED | ResizeHandle.tsx (Separator) between panels; react-resizable-panels handles drag |
| WORK-03 | 05-04 | Action bar provides: create branch, open in editor, create PR, comment | ✗ BLOCKED | ActionBar has Create Branch, Create PR, Open in Editor — missing "comment" button |
| WORK-04 | 05-03 | Create branch wraps gh issue develop {number} | ✓ SATISFIED | workspace.rs create_branch; ActionBar calls commands.createBranch |
| WORK-05 | 05-03 | Create PR wraps gh pr create | ✓ SATISFIED | workspace.rs create_pr calls gh pr create --fill; ActionBar calls commands.createPr |
| WORK-06 | 05-01, 05-04 | Open in editor launches configured editor at repo path | ✓ SATISFIED | openPath called with projectPath + editorCommand from settings.json |
| NOTF-01 | 05-03, 05-05 | App polls GitHub for new comments on tracked issues | ✓ SATISFIED | list_notifications polls gh api /notifications; refetchInterval 60s |
| NOTF-02 | 05-03, 05-05 | App polls for @mentions and review requests | ✓ SATISFIED | useNotifications filters reason=mention/review_requested for OS notifications |
| NOTF-03 | 05-01, 05-05 | OS-level notifications via Tauri notification API | ✓ SATISFIED | tauri-plugin-notification registered; sendNotification called for high-signal threads |
| NOTF-04 | 05-02, 05-05 | Notification center view showing recent activity across all projects | ✓ SATISFIED | NotificationCenter groups by repository; rendered on /notifications route |

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/components/workspace/ActionBar.tsx` | N/A | Missing comment button | ✗ Blocker | WORK-03 requirement not fully satisfied |

No TODO/FIXME/placeholder comments found in phase 5 implementation files. No empty return stubs. No hardcoded empty state passed to dynamic renderers.

**Note — API Deviation (non-blocking):** FocusWorkspace uses `Group as PanelGroup` with `orientation="horizontal"` and `id=` instead of the plan's `PanelGroup` with `direction="horizontal"` and `autoSaveId=`. This is because react-resizable-panels v4.x changed its API. The test file was updated to mock `Group` and `Separator` accordingly — tests pass, functionality is equivalent, and the plan's `autoSaveId` acceptance criterion is not satisfied literally. However, the `id` prop provides equivalent panel state identification. This is informational — the behavior goal is met.

---

### Human Verification Required

#### 1. Split-Pane Layout

**Test:** Run `pnpm tauri dev`, navigate to a project, open any issue, click the amber "Focus" button in the issue header.
**Expected:** Split-pane view renders with issue detail scrollable on the left, embedded terminal on the right, and a visible divider between them.
**Why human:** xterm.js canvas rendering and split-pane visual layout cannot be verified programmatically.

#### 2. Resize Handle Interaction

**Test:** In focus mode, drag the vertical divider between the issue and terminal panels.
**Expected:** Both panels resize proportionally; divider turns amber/orange on hover; resize persists while dragging.
**Why human:** CSS hover state and drag interaction require visual/manual verification.

#### 3. Notification Center Empty State

**Test:** Navigate to the Notifications page in the sidebar (Bell icon).
**Expected:** Either a grouped list of GitHub notification threads, or the "No notifications / You're all caught up" empty state — not a bare placeholder page.
**Why human:** Requires live gh auth or observing rendered UI state.

#### 4. Sidebar Badge

**Test:** With unread GitHub notifications in your GitHub account, open the app and check the Sidebar Bell icon.
**Expected:** Amber badge with unread count overlays the Bell icon.
**Why human:** Requires real gh auth with unread notifications to trigger badge display.

---

### Gaps Summary

**1 gap blocking full goal achievement:**

**WORK-03 — Missing comment button in ActionBar**

REQUIREMENTS.md defines WORK-03 as: "Action bar provides: create branch, open in editor, create PR, comment." The ActionBar component implements three of the four: Create Branch, Create PR, and Open in Editor. A "comment" button (posting a GitHub issue comment via `gh issue comment` or the existing bindings) is absent. The existing `addComment` command from Phase 2 (issues.rs) could provide this without new Rust code — only an ActionBar button and handler are needed.

All other phase goals are achieved. 9 of 10 observable truths verified, 79/79 tests pass, all key links wired, data flows from real sources.

---

_Verified: 2026-03-28T17:18:00Z_
_Verifier: Claude (gsd-verifier)_
