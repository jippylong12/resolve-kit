<!-- GSD:project-start source:PROJECT.md -->
## Project

**ResolveKit**

A cross-platform desktop application that gives developers organized workspaces, embedded terminals, and full session tracking for resolving GitHub issues across multiple projects using the tools they already have (`gh`, `claude-code`). Built with Tauri 2.x (Rust backend + React/TypeScript frontend).

**Core Value:** Developers can work on GitHub issues in organized, tracked workspaces with embedded terminals — every command, every Claude interaction, every file change is captured and associated with the issue it belongs to.

### Constraints

- **Framework**: Tauri 2.x — lightweight, native, Rust backend with web frontend
- **Backend**: Rust — performance, safety, first-class process/CLI/PTY handling
- **Frontend**: React 18 + TypeScript + Tailwind CSS + Zustand
- **Database**: SQLite via rusqlite — embedded, zero-config, local-only
- **Terminal**: xterm.js (frontend) + portable-pty (backend)
- **Charts**: Recharts or Chart.js for analytics
- **Dependencies**: Requires `gh` CLI installed and authenticated; `claude` CLI optional but recommended
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## Recommended Stack
### Core Technologies
| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Tauri | 2.10.3 | Desktop app shell (Rust backend + WebView frontend) | Stable since Oct 2024; ~5-10MB binary vs Electron's 150MB+; first-class PTY/subprocess support in Rust; active release cadence (2.10.x in March 2026) |
| Rust | 1.77.2+ (required by Tauri plugins) | Backend runtime | Required for Tauri; best-in-class process/PTY handling; portable-pty is a native Rust crate from the wezterm author |
| React | 18.x | Frontend UI framework | Project constraint; hooks model maps cleanly to Zustand stores; massive ecosystem |
| TypeScript | 5.x | Type safety across frontend | Required for tauri-specta to generate end-to-end type bindings from Rust commands |
| Vite | 5.x (via create-tauri-app) | Frontend build tooling | Official Tauri frontend recommendation; fastest HMR; tight @tailwindcss/vite plugin integration |
| Tailwind CSS | 4.x | Utility-first styling | v4 ships as a first-party Vite plugin — zero config, 5x faster full builds, 100x faster incremental; no tailwind.config.js needed |
| Zustand | 5.x | Frontend global state | Minimal API, no Provider boilerplate, no reducers; right-sized for desktop app with terminal sessions + issue cache + UI state domains |
| tauri-plugin-sql (sqlx under the hood) | 2.3.2 | SQLite storage with migrations | Official Tauri plugin; wraps sqlx; handles migrations via `Migration` struct; latest 2.3.2 released 2026-02-03; simpler than raw rusqlite for a Tauri context |
### Supporting Libraries
#### Terminal Stack
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @xterm/xterm | 6.0.0 | Terminal emulator in the browser/WebView | Always — renders the PTY output, handles user input; v6 is the current scoped package (old `xterm` pkg is deprecated) |
| @xterm/addon-fit | 0.11.0 | Fit terminal to container element | Always — required to resize terminal on window/pane resize |
| @xterm/addon-web-links | 0.12.0 | Clickable URLs in terminal output | Recommended — low cost, high UX value for PR links / file paths in output |
| tauri-plugin-pty | 0.1.1 | Bridge portable-pty (Rust) to xterm.js (frontend) | Always — the glue layer; spawns shell processes and transports data via Tauri events; wraps portable-pty ^0.9.0; released 2025-08-22 |
| portable-pty | 0.9.0 | Cross-platform PTY API from wezterm | Pulled in transitively by tauri-plugin-pty; production-proven (wezterm ships millions of terminals on this) |
#### GitHub Integration Stack
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| tauri-plugin-shell | 2.3.5 | Spawn and capture `gh` CLI subprocess output | Always — the primary way to invoke `gh` for actions (create PR, post comment, create branch); output is structured JSON |
| octocrab | 0.44.1 (crates.io stable) | GitHub REST + GraphQL API Rust client | Use for bulk data fetching: issues list, pagination, rate limit handling — where `gh` JSON parsing overhead compounds |
#### Data & Persistence
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| tauri-plugin-store | 2.4.2 | Persistent key-value store (JSON-backed) | User preferences, per-project settings, app state that doesn't belong in SQLite (theme, sidebar state, window geometry) |
| tauri-plugin-notification | 2.3.3 | OS-native notifications | GitHub mention polling — new comment/review request; uses OS notification center on macOS/Windows/Linux |
#### Frontend DX
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @tanstack/react-query | 5.x | Server-state fetching + caching layer for Tauri commands | Issue list pagination, background refresh polling (notifications), request deduplication across components |
| tauri-specta | 2.x | Generate TypeScript bindings from Rust command signatures | Always — eliminates the `invoke<unknown>()` problem; gives autocompletion + compile-time safety on every Tauri command |
| Recharts | 2.x | Analytics charts (line, bar, area) | Analytics dashboard — issue velocity, time-to-close, contribution streaks; SVG-based, React-native API, correct for small-medium datasets |
### Development Tools
| Tool | Purpose | Notes |
|------|---------|-------|
| create-tauri-app | Scaffold project with React + Vite + TypeScript | Use `pnpm create tauri-app` with the React + TypeScript template; sets up correct Vite config for Tauri |
| rust-analyzer | Rust LSP in VS Code / Cursor | Required for comfortable Rust dev; install via rustup |
| Cargo Watch | Auto-recompile Rust on save | `cargo install cargo-watch`; run alongside `vite dev` in split terminal |
| tauri-specta CLI | Regenerate TypeScript bindings after Rust command changes | Run after adding/changing Tauri commands to keep frontend types in sync |
## Installation
# Bootstrap project
# Frontend — core
# Frontend — Tauri plugin JS bindings
# Tailwind CSS v4
# (No tailwind.config.js — add @import "tailwindcss" to main CSS file)
# Dev dependencies
# Cargo.toml (src-tauri)
## Alternatives Considered
| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| tauri-plugin-pty | node-pty (Electron) | Only if migrating away from Tauri to Electron; not applicable here |
| tauri-plugin-sql (sqlx) | raw rusqlite | If you need SQLite extensions (FTS5 heavy usage, encryption) or bundled SQLite; rusqlite's `bundled` feature compiles SQLite into the binary — useful for strict portability |
| octocrab | graphql-client + reqwest | If you need deeply custom GraphQL queries that don't map to octocrab's models; overkill for this use case |
| Recharts | Chart.js (react-chartjs-2) | If analytics datasets grow to 10K+ data points — canvas rendering outperforms SVG at scale |
| Zustand | Jotai | If state is very fine-grained and atom-level reactivity matters more than store modularity; Zustand's store-per-domain model fits terminal sessions + issue cache better |
| TanStack Query | SWR | TanStack Query v5 has better TypeScript integration and richer devtools; SWR is lighter but lacks mutation + optimistic update patterns needed for issue commenting |
| @xterm/xterm 6.0 | Terminal.js, CodeMirror terminal | xterm.js is the industry standard (used by VS Code, GitHub Codespaces, Wezterm web); no credible alternative |
## What NOT to Use
| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Electron | 150MB+ binary, Node.js subprocess complexity for PTY, no Rust-native backend | Tauri 2.x — already the project decision |
| `xterm` (old npm package, unscoped) | Deprecated, last published 3 years ago (v5.3.0), no future updates | `@xterm/xterm` v6.0.0 (scoped package) |
| `xterm-addon-*` (old unscoped addons) | Same deprecation; will fall behind v6 API | `@xterm/addon-*` scoped versions |
| Diesel (Rust ORM) | Heavy compile times, complex query builder DSL, overkill for local embedded SQLite | tauri-plugin-sql / sqlx with raw SQL + migrations |
| Redux Toolkit | Boilerplate-heavy (actions, reducers, slices) for a desktop app with bounded state; Zustand is 95% less code for same result | Zustand |
| OAuth flow / custom GitHub API tokens | PROJECT requirement: piggyback on `gh` CLI auth — no separate auth plumbing | Delegate auth entirely to `gh` CLI; octocrab can use `gh` token via env/keychain |
| Tailwind CSS v3 | v4's Vite plugin is significantly faster and requires no config file; v3 setup with PostCSS adds friction | Tailwind CSS v4 |
| SeaORM | Async ORM adds complexity and startup overhead for a desktop app; migrations and raw SQL via sqlx are sufficient | tauri-plugin-sql |
## Stack Patterns by Variant
- Spawn a new `PtyProcess` per tab in Rust via tauri-plugin-pty
- Each tab gets its own Tauri event channel for I/O (avoid multiplexing on a single channel)
- xterm.js Terminal instance per tab; mount/unmount lazily as tabs are switched to preserve memory
- Write terminal I/O to SQLite as compressed chunks (use Rust `flate2` crate for gzip compression before INSERT)
- Chunk size: 4KB per write; flush on newline or timeout (100ms), not on every character
- Store session metadata (start_time, end_time, issue_id, branch_name) in a separate `sessions` table — log content in `session_chunks` FK'd to session
- Use TanStack Query's `refetchInterval` for polling — NOT a raw `setInterval` in React
- Poll `/notifications` endpoint via octocrab every 60s (respects GitHub rate limits)
- Trigger OS notification via tauri-plugin-notification only on new unread items
- Always parse as JSON (`gh issue list --json number,title,state`)
- Use tauri-plugin-shell `Command.create('gh', [...args]).execute()` for one-shot actions
- Use `spawn()` + stdout event listener for streaming output (e.g., `gh pr create` interactive flow)
## Version Compatibility
| Package | Compatible With | Notes |
|---------|-----------------|-------|
| tauri-plugin-pty 0.1.1 | tauri ^2, portable-pty ^0.9.0 | Released 2025-08-22; requires Rust 1.77.2+ |
| tauri-plugin-sql 2.3.2 | tauri ^2, sqlx (internal) | Latest 2026-02-03; SQLite feature flag required in Cargo.toml |
| tauri-plugin-store 2.4.2 | tauri ^2 | Latest 2026-01-08 |
| tauri-plugin-shell 2.3.5 | tauri ^2 | Current; scope config in tauri.conf.json required to allowlist `gh` binary |
| tauri-plugin-notification 2.3.3 | tauri ^2 | Current; macOS requires `NSUserNotificationsUsageDescription` in Info.plist |
| @xterm/xterm 6.0.0 | @xterm/addon-fit 0.11.0, @xterm/addon-web-links 0.12.0 | All published ~Jan 2026; scoped packages only — do NOT mix with unscoped xterm v5 |
| tauri-specta 2.x | tauri ^2, specta ^2 | Requires `specta-typescript` crate separately; does NOT support Tauri v1 |
| Tailwind CSS 4.x | Vite 5.x via @tailwindcss/vite | No PostCSS config needed; breaking change from v3 — no tailwind.config.js |
| octocrab 0.44.1 | tokio 1.x, reqwest (internal) | Uses tokio async runtime; works cleanly within Tauri's tokio runtime |
## Sources
- [Tauri 2.10.3 release history — tauri-apps/tauri GitHub releases](https://github.com/tauri-apps/tauri/releases) — version verified
- [Tauri 2.0 stable release announcement](https://v2.tauri.app/blog/tauri-20/) — Oct 2024 stable
- [tauri-plugin-pty 0.1.1 — crates.io](https://crates.io/crates/tauri-plugin-pty) — version + portable-pty dependency verified
- [portable-pty 0.9.0 — docs.rs](https://docs.rs/crate/portable-pty/latest) — version verified
- [@xterm/xterm 6.0.0 — npm](https://www.npmjs.com/@xterm/xterm) — current scoped package verified; old xterm deprecated
- [@xterm/addon-fit 0.11.0 — npm](https://www.npmjs.com/package/@xterm/addon-fit) — version verified
- [@xterm/addon-web-links 0.12.0 — npm](https://www.npmjs.com/package/@xterm/addon-web-links) — version verified
- [tauri-plugin-sql 2.3.2 — docs.rs](https://docs.rs/crate/tauri-plugin-sql/latest) — version + SQLite feature verified
- [Tauri SQL plugin documentation](https://v2.tauri.app/plugin/sql/) — migration API verified
- [tauri-plugin-store 2.4.2 — docs.rs](https://docs.rs/crate/tauri-plugin-store/latest) — version verified
- [tauri-plugin-notification 2.3.3 — npm](https://www.npmjs.com/package/@tauri-apps/plugin-notification) — version verified
- [tauri-plugin-shell 2.3.5 — docs.rs](https://docs.rs/crate/tauri-plugin-shell/latest) — scope config requirement verified
- [octocrab 0.44.1/0.49.3 — crates.io](https://crates.io/crates/octocrab) — active maintenance verified; GraphQL support confirmed
- [tauri-specta v2 — specta.dev](https://specta.dev/docs/tauri-specta/v2) — Tauri v2 compatibility, TypeScript binding generation verified
- [Tailwind CSS v4.0 release notes](https://tailwindcss.com/blog/tailwindcss-v4) — Vite plugin integration, no config file, performance improvements verified
- [Rust ORMs 2026 comparison — Medium](https://aarambhdevhub.medium.com/rust-orms-in-2026-diesel-vs-sqlx-vs-seaorm-vs-rusqlite-which-one-should-you-actually-use-706d0fe912f3) — MEDIUM confidence (single source); recommendation for rusqlite/sqlx in desktop apps corroborated by multiple forum threads
- [TanStack Query v5 overview](https://tanstack.com/query/v5/docs/framework/react/overview) — v5 TypeScript-first verified
- [LogRocket: Best React chart libraries 2025](https://blog.logrocket.com/best-react-chart-libraries-2025/) — MEDIUM confidence; Recharts for SVG/React-native recommendation corroborated across multiple sources
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd:quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd:debug` for investigation and bug fixing
- `/gsd:execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd:profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
