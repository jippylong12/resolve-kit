---
phase: 02-github-data-layer
plan: 03
subsystem: backend-commands
tags: [rust, sqlx, tauri-commands, sqlite, issue-queries, gh-cli]
dependency_graph:
  requires: [02-01]
  provides: [list_issues, get_issue, get_comments, get_labels, get_milestones, post_comment]
  affects: [frontend-issue-list, frontend-issue-detail, frontend-comment-composer]
tech_stack:
  added: [sqlx::query_as, sqlx::FromRow, sqlx::query_scalar]
  patterns: [managed-sqlx-pool, dynamic-sql-where, group-concat-flat-row, lazy-comment-cache, cache-invalidation-on-write]
key_files:
  created: [src-tauri/src/commands/issues.rs]
  modified: [src-tauri/src/commands/mod.rs, src-tauri/src/lib.rs, src-tauri/src/models.rs, src-tauri/src/commands/projects.rs]
decisions:
  - Use sqlx directly via managed SqlitePool (tauri-plugin-sql pool methods are pub(crate) only)
  - Dynamic WHERE clause built from IssueFilters with positional ? bindings — sqlx doesn't support runtime-variable bind count natively so we bind in filter-addition order
  - keyword param bound twice (title LIKE ? OR body LIKE ?) — same value, two bind calls
  - get_comments returns empty vec on gh CLI failure to avoid breaking issue detail view
  - post_comment invalidates comment cache (DELETE) so next get_comments re-fetches fresh data
metrics:
  duration: 12
  completed_date: "2026-03-28"
  tasks: 2
  files: 5
---

# Phase 2 Plan 3: Issue Commands Summary

Six Rust #[tauri::command] functions for issue list (SQL-filtered), issue detail, lazy-cached comments, filter dropdown data, and gh-CLI comment posting — all using the managed sqlx SqlitePool.

## What Was Built

- `list_issues` — dynamic SQL WHERE from `IssueFilters`, GROUP_CONCAT for flat `IssueRow`
- `get_issue` — full `IssueDetail` including body, milestone due_on
- `get_labels` / `get_milestones` — filter dropdown data ordered by name/title
- `get_comments` — SQLite cache-first; gh API fetch on cache miss; persists to SQLite
- `post_comment` — `gh issue comment` via shell; invalidates comment cache on success
- All six registered in `collect_commands!` alongside the 7 existing commands (13 total)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed incorrect tauri-plugin-sql API usage**
- **Found during:** Task 1 (cargo check)
- **Issue:** Plan's code used `tauri_plugin_sql::Database::load()` — this type doesn't exist in v2.3.2. The plugin's `DbPool::select/execute` are `pub(crate)` only.
- **Fix:** Used managed `sqlx::SqlitePool` via `app.try_state::<SqlitePool>()` (pool initialized in `lib.rs` setup block). Used `sqlx::query_as::<_, TypedStruct>` directly.
- **Files modified:** `src-tauri/src/commands/issues.rs`, `src-tauri/src/commands/projects.rs`, `src-tauri/src/lib.rs`

**2. [Rule 2 - Missing] Added sqlx::FromRow derives to all query-target models**
- **Found during:** Task 1 (cargo check — sqlx query_as requires FromRow)
- **Fix:** Added `FromRow` to `IssueRow`, `IssueDetail`, `CommentRow`, `LabelRow`, `MilestoneRow` in models.rs
- **Files modified:** `src-tauri/src/models.rs`

**3. [Rule 3 - Blocking] Fixed projects.rs get_pool signature mismatch**
- **Found during:** Task 1 (cargo check — projects.rs had same broken pattern)
- **Fix:** Updated projects.rs `get_pool` to use `app.try_state::<SqlitePool>()` (sync function, no await)
- **Files modified:** `src-tauri/src/commands/projects.rs`

## Known Stubs

None. All six commands return real data from SQLite or GitHub API.

## Self-Check: PASSED

- `src-tauri/src/commands/issues.rs` — FOUND
- `src-tauri/src/commands/mod.rs` contains `pub mod issues;` — FOUND
- `src-tauri/src/lib.rs` registers all 13 commands — FOUND
- `cargo check` exits 0 — VERIFIED
