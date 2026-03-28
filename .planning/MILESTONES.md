# Milestones

## v1.0 MVP (Shipped: 2026-03-28)

**Phases completed:** 6 phases, 38 plans, 51 tasks

**Key accomplishments:**

- Tauri 2.x app with SQLite migrations (app_config + projects tables), all plugins registered (store/shell/sql), fix-path-env PATH fix, and full capability grants
- One-liner:
- shadcn/ui with 7 Radix-based components (button/dialog/badge/tooltip/separator/sheet/sonner), Tailwind v4 CSS variables, and vitest/jsdom with @testing-library/react — smoke test passes
- One-liner:
- Task 1 — CLI detection + banner:
- `useKeyboardShortcut` hook and `KeyboardShortcutOverlay` Dialog implementing the ? help overlay and Cmd+, Settings navigation
- All 7 Phase 1 requirements verified: 17 frontend + 4 Rust tests pass, TypeScript clean, Rust compiles clean
- One-liner:
- `validate_repo(app, url)`
- 1. [Rule 1 - Bug] Fixed incorrect tauri-plugin-sql API usage
- One-liner:
- One-liner:
- Virtualized issue table (TanStack Virtual 44px rows) and kanban board (dnd-kit) with SQL-backed filter bar wired to /projects/:id/issues
- IssueMarkdown
- Phase 2 keyboard shortcuts (N/F/V) added to sectioned overlay and session-only view preference toggle wired to settings via useUiStore
- tauri-plugin-pty and tauri-plugin-os wired into the Tauri builder chain with pty:default and os:default capability permissions, enabling the full PTY IPC surface from JS
- Zustand terminal tab store with addTab/closeTab/setActiveTab/markTabDead and full TDD test coverage (13 tests, all green)
- xterm.js TerminalPane with PTY lifecycle, TerminalTab strip, and TerminalPanel container composing full terminal UI with tab management and close confirmation dialog
- PTY terminal stack fully wired into the app: /terminal route, Sidebar nav item (SquareTerminal), and JetBrains Mono font loaded via Google Fonts CDN
- SQLite schema for session logging: work_sessions + session_chunks tables, FTS5 keyword search, sync triggers, and git2/flate2/regex/once_cell Cargo deps
- All 8 session Tauri commands in sessions.rs — password scrubbing, gzip chunk storage, command extraction, git2 diff, FTS5 search, gh/claude CLI integration
- 1. [Rule 3 - Blocking] Exported `cmd` from bindings.ts
- Three composable session UI components: collapsible SessionCard with AI summary generation + GitHub posting, FTS SessionSearchBar, and SessionHistoryPanel with TanStack Query and 300ms debounced keyword search
- 1. [Rule 1 - Bug] Fixed StoreOptions type mismatch in tauri-plugin-store load() call
- useEffect in IssueDetailPage now calls startSession(issueId, projectId) on issue load and endSession on unmount, closing the gap where startSession had zero callers in production
- Installed react-resizable-panels + @tauri-apps/plugin-notification, added opener/notification Rust crates to Cargo.toml, and registered both plugins in lib.rs and capabilities — cargo check passes clean.
- Six RED-state test/mock files establishing the TDD spec for FocusWorkspace, ActionBar, useNotifications, and NotificationCenter — all four fail on missing-module import errors, confirming clean RED baseline
- Three new Tauri commands (create_branch, create_pr, list_notifications) wired into lib.rs and bindings.ts, enabling Wave 3 FocusWorkspace and notification UI plans to run.
- FocusWorkspace split-pane view with resizable panels, ActionBar gh CLI actions (Create Branch, Create PR, Open in Editor), focus route, and editor command setting
- useNotifications hook
- All 79 Phase 5 tests pass green — split-pane workspace, action bar, notification center, and bell badge verified by automated suite; human checkpoint auto-approved in autonomous mode
- One-liner:
- recharts 3.8.1 + tauri-plugin-updater installed, jsdom-compatible recharts mock created, four RED test files scaffolded covering all analytics and distribution requirements
- Tauri updater plugin wired to GitHub Releases with createUpdaterArtifacts + updater:default capability — pnpm tauri build with a real Ed25519 signing key will produce .sig artifacts
- Four SQLite-backed Rust analytics commands (velocity, time-to-close, label distribution, personal stats) registered in lib.rs and exported with TypeScript interfaces in bindings.ts
- Recharts dual-series AreaChart velocity dashboard with Zustand time range store, label distribution BarChart, personal stats cards, and per-project/all-projects tab layout — all 84 tests GREEN
- tauri_plugin_updater registered in lib.rs with #[cfg(desktop)] guard, useUpdateCheck hook with DEV guard and OS-native dialog wired at App root, completing Phase 6 distribution-ready ResolveKit v1.0

---
