---
phase: 02-github-data-layer
plan: "01"
subsystem: backend
tags: [rust, sqlite, migrations, octocrab, models, specta]
dependency_graph:
  requires: []
  provides: [migration-002, models-rs, octocrab-dep]
  affects: [02-02, 02-03, 02-04, 02-05, 02-06, 02-07, 02-08]
tech_stack:
  added: [octocrab@0.44, chrono@0.4+serde, tokio@1+full, react-markdown@10, remark-gfm@4, rehype-raw@7, react-syntax-highlighter@16, @tanstack/react-virtual@3, @dnd-kit/core@6, @dnd-kit/sortable@10, @dnd-kit/utilities@3]
  patterns: [specta-type-derive, flat-structs-for-specta, group-concat-for-lists, unix-epoch-integers]
key_files:
  created:
    - src-tauri/migrations/002_github_data.sql
    - src-tauri/src/models.rs
  modified:
    - src-tauri/Cargo.toml
    - src-tauri/src/lib.rs
    - package.json
    - pnpm-lock.yaml
decisions:
  - "Flat IssueRow with comma-joined GROUP_CONCAT strings instead of nested Vecs — specta cannot serialize Vec<T> in nested structs passed over IPC"
  - "All timestamps as i64 Unix epoch — consistent with chrono .timestamp() and INTEGER SQLite column type"
  - "tokio declared explicitly in Cargo.toml even though pulled transitively — ensures async commands are reliable"
metrics:
  duration_minutes: 2
  completed_date: "2026-03-28"
  tasks_completed: 3
  tasks_total: 3
  files_changed: 6
requirements_satisfied: [PROJ-06, PROJ-07, ISSU-02]
---

# Phase 02 Plan 01: Dependencies, Migration 002, and Shared Models Summary

**One-liner:** octocrab 0.44 + chrono wired into Cargo; SQLite migration 002 adds 6 issue-caching tables + 4 project columns; models.rs defines 8 specta-compatible flat structs for all Phase 2 commands.

## Tasks Completed

| Task | Name | Commit | Key Files |
|------|------|--------|-----------|
| 1 | Add octocrab + chrono to Cargo.toml and install frontend deps | 58cdf61 | src-tauri/Cargo.toml, package.json, pnpm-lock.yaml |
| 2 | Create migration 002_github_data.sql | d3c7bc0 | src-tauri/migrations/002_github_data.sql, src-tauri/src/lib.rs |
| 3 | Create src-tauri/src/models.rs with all shared Phase 2 types | 33ec4e8 | src-tauri/src/models.rs, src-tauri/src/lib.rs |

## What Was Built

**Cargo dependencies (Task 1):**
- `octocrab = "0.44"` — GitHub REST + GraphQL client for bulk issue fetching
- `chrono = { version = "0.4", features = ["serde"] }` — timestamp serialization
- `tokio = { version = "1", features = ["full"] }` — explicit async runtime declaration

**Frontend dependencies (Task 1):**
- `react-markdown`, `remark-gfm`, `rehype-raw` — Markdown rendering for issue bodies and comments
- `react-syntax-highlighter` + types — code block syntax highlighting in markdown
- `@tanstack/react-virtual` — virtualized issue list (performance at 1000+ issues)
- `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` — drag-and-drop for future kanban/column ordering

**Migration 002 (Task 2):**
- Extends `projects` with 4 columns: `open_issue_count`, `pr_count`, `last_activity`, `synced_at`
- Creates 6 new tables: `labels`, `milestones`, `issues`, `issue_labels`, `issue_assignees`, `comments`
- 5 performance indexes on hot query paths (project+state, project+updated_at, etc.)
- Registered as `Migration { version: 2 }` in lib.rs migrations vec

**Models (Task 3):**
- `SyncMode` — enum with snake_case serde (watch/clone/fork_clone)
- `RepoInfo` — validate_repo response shape
- `ProjectRow` — full project row including new sync columns
- `IssueFilters` — all-optional filter/sort bag for list_issues
- `IssueRow` — flat list row; labels/assignees as comma-joined strings (GROUP_CONCAT compatible)
- `IssueDetail` — full issue detail including body and milestone metadata
- `CommentRow` — cached comment row
- `LabelRow`, `MilestoneRow` — filter dropdown data

All structs derive `Serialize, Deserialize, specta::Type, Debug, Clone`.

## Decisions Made

1. **Flat structs for specta compatibility** — IssueRow uses `label_names: Option<String>` (comma-joined) instead of `labels: Vec<LabelRow>`. Specta rc.21 cannot export nested Vec<CustomStruct> cleanly to TypeScript; the flat approach is also faster for list queries using SQL GROUP_CONCAT.

2. **All timestamps as i64** — Consistent with chrono's `.timestamp()` return type and SQLite INTEGER column. Frontend parses with `new Date(ts * 1000)`.

3. **Explicit tokio declaration** — Even though tokio is pulled transitively by tauri and octocrab, declaring it explicitly prevents potential version conflicts in a future dependency update.

## Deviations from Plan

None — plan executed exactly as written. cargo check exits 0 after all three tasks.

## Known Stubs

None — this plan creates infrastructure only (deps, schema, types). No data rendering occurs in this plan.

## Self-Check: PASSED

- `src-tauri/migrations/002_github_data.sql` — FOUND
- `src-tauri/src/models.rs` — FOUND
- Commit 58cdf61 — FOUND
- Commit d3c7bc0 — FOUND
- Commit 33ec4e8 — FOUND
- `cargo check` exits 0 — VERIFIED
