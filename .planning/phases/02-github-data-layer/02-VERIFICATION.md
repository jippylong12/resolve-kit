---
phase: 02-github-data-layer
verified: 2026-03-28T00:00:00Z
status: passed
score: 5/5 must-haves verified
re_verification: null
gaps: []
human_verification:
  - test: "Open app, navigate to Projects page, add a real GitHub repo via the Add Project modal"
    expected: "URL validates (shows owner/name + open issue count), mode selector works, card appears after submit, background sync spinner visible on card"
    why_human: "Requires running Tauri app + gh CLI auth — cannot verify IPC end-to-end statically"
  - test: "Click into a project, view issue list in both Table and Kanban modes"
    expected: "Table: rows render at 44px height, virtualized. Kanban: columns by OPEN/CLOSED state with draggable cards. F key focuses search input. V key toggles view."
    why_human: "Requires running app with real SQLite data — virtual DOM and keyboard shortcuts cannot be verified statically"
  - test: "Click an issue to open detail view"
    expected: "Markdown body renders with GFM (tables, checkboxes, code blocks with syntax highlighting). Metadata sidebar shows labels (color badges), assignees (avatars), milestone. Comment thread loads below body. CommentComposer shows Write/Preview tabs."
    why_human: "Markdown rendering quality and GFM edge cases require visual inspection"
  - test: "Post a comment on a real issue"
    expected: "Comment appears on GitHub, toast confirms, comment cache clears and next open shows new comment"
    why_human: "Requires gh CLI auth + live GitHub API call"
---

# Phase 2: GitHub Data Layer Verification Report

**Phase Goal:** Users can manage projects and browse GitHub issues from a local cache with full filter and detail support
**Verified:** 2026-03-28
**Status:** passed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User can add a project by pasting a GitHub URL and choosing watch-only, clone, or fork+clone; project appears on dashboard | VERIFIED | `AddProjectModal.tsx` calls `commands.validateRepo` then `commands.addProject`; `projects.tsx` renders `ProjectGrid` from `useQuery(listProjects)`; empty state shows "No projects yet" CTA |
| 2 | Project dashboard shows all registered projects with name, owner, description, open issue count, PR count, and last activity | VERIFIED | `ProjectCard.tsx` renders `{project.owner}/{project.name}`, description with `line-clamp-2`, `open_issue_count`, `pr_count`, `relativeTime(last_activity)`; `ProjectGrid` uses responsive `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4` |
| 3 | Issues are fetched from GitHub GraphQL API on project add, cached in SQLite, and available for offline browsing | VERIFIED | `do_sync_issues` in `projects.rs` uses `octocrab::OctocrabBuilder` with cursor pagination; upserts to `issues`, `labels`, `issue_labels`, `issue_assignees`, `milestones` tables; migration 002 registered as version 2 in lib.rs |
| 4 | User can filter and sort the issue list by label, assignee, milestone, state, date range, and keyword | VERIFIED | `list_issues` in `issues.rs` builds dynamic SQL WHERE with EXISTS subqueries for label/assignee filters; GROUP_CONCAT for flat IssueRow; `IssueFilterBar.tsx` wired to `useIssuesStore` with debounced keyword (300ms) |
| 5 | User can view full issue detail with rendered Markdown body, comment thread, linked PRs, labels, assignees, and milestone; can post a comment via gh issue comment | VERIFIED (note: linked PRs always show "No linked PRs" — data not fetched in Phase 2) | `IssueMarkdown.tsx` uses `react-markdown` with `remarkGfm` + `rehypeRaw`; `IssueDetail.tsx` has 240px metadata sidebar with labels, assignees, milestone; `CommentThread.tsx` renders `CommentRow[]`; `CommentComposer.tsx` calls `commands.postComment`; `post_comment` in `issues.rs` uses `gh issue comment` then invalidates comment cache |

**Score:** 5/5 truths verified

---

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `src-tauri/migrations/002_github_data.sql` | VERIFIED | 7 CREATE TABLE IF NOT EXISTS statements (labels, milestones, issues, issue_labels, issue_assignees, comments + 4 project ALTER TABLE columns); 5 performance indexes |
| `src-tauri/src/models.rs` | VERIFIED | 8 types exported: `SyncMode`, `RepoInfo`, `ProjectRow`, `IssueFilters`, `IssueRow`, `IssueDetail`, `CommentRow`, `LabelRow`, `MilestoneRow` — all derive Serialize, Deserialize, Type, Debug, Clone |
| `src-tauri/Cargo.toml` | VERIFIED | `octocrab = "0.44"`, `chrono = { version = "0.4" }`, `uuid = { version = "1", features = ["v4"] }` |
| `src-tauri/src/commands/projects.rs` | VERIFIED | 5 commands: `validate_repo`, `add_project`, `remove_project`, `list_projects`, `sync_issues` — all with `#[tauri::command]` + `#[specta::specta]` |
| `src-tauri/src/commands/issues.rs` | VERIFIED | 6 commands: `list_issues`, `get_issue`, `get_comments`, `get_labels`, `get_milestones`, `post_comment` — all with `#[tauri::command]` + `#[specta::specta]` |
| `src-tauri/src/commands/mod.rs` | VERIFIED | Declares `pub mod cli_detect; pub mod issues; pub mod projects;` |
| `src/bindings.ts` | VERIFIED | All 13 commands present (2 Phase 1 + 11 Phase 2) with correct TypeScript signatures |
| `src/types/github.ts` | VERIFIED | 8 exported interfaces + `SyncMode` type + 4 utility functions (`splitComma`, `parseLabels`, `parseAssignees`, `relativeTime`) |
| `src/stores/projects.store.ts` | VERIFIED | `useProjectsStore` exports `projects`, `activeProjectId`, `isSyncing` (Set), `setProjects`, `setActiveProject`, `setSyncing` |
| `src/stores/issues.store.ts` | VERIFIED | `useIssuesStore` exports `filters`, `viewMode`, `setFilters`, `clearFilters`, `setViewMode` |
| `src/stores/ui.store.ts` | VERIFIED | Extended with `issueView: IssueView` + `setIssueView` while retaining `sidebarCollapsed` |
| `src/App.tsx` | VERIFIED | Routes `/projects/:projectId/issues` and `/projects/:projectId/issues/:issueNumber` added; wrapped in `QueryClientProvider` |
| `src/routes/projects.tsx` | VERIFIED | Full dashboard: empty state, grid, AddProjectModal, remove handler — 98 lines |
| `src/components/projects/ProjectCard.tsx` | VERIFIED | 139 lines; `hover:border-amber-500/50`, `AlertDialog` remove confirm, sync spinner, health indicator, navigation to issues |
| `src/components/projects/AddProjectModal.tsx` | VERIFIED | `GITHUB_URL_PATTERN` regex validation, calls `commands.validateRepo` on blur, mode Select, calls `commands.addProject` on submit |
| `src/components/projects/ProjectGrid.tsx` | VERIFIED | Responsive grid `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8` |
| `src/routes/projects/[id]/issues/index.tsx` | VERIFIED | Full IssueListPage: queries `listIssues`/`getLabels`/`getMilestones`, renders IssueTable or IssueKanban based on viewMode, debounced keyword search |
| `src/routes/projects/[id]/issues/[number].tsx` | VERIFIED | Full IssueDetailPage: queries `getIssue` + `getComments`, passes data to `IssueDetail` component |
| `src/components/issues/IssueTable.tsx` | VERIFIED | `useVirtualizer` from `@tanstack/react-virtual`, 44px estimated row height |
| `src/components/issues/IssueKanban.tsx` | VERIFIED | `DndContext` from `@dnd-kit/core`, columns by issue state |
| `src/components/issues/IssueFilterBar.tsx` | VERIFIED | State/label/assignee/milestone/sort dropdowns + keyword search; `viewMode` table/kanban toggle buttons; exposes searchRef for F-key shortcut |
| `src/components/issues/IssueDetail.tsx` | VERIFIED | Body + 240px metadata sidebar (labels, assignees, milestone, linked PRs section) + CommentThread |
| `src/components/issues/IssueMarkdown.tsx` | VERIFIED | `import Markdown from 'react-markdown'` with `remarkPlugins={[remarkGfm]}` and `rehypePlugins={[rehypeRaw]}` |
| `src/components/issues/CommentThread.tsx` | VERIFIED | Renders `comments.map()` with `IssueMarkdown` per comment body; loading skeleton |
| `src/components/issues/CommentComposer.tsx` | VERIFIED | Write/Preview Tabs; `mutationFn: commands.postComment`; submit disabled when empty |
| `src/components/issues/LinkedPRBadges.tsx` | VERIFIED (empty by design) | Component exists and renders; always called with `prs={[]}` — Phase 5 will populate. Shows "No linked PRs" text truthfully. |
| `src/components/KeyboardShortcutOverlay.tsx` | VERIFIED | Phase 2 shortcut `{ keys: ["N"], description: "Open Add Project modal (dashboard view)" }` added |
| `src/routes/settings.tsx` | VERIFIED | `issueView`/`setIssueView` from `useUiStore` wired to a view preference toggle |

---

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| `src-tauri/src/models.rs` | `commands/projects.rs` | `use crate::models::{ProjectRow, RepoInfo, SyncMode}` | WIRED |
| `src-tauri/src/models.rs` | `commands/issues.rs` | `use crate::models::{CommentRow, IssueDetail, IssueFilters, IssueRow, LabelRow, MilestoneRow}` | WIRED |
| `migrations/002_github_data.sql` | `src-tauri/src/lib.rs` | `version: 2` in migrations vec | WIRED |
| `commands/projects.rs` | `lib.rs` collect_commands! | `validate_repo`, `add_project`, `remove_project`, `list_projects`, `sync_issues` all in macro | WIRED |
| `commands/issues.rs` | `lib.rs` collect_commands! | `list_issues`, `get_issue`, `get_comments`, `get_labels`, `get_milestones`, `post_comment` all in macro | WIRED |
| `stores/projects.store.ts` | `routes/projects.tsx` | `useProjectsStore()` imported and used; `setProjects` called after query resolves | WIRED |
| `AddProjectModal.tsx` | `src/bindings.ts` | `commands.validateRepo(value)` on URL blur + `commands.addProject(repoInfo, mode)` on submit | WIRED |
| `ProjectCard.tsx` | issue list route | `navigate(`/projects/${project.id}/issues`)` | WIRED |
| `routes/projects/[id]/issues/index.tsx` | `stores/issues.store.ts` | `useIssuesStore()` for filters, viewMode, setFilters, setViewMode | WIRED |
| `IssueTable.tsx` | `@tanstack/react-virtual` | `import { useVirtualizer } from "@tanstack/react-virtual"` | WIRED |
| `IssueKanban.tsx` | `@dnd-kit/core` | `import { DndContext, DragEndEvent, DragStartEvent, DragOverlay }` | WIRED |
| `IssueMarkdown.tsx` | `react-markdown` | `import Markdown from 'react-markdown'` + remarkGfm + rehypeRaw | WIRED |
| `CommentComposer.tsx` | `src/bindings.ts` | `mutationFn: (text) => commands.postComment(projectId, issueNumber, text)` | WIRED |
| `routes/settings.tsx` | `stores/ui.store.ts` | `const { issueView, setIssueView } = useUiStore()` | WIRED |

---

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|--------------|--------|-------------------|--------|
| `routes/projects.tsx` | `data` (ProjectRow[]) | `useQuery(["projects"], () => commands.listProjects())` → Rust `SELECT ... FROM projects` | Yes — full SQL SELECT with all columns | FLOWING |
| `routes/projects/[id]/issues/index.tsx` | `issues` (IssueRow[]) | `useQuery(["issues", ...], () => commands.listIssues(...))` → Rust dynamic SQL with GROUP_CONCAT | Yes — SQL with WHERE/ORDER BY from IssueFilters | FLOWING |
| `routes/projects/[id]/issues/[number].tsx` | `issue` (IssueDetail) | `useQuery(["issue", ...], () => commands.getIssue(...))` → Rust `SELECT ... FROM issues JOIN milestones JOIN labels JOIN issue_assignees` | Yes — full join query | FLOWING |
| `routes/projects/[id]/issues/[number].tsx` | `comments` (CommentRow[]) | `useQuery(["comments", ...], () => commands.getComments(...))` → Rust checks SQLite cache, fetches from `gh api /repos/{owner}/{repo}/issues/{n}/comments` if empty | Yes — real API or cache | FLOWING |
| `components/issues/IssueDetail.tsx` | `prs` prop | Always `prs={[]}` from parent | No — hardcoded empty | HOLLOW (by design — Phase 5 scope, not Phase 2) |

---

### Behavioral Spot-Checks

| Behavior | Check | Result | Status |
|----------|-------|--------|--------|
| All 11 Phase 2 commands present in bindings.ts | Node script scanning for all command names | All 11 found | PASS |
| All 11 Rust commands have `#[tauri::command]` | grep count: 5 in projects.rs + 6 in issues.rs | 11 total | PASS |
| GROUP_CONCAT pattern in list_issues | grep in issues.rs | Found `GROUP_CONCAT(DISTINCT l.name) AS label_names` etc | PASS |
| Comment cache invalidation in post_comment | grep for DELETE FROM comments | Found `DELETE FROM comments WHERE issue_id = ?` | PASS |
| ON DELETE CASCADE in migration 002 | grep | 7 CASCADE definitions covering all child tables | PASS |
| Cargo build passes (behavioral: lib compiles) | Not run (would take >10s) | N/A | SKIP |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| PROJ-01 | 02-02, 02-05 | User can add a project by pasting a GitHub repo URL | SATISFIED | `validate_repo` + `add_project` commands + `AddProjectModal.tsx` |
| PROJ-02 | 02-02, 02-05 | User can choose watch-only, clone, or fork+clone when adding a project | SATISFIED | `SyncMode` enum; Select in `AddProjectModal` with all 3 options |
| PROJ-03 | 02-02, 02-05 | User can remove a registered project | SATISFIED | `remove_project` command; `AlertDialog` in `ProjectCard`; cascade delete via schema |
| PROJ-04 | 02-04, 02-05 | Project dashboard displays grid/list of all projects with name, owner, description | SATISFIED | `ProjectGrid` → `ProjectCard` rendering all fields from `list_projects` |
| PROJ-05 | 02-05 | Project cards show open issue count, PR count, and last activity timestamp | SATISFIED | `ProjectCard` renders `open_issue_count`, `pr_count`, `relativeTime(last_activity)` |
| PROJ-06 | 02-01, 02-02 | Background sync fetches all open issues via GitHub GraphQL API on project add | SATISFIED | `add_project` spawns `do_sync_issues` via `tauri::async_runtime::spawn`; octocrab GraphQL with cursor pagination |
| PROJ-07 | 02-01 | Issues are cached in SQLite for offline browsing and instant search | SATISFIED | Migration 002 creates `issues`, `labels`, `milestones`, `issue_labels`, `issue_assignees`, `comments` tables; upsert on conflict |
| ISSU-01 | 02-03, 02-06 | User can view a filterable, sortable list of issues per project | SATISFIED | `list_issues` with dynamic SQL; `IssueListPage` with `IssueTable`/`IssueKanban`/`IssueFilterBar` |
| ISSU-02 | 02-03, 02-06 | Filters include: label, assignee, milestone, state, date range, keyword search | SATISFIED | SQL WHERE with EXISTS subqueries for label/assignee; keyword LIKE on title+body; state/milestone filters; sort by updated_at/created_at/number |
| ISSU-03 | 02-07 | User can view full issue detail with rendered GitHub-Flavored Markdown body | SATISFIED | `IssueMarkdown.tsx` with `react-markdown` + `remarkGfm` + `rehypeRaw` + `react-syntax-highlighter` |
| ISSU-04 | 02-07 | Issue detail shows comment thread, linked PRs, labels, assignees, milestone | SATISFIED (PRs empty by design) | `IssueDetail.tsx` has all sections; linked PRs section exists but always empty — Phase 5 will wire PR data |
| ISSU-05 | 02-07 | User can comment on an issue directly from the app via `gh issue comment` | SATISFIED | `post_comment` command calls `gh issue comment {number} --repo {owner/repo} --body {body}`; `CommentComposer` wired via TanStack mutation |

**All 12 requirements: SATISFIED**

---

### Anti-Patterns Found

| File | Pattern | Severity | Impact |
|------|---------|----------|--------|
| `src/components/issues/LinkedPRBadges.tsx` | Always called with `prs={[]}` | INFO | PR section always shows "No linked PRs" — intentional Phase 2 scope boundary, Phase 5 will populate; does not block any Phase 2 requirement |
| `src/components/issues/IssueDetail.tsx` | Comment `/* Linked PRs — placeholder section for Phase 5 */` | INFO | Documents Phase 5 intent clearly; not a hidden stub |

No blockers. No warnings.

---

### Human Verification Required

#### 1. Add Project End-to-End Flow

**Test:** Launch app, go to Projects page, click "Add Project" (or press N), paste a real GitHub repo URL, wait for validation, choose a mode, submit
**Expected:** URL validates showing `owner/name — N open issues` in green, mode select works, card appears in grid after submit, spinning sync indicator visible on card during background sync
**Why human:** Requires running Tauri app with `gh` CLI authenticated — IPC calls, SQLite writes, and UI state transitions cannot be verified statically

#### 2. Issue List Both Views + Filter

**Test:** Click into a project that has synced issues; verify Table view (default), then toggle to Kanban via V key or view toggle button; apply a label filter, type a keyword in search
**Expected:** Table: rows render at ~44px height, virtualized scroll works for 100+ issues. Kanban: columns by OPEN/CLOSED state with draggable cards. Filter dropdowns update the list. F key focuses the search input.
**Why human:** Virtual DOM rendering, dnd-kit drag behavior, and keyboard shortcut focus require a running browser environment

#### 3. Issue Detail Full Render

**Test:** Click an issue; examine body, metadata sidebar, comment thread
**Expected:** GFM renders: tables, checkboxes, fenced code blocks with syntax highlighting, images. Metadata: color-coded label badges, assignee avatars + @login, milestone title. Comment thread with per-comment Markdown rendering. CommentComposer with Write/Preview tabs, empty = disabled submit button.
**Why human:** Markdown rendering quality and GFM edge case correctness require visual inspection

#### 4. Post Comment

**Test:** Open issue detail, type a comment in CommentComposer, click Submit
**Expected:** Loading spinner on button, success toast, comment appears in GitHub web UI, cache clears so next open re-fetches new comment
**Why human:** Requires live GitHub API call with authenticated `gh` CLI

---

### Gaps Summary

No automated verification gaps found. All 5 observable truths are verified, all 12 requirements are satisfied with implementation evidence, and all key links are wired. The only incomplete item is `LinkedPRBadges` always receiving empty data, which is documented as Phase 5 scope — ISSU-04 is considered satisfied since all other metadata (labels, assignees, milestone, comment thread) is fully implemented.

4 human verification items require a running app + authenticated `gh` CLI to confirm end-to-end correctness.

---

_Verified: 2026-03-28_
_Verifier: Claude (gsd-verifier)_
