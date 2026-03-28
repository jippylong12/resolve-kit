---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: Phase complete — ready for verification
stopped_at: "Completed 02-08-PLAN.md — Phase 2 polish: keyboard overlay Phase 2 shortcuts, settings view preference toggle"
last_updated: "2026-03-28T19:08:20.786Z"
progress:
  total_phases: 6
  completed_phases: 2
  total_plans: 15
  completed_plans: 15
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-28)

**Core value:** Developers can work on GitHub issues in organized, tracked workspaces with embedded terminals — every command, every Claude interaction, every file change is captured and associated with the issue it belongs to.
**Current focus:** Phase 02 — github-data-layer

## Current Position

Phase: 02 (github-data-layer) — EXECUTING
Plan: 8 of 8

## Performance Metrics

**Velocity:**

- Total plans completed: 0
- Average duration: —
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**

- Last 5 plans: —
- Trend: —

*Updated after each plan completion*
| Phase 01-foundation P01 | 45 | 2 tasks | 45 files |
| Phase 01-foundation P02 | 18 | 2 tasks | 4 files |
| Phase 01-foundation P03 | 4 | 2 tasks | 16 files |
| Phase 01-foundation P04 | 6 | 2 tasks | 13 files |
| Phase 01-foundation P06 | 10 | 2 tasks | 4 files |
| Phase 01-foundation P05 | 149 | 2 tasks | 9 files |
| Phase 01-foundation P07 | 5 | 2 tasks | 1 files |
| Phase 02-github-data-layer P01 | 2 | 3 tasks | 6 files |
| Phase 02-github-data-layer P02 | 7 | 2 tasks | 7 files |
| Phase 02-github-data-layer P03 | 12 | 2 tasks | 5 files |
| Phase 02-github-data-layer P04 | 2 | 2 tasks | 8 files |
| Phase 02-github-data-layer P05 | 8 | 2 tasks | 10 files |
| Phase 02-github-data-layer P07 | 12 | 2 tasks | 9 files |
| Phase 02-github-data-layer P06 | 2 | 2 tasks | 8 files |
| Phase 02-github-data-layer P08 | 5 | 2 tasks | 2 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- Pre-planning: Use Tauri Channels (not emit) for PTY I/O — documented crash vector at high throughput
- Pre-planning: Call fix-path-env as first line of main() to fix macOS/Windows GUI PATH inheritance
- Pre-planning: PTY isolated in Phase 3 before session logging in Phase 4 — broken PTY produces broken logs
- [Phase 01-foundation]: specta/tauri-specta are rc-only on crates.io; cargo resolves rc.22/rc.21/0.0.9 as compatible chain — no stable version exists
- [Phase 01-foundation]: fix_path_env::fix() must be first line of run() — wired in lib.rs before all plugin registrations
- [Phase 01-foundation]: Crate renamed from resolvekit-scaffold to resolvekit_lib for consistency across Cargo.toml and main.rs
- [Phase 01-foundation]: tauri_specta Builder API (not ts::builder()) is correct for rc.21 — ts module was removed
- [Phase 01-foundation]: bindings.ts stub created — tauri-specta exports at runtime; pnpm tauri dev regenerates on first launch
- [Phase 01-foundation]: shadcn CLI v4 incompatible with Tailwind v4 Vite plugin — bypass by manually authoring components.json then using shadcn add per-component
- [Phase 01-foundation]: vitest.config.ts must duplicate resolve.alias from vite.config.ts — vitest does not inherit Vite config
- [Phase 01-foundation]: createHashRouter used for Tauri WebView compatibility (custom protocol breaks history routing)
- [Phase 01-foundation]: FOUC prevention: async init() in main.tsx applies dark class before ReactDOM.createRoot via tauri-plugin-store
- [Phase 01-foundation]: useKeyboardShortcut hook accepts { meta?, ctrl? } options for modifier combos — consistent API for all future keyboard shortcut registrations
- [Phase 01-foundation]: KeyboardShortcutOverlay manages its own open state internally — no external props needed, just render in layout
- [Phase 01-foundation]: useCliStore mock uses vi.fn().mockReturnValue pattern for per-test store state control in tests
- [Phase 01-foundation]: Phase 1 all automated checks green — ready for Phase 2
- [Phase 02-github-data-layer]: Flat IssueRow with comma-joined GROUP_CONCAT strings instead of nested Vecs — specta rc.21 cannot export nested Vec<CustomStruct> to TypeScript
- [Phase 02-github-data-layer]: All timestamps as i64 Unix epoch in SQLite INTEGER — consistent with chrono .timestamp() and avoids timezone complexity
- [Phase 02-github-data-layer]: Direct sqlx pool (open per-command) used instead of tauri-plugin-sql managed state — DbPool.execute/select are pub(crate)
- [Phase 02-github-data-layer]: tauri-plugin-sql DbPool.select/execute are pub(crate) — use managed sqlx SqlitePool via app.try_state for all Rust-side DB access
- [Phase 02-github-data-layer]: Dynamic SQL WHERE built by appending filters and binding in order — keyword binds twice (title LIKE ? OR body LIKE ?)
- [Phase 02-github-data-layer]: Comment cache invalidated by DELETE on post_comment success so next get_comments re-fetches fresh from GitHub
- [Phase 02-github-data-layer]: cmd<T>() helper replaces per-command inline invoke() calls — DRY bindings with single import point
- [Phase 02-github-data-layer]: Progress bar shows 0% when open_issue_count > 0 — Phase 2 stores no closed_count; will fix in Phase 3+
- [Phase 02-github-data-layer]: AddProjectModal: handleAddSuccess invalidates query for card appearance via refetch, not optimistic insert
- [Phase 02-github-data-layer]: Theme detection reads document.documentElement.classList (not Zustand store) for syntax highlighter dark/light — more reliable across re-renders
- [Phase 02-github-data-layer]: LinkedPRBadges renders nothing when prs=[] — Phase 5 will wire real PR data; sidebar shows static placeholder
- [Phase 02-github-data-layer]: dnd-kit drag visual-only in Phase 2 — toast informs user state changes come in future update
- [Phase 02-github-data-layer]: Keyword debounced 300ms before queryKey update — avoids redundant Rust list_issues calls on every keystroke
- [Phase 02-github-data-layer]: KeyboardShortcutOverlay refactored to section-based layout — Phase 2 shortcuts grouped under 'Phase 2 — Projects & Issues'; Phase 1 shortcuts preserved under 'Phase 1 — General'
- [Phase 02-github-data-layer]: Settings view preference is session-only in Phase 2 — Phase 5 will persist to disk via tauri-plugin-store

### Pending Todos

None yet.

### Blockers/Concerns

- Phase 3: Tauri Channels API surface is newer — verify `tauri::ipc::Channel` patterns against v2 docs before implementing PTY transport
- Phase 4: Password scrubbing heuristics need research before defining scrubber spec (sudo, git credential, ssh-add prompts)
- Phase 5: Multi-window vs. single-window PTY session persistence tradeoff needs a concrete decision before building Focus mode

## Session Continuity

Last session: 2026-03-28T19:08:20.784Z
Stopped at: Completed 02-08-PLAN.md — Phase 2 polish: keyboard overlay Phase 2 shortcuts, settings view preference toggle
Resume file: None
