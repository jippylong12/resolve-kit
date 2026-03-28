# Project Research Summary

**Project:** ResolveKit
**Domain:** Cross-platform desktop developer tooling — GitHub issue management + embedded PTY terminal workspaces
**Researched:** 2026-03-28
**Confidence:** HIGH

## Executive Summary

ResolveKit is a local-first desktop app built with Tauri 2.x (Rust backend + WebView frontend) that closes the loop between GitHub issue tracking and actual coding work. The core differentiator is session logging: every terminal session is automatically associated with the GitHub issue in focus, captured to SQLite, and summarized via heuristics (or optionally via the `claude` CLI). No comparable tool on the market connects issue context, embedded PTY terminals, and structured session retrospectives in one place. The stack is well-defined and validated — Tauri 2.x is production-stable, the PTY story is solved via `tauri-plugin-pty` + `portable-pty`, and GitHub integration piggybacking on `gh` CLI auth eliminates the most common OAuth friction points.

The recommended build approach is strict phase sequencing driven by hard data dependencies: scaffold and SQLite migrations first, then the GitHub service layer, then PTY and Issue UI in parallel, then session logging on top of a stable PTY, then Focus workspace as the integration surface, and analytics last. This order is not arbitrary — analytics queries need accumulated real data, session logging needs a stable PTY event stream, and Focus mode needs both issue detail and terminal components independently working before they can be composed. Deviating from this sequence creates rework.

The primary risks are all PTY-related and known: missing `TERM` env var in release builds, PATH not inherited by GUI apps on macOS/Windows, and PTY output throughput overwhelming the Tauri IPC layer if the wrong transport (emit vs. Channels) is used. All three are easily avoidable if addressed at implementation time — they become medium-cost rework if discovered post-ship. Security risk is moderate: session logs could capture passwords typed at `sudo` prompts, so a scrubber needs to be part of the session logging spec, not a post-v1 afterthought.

## Key Findings

### Recommended Stack

The stack is opinionated and tightly integrated. Tauri 2.x (2.10.3) provides the Rust backend with a WebView frontend, yielding a ~5-10MB binary versus Electron's 150MB+. `tauri-plugin-pty` (0.1.1) wraps `portable-pty` from the wezterm codebase — production-proven at scale — and bridges it to `@xterm/xterm` v6.0.0 (the scoped, non-deprecated package used by VS Code and GitHub Codespaces). GitHub integration uses a two-layer approach: `gh` CLI via `tauri-plugin-shell` for mutations (create branch, post comment, open PR), and `octocrab` (Rust client) for paginated reads. SQLite handles all local persistence via `tauri-plugin-sql` with explicit migrations. Zustand manages frontend state in per-domain stores, and TanStack Query handles caching and polling lifecycle for Tauri commands.

**Core technologies:**
- Tauri 2.10.3: Desktop app shell — stable since Oct 2024, Rust backend with WebView, first-class PTY support
- React 18 + TypeScript 5 + Vite 5: Frontend stack — required; `tauri-specta` generates end-to-end type bindings from Rust commands
- Tailwind CSS 4.x: Styling — v4 Vite plugin eliminates config files and is 5-100x faster than v3
- Zustand 5.x: Frontend state — right-sized for terminal sessions + issue cache + UI state domains
- `@xterm/xterm` 6.0.0 + `tauri-plugin-pty` 0.1.1: Terminal stack — industry standard emulator, production-proven PTY
- `tauri-plugin-shell` + `octocrab` 0.44.1: GitHub layer — `gh` for mutations, octocrab for bulk reads
- `tauri-plugin-sql` 2.3.2: SQLite persistence with migrations — wraps sqlx, official Tauri plugin
- TanStack Query 5.x: Server state — polling, deduplication, stale-while-revalidate for Tauri commands

### Expected Features

The feature dependency graph dictates build order as much as user priority does. CLI detection is a prerequisite for every `gh`-backed action. The SQLite cache layer is a prerequisite for issue list, detail, and analytics. PTY must be stable before session logging. Session logging must exist before session lifecycle (start/end/summary). Focus mode is the integration surface that composes these independently-built pieces.

**Must have (table stakes):**
- CLI detection (`gh` required, `claude` optional) with guided installation — without this, every gh action fails silently
- GitHub issue fetch, cache, and display with filters (state, label, assignee, sort) — core product surface
- Issue detail with rendered Markdown, comment thread, and linked PRs — raw text is unacceptable
- Embedded PTY terminal with multiple tabs scoped to project directory — the defining workspace feature
- Focus mode: split-pane issue detail + terminal — the integration surface that eliminates context switching
- Session logging: capture PTY I/O, associate with active issue, manual start/end + heuristic summary
- `gh`-backed actions: create branch, open PR, comment on issue from the action bar
- OS notifications for mentions and review requests
- Light/dark theme, keyboard shortcuts, help overlay (`?` key)
- Cross-platform installers (macOS .dmg, Windows .msi, Linux .AppImage) — Tauri built-in

**Should have (competitive differentiators):**
- Session history view per issue — audit trail of all work sessions
- Post session summary as GitHub comment — closes the loop without manual copy-paste
- `claude` CLI opt-in for richer session summaries — heuristics free, AI on demand
- Personal contribution tracking (streak, resolved issues, PRs merged)
- Per-project analytics (velocity, time-to-close, label distribution)

**Defer (v2+):**
- Cross-project aggregate dashboard — requires multiple active projects and historical data
- GitLab / Bitbucket support — forge trait in architecture allows clean addition later
- Team / shared dashboards — requires auth model and server infra
- Plugin system — only after known extension points are proven stable
- Session log retention / compression strategy — will surface naturally after months of use

### Architecture Approach

The architecture is a classic Tauri layered pattern: React pages + Zustand stores in the WebView, communicating via IPC to a thin Tauri command layer that delegates to pure Rust services, which own all business logic, CLI invocations, and SQLite queries. The Rust `AppState` holds fine-grained `Arc<Mutex<T>>` per resource — one for the DB connection, one for the PTY session map — so high-frequency PTY writes don't block issue fetches. The `Forge` trait isolates GitHub specifics from the command layer, enabling future platform additions without rewrites. The critical transport choice is Tauri Channels (not `emit()`) for PTY output — this is explicitly documented as a known crash vector.

**Major components:**
1. React Pages (ProjectList, IssueFocus, Sessions, Analytics) — route-level views with lazy loading
2. Zustand Feature Stores (project, issue, session, analytics) — one per domain, typed, read-only mirrors of Rust state
3. IPC Bridge (typed via `tauri-specta`) — all `invoke()` calls through a single `lib/tauri.ts` wrapper
4. Tauri Command Layer (`commands/projects.rs`, `issues.rs`, `sessions.rs`, `analytics.rs`) — thin handlers, delegate to services
5. Service Layer (`services/github.rs`, `session.rs`, `analytics.rs`, `notifications.rs`) — pure Rust, unit-testable
6. Forge Trait + GitHubForge impl — abstraction over the GitHub API surface
7. DB Layer (`db/migrations.rs`, `db/queries/`) — migrations managed at startup, SQL isolated from services
8. Plugin Layer (tauri-plugin-pty, tauri-plugin-shell, tauri-plugin-sql, tauri-plugin-notification) — external capability boundary
9. AppState (fine-grained `Arc<Mutex<T>>` for DB, PTY session registry, config) — app-lifetime Rust state

### Critical Pitfalls

1. **TERM env var not set in release builds** — Always explicitly set `cmd.env("TERM", "xterm-256color")` in the `CommandBuilder`; never rely on inheritance. Silent in dev; breaks `clear`, backspace, and all TUI programs in packaged builds.

2. **PATH not inherited by GUI apps on macOS/Windows** — Call `fix_path_env::fix()` as the first line of `main()` before any Tauri init. All `gh`/`claude` detection fails silently in double-click launches without this.

3. **PTY output via `emit()` crashes/freezes the app** — Use Tauri Channels (`tauri::ipc::Channel`) from day one for PTY I/O. `emit()` at PTY throughput rates is a documented crash (tauri#8177). Not a later optimization — a foundational choice.

4. **xterm.js Terminal instances not disposed** — Always call `terminal.dispose()` (addons first) in the React cleanup and kill the PTY process on the Rust side on tab close. GPU memory accumulates ~17MB per uncleaned tab.

5. **Session logs grow unbounded** — Buffer PTY output in memory and flush to compressed SQLite in batches, never per-keystroke. Add configurable retention from the start. A naive INSERT loop on PTY data can generate 10GB+ databases in months.

6. **gh CLI stdout/stderr confusion** — Always use `--json <fields>` for `gh` commands that support it; check exit code only (not stderr content) for commands that don't. `gh auth status` writes success to stderr — never parse it.

7. **GitHub GraphQL rate limiting** — Build rate limit awareness (`rateLimit { remaining resetAt }`) into the first GraphQL query, not later. Add SQLite TTL caching before any feature that calls the API.

## Implications for Roadmap

Based on combined research, the build order is determined by data dependencies and pitfall prevention windows.

### Phase 1: Foundation

**Rationale:** Everything else depends on this. The SQLite schema must be defined before any data can be read or written. CLI detection must surface immediately on first launch — it is a prerequisite for all gh-backed features. `fix-path-env` must be called here.
**Delivers:** Tauri scaffold, SQLite with migrations and WAL mode, CLI detection with guided install UX, project CRUD (add/remove GitHub repos), application shell (routing, theme, keyboard shortcuts, help overlay).
**Addresses:** CLI detection (table stakes), light/dark theme (table stakes), cross-platform installer (table stakes).
**Avoids:** PATH inheritance pitfall (fix-path-env), broad capability scopes (security baseline).

### Phase 2: GitHub Data Layer

**Rationale:** Issue list, detail, and all analytics read from the local SQLite cache. The cache schema and sync logic must be solid before building any UI that depends on it. Rate limit handling must be built here — not retrofitted.
**Delivers:** gh CLI auth detection, octocrab GitHub GraphQL fetch, SQLite issue cache with TTL, issue list with filters and sort, issue detail (Markdown render + comment thread + linked PRs), pagination and incremental sync.
**Addresses:** Issue fetch + cache (P1), issue list with filters (P1), issue detail (P1).
**Avoids:** GraphQL rate limiting pitfall, gh stdout/stderr confusion, API re-fetch on every mount anti-pattern.

### Phase 3: PTY Terminal

**Rationale:** PTY is the highest-complexity component with the most pitfalls. It should be built and validated as an isolated unit before session logging or Focus mode depend on it. All five PTY pitfalls (TERM, PATH, high-frequency output, dispose leak, resize race) must be addressed before this phase is called done.
**Delivers:** Embedded PTY terminal in a standalone terminal view, multiple tabs, tab lifecycle (open/close/kill PTY), TERM env var set, Tauri Channels for I/O transport, xterm.js dispose cleanup, resize debounce, process-exit indication in UI.
**Addresses:** Embedded PTY (table stakes), multiple terminal tabs (table stakes).
**Avoids:** TERM not set, PTY output crashing via emit(), terminal dispose GPU leak, PTY resize race condition, Windows cmd.exe console window.

### Phase 4: Session Logging

**Rationale:** Session logging is a stream-to-SQLite wrapper on top of a stable PTY. It cannot be built before Phase 3. The storage design (compression, buffering, WAL, retention, password scrubbing) must be correct from the first byte written.
**Delivers:** Session start/end (manual and auto-detect), PTY I/O capture with in-memory buffering and batched compressed SQLite writes, heuristic session summary (regex command extraction + git diff), session history view per issue, WAL mode verified, password scrubbing before write.
**Addresses:** Session logging (P1), session lifecycle + summary (P1), session history view (P2).
**Avoids:** Session log unbounded growth, SQLite write contention, password-in-log security risk.

### Phase 5: Focus Workspace

**Rationale:** Focus mode is the integration surface — it composes issue detail (Phase 2) and PTY terminal (Phase 3) into a split-pane layout, adds the action bar for gh-backed mutations, and ties session logging (Phase 4) into the issue context. Build components first, compose them here.
**Delivers:** Split-pane Focus layout (issue detail left, terminal right), action bar (create branch, open PR, comment on issue via gh CLI), OS notifications, focus mode layout persistence per project, session-to-issue association in the workspace.
**Addresses:** Focus mode (P1), gh-backed actions (P1), OS notifications (P1).
**Avoids:** Single-window SPA anti-pattern for Focus mode (use global session registry in Rust state, not React state).

### Phase 6: Analytics + Post-Session Features

**Rationale:** Analytics needs accumulated real data from Phases 2 and 4. Post-session features (GitHub comment, claude CLI summaries) depend on stable session summaries from Phase 4. Personal contribution tracking depends on both session data and GitHub cache. This phase is last because it has no hard dependents.
**Delivers:** Post session summary as GitHub comment, claude CLI opt-in summaries, personal contribution tracking (streak, resolved, PRs merged), per-project analytics (velocity, time-to-close, label distribution), analytics dashboard with Recharts.
**Addresses:** Post summary as comment (P2), claude CLI summaries (P2), contribution tracking (P2), per-project analytics (P2).
**Avoids:** Analytics built before data model is stable; issue list performance (add virtualization if lists exceed 100 items).

### Phase Ordering Rationale

- Foundation before everything: SQLite schema changes are expensive to migrate; get it right in Phase 1.
- GitHub layer before Issue UI: The UI is a thin layer over cached data; the cache must exist first.
- PTY isolated before session logging: Session logging is a dependent; a broken PTY produces broken logs, wasting debugging time.
- Session logging before Focus mode: Focus mode's value proposition includes session context; building the workspace without logging produces an incomplete integration.
- Analytics last: It's the only phase with no downstream dependents in v1. It also benefits from real usage data during development to validate query performance.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 3 (PTY Terminal):** Tauri Channels API surface is newer and less documented in community examples; verify `tauri::ipc::Channel` usage patterns against the v2 docs before implementing the PTY I/O transport.
- **Phase 4 (Session Logging):** Password scrubbing heuristics are domain-specific and not standardized; research common patterns (`sudo`, `git credential`, `ssh-add` prompts) before defining the scrubber spec.
- **Phase 5 (Focus Workspace):** The Tauri multi-window vs. single-window PTY session persistence tradeoff needs a concrete decision before building; research `WebviewWindow` session registry pattern against community examples.

Phases with standard patterns (skip research-phase):
- **Phase 1 (Foundation):** Tauri scaffold + SQLite migrations + CLI detection are all well-documented official patterns. No surprises expected.
- **Phase 2 (GitHub Data Layer):** `gh` CLI JSON output + octocrab are both documented with examples; rate limit handling is a solved problem.
- **Phase 6 (Analytics):** SQLite aggregate queries + Recharts are standard; no novel integration patterns required.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All versions verified against npm, crates.io, and official Tauri plugin docs as of 2026-03-28. `tauri-plugin-pty` is MEDIUM (community plugin, active but single maintainer). |
| Features | MEDIUM-HIGH | Table stakes are well-validated against competitor analysis and developer tool conventions. Session logging niche has fewer public references; complexity estimates are inferred, not measured. |
| Architecture | HIGH | Tauri 2.x official docs verified for all major patterns. Community references for multi-window PTY state and rusqlite integration are MEDIUM (multiple corroborating sources). |
| Pitfalls | HIGH | Most pitfalls traced to specific GitHub issues, official Tauri documentation, or wezterm bug reports. PTY and IPC pitfalls are verified against known bugs. |

**Overall confidence:** HIGH

### Gaps to Address

- **Session log compression format:** Research chose zstd/lz4 but did not validate specific Rust crate choices (`zstd` crate vs. `lz4_flex`) or SQLite BLOB size limits in practice. Validate during Phase 4 spec.
- **`tauri-plugin-pty` single-maintainer risk:** The plugin is community-maintained (Tnze). If it becomes unmaintained, the fallback is implementing the `portable-pty` → Tauri bridge directly. Keep the integration surface minimal to reduce switching cost.
- **Claude CLI integration surface:** The `claude` CLI subprocess API (arguments, output format for session summaries) was not researched in detail. Validate the exact invocation pattern and output schema before building the Phase 6 opt-in summarization.
- **Windows PTY behavior depth:** All PTY pitfalls were identified but Windows ConPTY-specific behavior (resize repaints, line ending translation) was not tested. Flag Windows as a verification target at the end of Phase 3.
- **Virtualization threshold:** The research flags issue list virtualization as needed at 100+ items, but the exact library (`@tanstack/virtual` vs. `react-window`) was not evaluated. Decide during Phase 2 planning.

## Sources

### Primary (HIGH confidence)
- [Tauri 2.x official docs](https://v2.tauri.app/) — architecture, state management, commands, plugins, capabilities
- [tauri-plugin-pty 0.1.1 — crates.io](https://crates.io/crates/tauri-plugin-pty) — version, portable-pty dependency
- [@xterm/xterm 6.0.0 — npm](https://www.npmjs.com/@xterm/xterm) — current scoped package, deprecation of unscoped
- [tauri-apps/fix-path-env-rs](https://github.com/tauri-apps/fix-path-env-rs) — official Tauri PATH fix crate
- [tauri-apps/tauri#8177](https://github.com/tauri-apps/tauri/issues/8177) — emit() crash at high call rates
- [Tauri Channels documentation](https://v2.tauri.app/develop/calling-frontend/) — high-frequency streaming transport
- [GitHub GraphQL rate limits](https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api)
- [Tailwind CSS v4.0 release notes](https://tailwindcss.com/blog/tailwindcss-v4)
- [octocrab 0.44.1 — crates.io](https://crates.io/crates/octocrab)
- [tauri-plugin-sql 2.3.2 — docs.rs](https://docs.rs/crate/tauri-plugin-sql/latest)

### Secondary (MEDIUM confidence)
- [tauri-plugin-pty GitHub](https://github.com/Tnze/tauri-plugin-pty) — community plugin, active 2025
- [Zustand multi-window state sync](https://www.gethopp.app/blog/tauri-window-state-sync) — community pattern
- [SQLite in Tauri reference impl](https://github.com/RandomEngy/tauri-sqlite) — community reference
- [xtermjs/xterm.js#3889](https://github.com/xtermjs/xterm.js/issues/3889) — WebGL GPU leak
- [wezterm/wezterm#6946](https://github.com/wezterm/wezterm/issues/6946) — Windows cmd.exe console window
- [cli/cli#7447](https://github.com/cli/cli/issues/7447) — gh auth status stderr behavior
- [Context switching cost research](https://super-productivity.com/blog/context-switching-costs-for-developers/) — 23-min recovery datum
- Competitor analysis: GitHub Web UI, Linear, Gitify, DevHub, Copilot Workspace

### Tertiary (LOW confidence)
- [Rust ORMs 2026 comparison — Medium](https://aarambhdevhub.medium.com/rust-orms-in-2026-diesel-vs-sqlx-vs-seaorm-vs-rusqlite-which-one-should-you-actually-use-706d0fe912f3) — single source; recommendation corroborated by forum threads
- [LogRocket: Best React chart libraries 2025](https://blog.logrocket.com/best-react-chart-libraries-2025/) — Recharts recommendation; corroborated across multiple sources

---
*Research completed: 2026-03-28*
*Ready for roadmap: yes*
