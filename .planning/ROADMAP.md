# Roadmap: ResolveKit

## Overview

ResolveKit builds in strict data-dependency order: foundation and database schema first, then the GitHub cache layer that feeds all issue UI, then the PTY terminal in isolation (highest-complexity component), then session logging on top of a stable PTY, then the Focus workspace that composes all prior components, and finally analytics and distribution once real data exists. Each phase delivers a complete, independently verifiable capability. Deviating from this sequence creates rework.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** - Tauri scaffold, SQLite migrations, CLI detection, app shell, theming, keyboard shortcuts (completed 2026-03-28)
- [x] **Phase 2: GitHub Data Layer** - Project management, issue fetch/cache via GraphQL, issue list and detail views (completed 2026-03-28)
- [x] **Phase 3: PTY Terminal** - Embedded xterm.js terminal with multiple tabs, all PTY pitfalls addressed (completed 2026-03-28)
- [x] **Phase 4: Session Logging** - PTY I/O capture, heuristic summaries, session history view (gap closure in progress) (completed 2026-03-28)
- [ ] **Phase 5: Focus Workspace** - Split-pane focus mode composing issues + terminal, action bar, OS notifications
- [x] **Phase 6: Analytics & Distribution** - Per-project analytics, contribution tracking, claude CLI summaries, installers (completed 2026-03-28)

## Phase Details

### Phase 1: Foundation
**Goal**: The app launches, detects required CLIs, persists data in SQLite, and provides a navigable shell with theming and keyboard shortcuts
**Depends on**: Nothing (first phase)
**Requirements**: FOUND-01, FOUND-02, FOUND-03, FOUND-04, FOUND-05, POLI-01, POLI-02
**Success Criteria** (what must be TRUE):
  1. App launches and immediately reports whether `gh` CLI is found and authenticated; if missing, shows guided installation steps
  2. App launches and reports `claude` CLI presence (optional — does not block launch if absent)
  3. SQLite database initializes with versioned schema migrations; app survives restarts without data loss
  4. App shell renders sidebar navigation with correct routing between all top-level views
  5. User can toggle light/dark theme and preference persists across restarts; `?` key opens keyboard shortcut overlay
**Plans**: 7 plans
**UI hint**: yes

Plans:
- [x] 01-01-PLAN.md — Tauri scaffold, Rust deps, plugin registration, SQLite migration
- [x] 01-02-PLAN.md — CLI detection commands (detect_gh, detect_claude) + tauri-specta bindings
- [x] 01-03-PLAN.md — shadcn/ui init, all Phase 1 components, vitest setup
- [x] 01-04-PLAN.md — App shell: Tailwind v4, FOUC fix, React Router, Sidebar, Zustand stores
- [x] 01-05-PLAN.md — CLI status UI (banner + settings), ThemeToggle with persistence
- [x] 01-06-PLAN.md — Keyboard shortcut hook, ? overlay, Cmd+, → Settings
- [x] 01-07-PLAN.md — Full test suite + human visual verification checkpoint

### Phase 2: GitHub Data Layer
**Goal**: Users can manage projects and browse GitHub issues from a local cache with full filter and detail support
**Depends on**: Phase 1
**Requirements**: PROJ-01, PROJ-02, PROJ-03, PROJ-04, PROJ-05, PROJ-06, PROJ-07, ISSU-01, ISSU-02, ISSU-03, ISSU-04, ISSU-05
**Success Criteria** (what must be TRUE):
  1. User can add a project by pasting a GitHub repo URL and choosing watch-only, clone, or fork+clone; project appears on dashboard
  2. Project dashboard shows all registered projects with name, owner, description, open issue count, PR count, and last activity
  3. Issues are fetched from GitHub GraphQL API on project add, cached in SQLite, and available for offline browsing
  4. User can filter and sort the issue list by label, assignee, milestone, state, date range, and keyword
  5. User can view full issue detail with rendered Markdown body, comment thread, linked PRs, labels, assignees, and milestone; can post a comment via `gh issue comment`
**Plans**: 8 plans
**UI hint**: yes

Plans:
- [x] 02-01-PLAN.md — Deps (octocrab, frontend libs), SQLite migration 002, Rust models
- [x] 02-02-PLAN.md — Rust project commands (validate_repo, add_project, remove_project, list_projects, sync_issues)
- [x] 02-03-PLAN.md — Rust issue commands (list_issues, get_issue, get_comments, get_labels, get_milestones, post_comment)
- [x] 02-04-PLAN.md — Frontend wiring: bindings.ts, types/github.ts, stores, App.tsx routes
- [x] 02-05-PLAN.md — Project dashboard UI (ProjectCard, AddProjectModal, ProjectGrid)
- [x] 02-06-PLAN.md — Issue list UI (IssueTable virtualized, IssueKanban dnd-kit, IssueFilterBar)
- [x] 02-07-PLAN.md — Issue detail UI (IssueDetail, IssueMarkdown GFM, CommentThread, CommentComposer)
- [x] 02-08-PLAN.md — Keyboard shortcuts update, settings view toggle, human visual checkpoint

### Phase 3: PTY Terminal
**Goal**: A production-quality embedded terminal runs in the app with multiple tabs, correct environment, and no resource leaks
**Depends on**: Phase 2
**Requirements**: TERM-01, TERM-02, TERM-03, TERM-04, TERM-05, TERM-06
**Success Criteria** (what must be TRUE):
  1. User can open a terminal tab scoped to a project directory; shell starts with correct PATH (including `gh` and `claude`) on macOS/Windows GUI launch
  2. Terminal renders correctly via xterm.js with `TERM=xterm-256color` set; backspace, arrow keys, TUI programs (vim, htop) all work in release builds
  3. User can open multiple terminal tabs, resize the terminal pane, copy/paste text, and scroll the scrollback buffer
  4. Closing a tab kills the PTY process and disposes the xterm.js instance without GPU memory accumulation; process exit is indicated in UI
  5. PTY output streaming does not freeze or crash the app under high throughput (Tauri Channels transport used, not emit)
**Plans**: 5 plans
**UI hint**: yes

Plans:
- [x] 03-01-PLAN.md — npm + Cargo deps install, vitest manual mocks for tauri-pty and @xterm/xterm
- [x] 03-02-PLAN.md — Rust lib.rs plugin registration (tauri-plugin-pty, tauri-plugin-os), capability permissions
- [x] 03-03-PLAN.md — terminal.store.ts (Zustand tab state) + unit tests
- [x] 03-04-PLAN.md — TerminalPane (xterm.js + PTY lifecycle), TerminalTab, TerminalPanel + component tests
- [x] 03-05-PLAN.md — /terminal route, Sidebar nav item, JetBrains Mono font, visual checkpoint

### Phase 4: Session Logging
**Goal**: Every terminal session is automatically captured, associated with an issue, summarized via heuristics, and browsable in session history
**Depends on**: Phase 3
**Requirements**: SESS-01, SESS-02, SESS-03, SESS-04, SESS-05, SESS-06, SESS-07, SESS-08, SESS-09, SESS-10
**Success Criteria** (what must be TRUE):
  1. Entering focus mode for an issue automatically starts a work session; session timer runs and associates all terminal I/O with that issue
  2. User can manually end a session; session auto-generates a summary showing commands run, files changed (via git diff), branches created, and PRs opened
  3. Session logs are written to SQLite in batches (not per-keystroke) and do not grow unbounded; passwords typed at prompts are scrubbed before storage
  4. User can browse session history for any issue, viewing timestamps, summaries, and searchable full logs
  5. User can post a session summary as a GitHub comment with one click; settings toggle enables claude CLI-powered summaries instead of heuristics
**Plans**: 7 plans (5 original + 2 gap closure)
**UI hint**: yes

Plans:
- [x] 04-01-PLAN.md — Cargo deps (git2, flate2, regex, once_cell) + SQLite migration 003
- [x] 04-02-PLAN.md — Rust session commands (start, append_chunk, end, list, search, post, ai-summary)
- [x] 04-03-PLAN.md — session.store.ts + TerminalPane PTY capture tap
- [x] 04-04-PLAN.md — SessionHistoryPanel, SessionCard, SessionSearchBar components
- [x] 04-05-PLAN.md — Wire sessions tab into issue detail, settings toggle, visual checkpoint
- [x] 04-06-PLAN.md — Gap closure: session auto-start trigger in issue detail page (SESS-01, SESS-03)
- [x] 04-07-PLAN.md — Gap closure: claudeSummaryEnabled gate in SessionCard (SESS-07)

### Phase 5: Focus Workspace
**Goal**: Users work on issues in a split-pane workspace that combines issue context, terminal, and gh-backed actions with OS notifications keeping them informed
**Depends on**: Phase 4
**Requirements**: WORK-01, WORK-02, WORK-03, WORK-04, WORK-05, WORK-06, NOTF-01, NOTF-02, NOTF-03, NOTF-04
**Success Criteria** (what must be TRUE):
  1. User can enter focus mode for any issue and see a resizable split-pane with issue detail on one side and a terminal scoped to the project directory on the other
  2. Action bar in focus mode lets user create a branch (`gh issue develop`), open the repo in their configured editor, create a PR (`gh pr create`), and comment on the issue
  3. App polls GitHub for new comments on tracked issues and @mentions/review requests; OS-level notifications appear for new activity
  4. Notification center view shows recent activity across all projects with links to the relevant issue
**Plans**: 6 plans
**UI hint**: yes

Plans:
- [x] 05-01-PLAN.md — Frontend + Rust deps (react-resizable-panels, tauri-plugin-notification, tauri-plugin-opener)
- [x] 05-02-PLAN.md — Test scaffolds + plugin mocks (Wave 0 RED tests for workspace + notifications)
- [x] 05-03-PLAN.md — Rust commands: create_branch, create_pr, list_notifications + bindings.ts update
- [x] 05-04-PLAN.md — FocusWorkspace, ActionBar, ResizeHandle, focus route, Focus button, editor setting
- [x] 05-05-PLAN.md — useNotifications hook, notifications store, NotificationCenter, sidebar badge
- [x] 05-06-PLAN.md — Full test suite + human visual verification checkpoint

### Phase 6: Analytics & Distribution
**Goal**: Users gain insight into their productivity trends and contribution patterns, and the app ships as a native installer for all three platforms
**Depends on**: Phase 5
**Requirements**: ANAL-01, ANAL-02, ANAL-03, ANAL-04, ANAL-05, POLI-03, POLI-04
**Success Criteria** (what must be TRUE):
  1. Per-project analytics view shows issue velocity (opened vs. closed over time), average time-to-close, and label distribution chart
  2. Cross-project aggregate dashboard displays productivity trends across all registered projects
  3. Personal contribution tracking shows issues resolved, PRs merged, and current contribution streak
  4. App ships as a signed .dmg (macOS), .msi (Windows), and .AppImage/.deb (Linux) with auto-update support via Tauri updater
**Plans**: 5 plans
**UI hint**: yes

Plans:
- [x] 06-01-PLAN.md — Install recharts + updater deps, create vitest mocks, Wave 0 RED test scaffolds
- [x] 06-02-PLAN.md — Tauri bundler config: createUpdaterArtifacts, updater plugin JSON, capabilities
- [x] 06-03-PLAN.md — Rust analytics commands (get_velocity, get_time_to_close, get_label_distribution, get_personal_stats)
- [x] 06-04-PLAN.md — Analytics UI components + full dashboard route (VelocityChart, LabelDistributionChart, StatCard)
- [x] 06-05-PLAN.md — Wire updater plugin in lib.rs, useUpdateCheck hook, visual checkpoint

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 7/7 | Complete   | 2026-03-28 |
| 2. GitHub Data Layer | 8/8 | Complete   | 2026-03-28 |
| 3. PTY Terminal | 5/5 | Complete   | 2026-03-28 |
| 4. Session Logging | 7/7 | Complete   | 2026-03-28 |
| 5. Focus Workspace | 5/6 | In Progress|  |
| 6. Analytics & Distribution | 5/5 | Complete   | 2026-03-28 |
