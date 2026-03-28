---
phase: 01-foundation
plan: 01
subsystem: infra
tags: [tauri, rust, sqlite, cargo, pnpm, tauri-plugin-sql, tauri-plugin-store, tauri-plugin-shell, fix-path-env, tauri-specta, specta]

# Dependency graph
requires: []
provides:
  - Compilable Tauri 2.x app skeleton (resolvekit_lib crate)
  - SQLite migrations via tauri-plugin-sql (app_config and projects tables)
  - All plugins registered: store, shell, sql
  - fix_path_env::fix() called as first line of run() for macOS/Windows GUI PATH fix
  - Capability grants for store, sql, shell in default.json
  - sqlite:resolvekit.db preloaded in tauri.conf.json
  - Frontend deps: react-router, @tanstack/react-query, zustand, @tauri-apps/plugin-sql/store/shell
  - Dev deps: vitest, @testing-library/react, @tailwindcss/vite
affects: [01-02, 01-03, 01-04, 01-05, 01-06, 01-07]

# Tech tracking
tech-stack:
  added:
    - tauri 2.10.x (desktop app shell)
    - tauri-plugin-sql 2.3.2 (SQLite with migrations)
    - tauri-plugin-store 2.4.2 (key-value persistence)
    - tauri-plugin-shell 2.3.5 (spawn CLI subprocesses)
    - fix-path-env (git dep, macOS/Windows GUI PATH fix)
    - which 7.0.x (CLI binary detection in PATH)
    - tauri-specta 2.0.0-rc.21 (type-safe IPC bindings)
    - specta 2.0.0-rc.22 (type generation)
    - specta-typescript 0.0.9 (TypeScript export)
    - react-router 7.13.2 (client-side routing)
    - "@tanstack/react-query 5.95.2" (server-state caching)
    - zustand 5.0.12 (global state)
    - "@tailwindcss/vite 4.2.2" (Tailwind v4 Vite plugin)
    - vitest (test framework)
  patterns:
    - "fix_path_env::fix() as first statement in run() before any plugin registration"
    - "Tauri plugin registration order: store → shell → sql"
    - "SQLite migrations defined inline via tauri-plugin-sql Migration struct with include_str!()"
    - "capabilities/default.json grants for all plugins including scoped shell:allow-spawn for gh"
    - "plugins.sql.preload in tauri.conf.json for database preloading"

key-files:
  created:
    - src-tauri/src/lib.rs
    - src-tauri/src/main.rs
    - src-tauri/src/commands/mod.rs
    - src-tauri/migrations/001_initial.sql
    - src-tauri/Cargo.toml
    - src-tauri/capabilities/default.json
    - src-tauri/tauri.conf.json
    - package.json
    - pnpm-lock.yaml
  modified: []

key-decisions:
  - "Used specta/tauri-specta rc versions (2.0.0-rc.22/rc.21/0.0.9) — no stable crates.io release exists; cargo resolved compatible rc chain"
  - "Renamed crate from resolvekit-scaffold to resolvekit_lib to match lib name convention and main.rs reference"
  - "Expanded tauri.conf.json window size to 1200x800 (more appropriate for a developer tool dashboard)"

patterns-established:
  - "Pattern 1: fix_path_env::fix() must be the first line of run() before any plugin or command registration"
  - "Pattern 2: Plugin registration order — store, shell, sql — matches research recommendation"
  - "Pattern 3: Capabilities in default.json must explicitly grant each plugin permission (store:default, sql:default, shell:default)"

requirements-completed:
  - FOUND-04

# Metrics
duration: 45min
completed: 2026-03-28
---

# Phase 01 Plan 01: Tauri Foundation Scaffold Summary

**Tauri 2.x app with SQLite migrations (app_config + projects tables), all plugins registered (store/shell/sql), fix-path-env PATH fix, and full capability grants**

## Performance

- **Duration:** ~45 min
- **Started:** 2026-03-28T17:00:00Z
- **Completed:** 2026-03-28T17:43:52Z
- **Tasks:** 2
- **Files modified:** 38 (scaffold) + 7 (Rust backend)

## Accomplishments
- Tauri 2.x app scaffolded and cargo check passes cleanly with zero errors
- SQLite database initialized via tauri-plugin-sql with versioned migrations (app_config + projects tables)
- All three plugins (store, shell, sql) registered in correct order in lib.rs
- fix_path_env::fix() wired as first statement in run() preventing macOS/Windows GUI PATH failures
- Capability grants configured for store, sql, shell including scoped gh binary allow-spawn
- All frontend dependencies installed: react-router, @tanstack/react-query, zustand, Tailwind v4, vitest

## Task Commits

Each task was committed atomically:

1. **Task 1: Scaffold Tauri app and install all frontend + Rust dependencies** - `7e33e8f` (feat)
2. **Task 2: Write Rust backend — lib.rs, main.rs, commands, migrations, capabilities, tauri.conf.json** - `b8cef25` (feat)

## Files Created/Modified
- `src-tauri/src/lib.rs` - Plugin registration, migration definitions, tauri Builder setup; fix_path_env::fix() first
- `src-tauri/src/main.rs` - Binary entry point calling resolvekit_lib::run()
- `src-tauri/src/commands/mod.rs` - Placeholder for Plan 02 CLI detection commands
- `src-tauri/migrations/001_initial.sql` - Initial SQLite schema with app_config and projects tables
- `src-tauri/capabilities/default.json` - Capability grants for store, sql, shell plugins including gh spawn scope
- `src-tauri/tauri.conf.json` - App metadata + plugins.sql.preload for sqlite:resolvekit.db
- `src-tauri/Cargo.toml` - All required Rust deps including fix-path-env (git), which=7, tauri-plugin-sql(sqlite), tauri-specta
- `package.json` - All frontend deps including react-router, @tanstack/react-query, zustand, Tailwind v4
- `pnpm-lock.yaml` - Locked frontend dependency tree

## Decisions Made
- Used specta/tauri-specta rc versions — no stable crates.io release exists; cargo resolved rc.22/rc.21/0.0.9 as compatible chain
- Renamed crate package name from scaffold default (resolvekit-scaffold) to resolvekit_lib for consistency with main.rs call
- Window size set to 1200x800 (vs scaffold default 800x600) — appropriate for a developer tool dashboard layout

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed Rust via rustup (missing dependency)**
- **Found during:** Task 1 (before scaffold)
- **Issue:** cargo not found on system PATH; Rust is required for all Tauri builds
- **Fix:** Ran rustup installer; Rust 1.94.1 installed on aarch64-apple-darwin
- **Files modified:** System-level (rustup/cargo installed)
- **Verification:** cargo --version returns 1.94.1
- **Committed in:** n/a (system install)

**2. [Rule 1 - Bug] Fixed specta version conflicts in Cargo.toml**
- **Found during:** Task 1 (cargo fetch)
- **Issue:** Plan specified `specta = { version = "2" }` but only rc versions exist on crates.io; `specta-typescript = "0.0.7"` pinned to `specta = rc.20` conflicting with `tauri-specta rc.21` requiring `specta = rc.22`
- **Fix:** Removed pinned versions; let cargo resolve compatible rc chain → selected specta rc.22, tauri-specta rc.21, specta-typescript 0.0.9
- **Files modified:** src-tauri/Cargo.toml
- **Verification:** cargo fetch exits 0 with all 575 crates resolved
- **Committed in:** 7e33e8f (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 missing dependency/blocking, 1 version conflict/bug)
**Impact on plan:** Both fixes necessary for correctness. No scope creep — all plan objectives achieved.

## Issues Encountered
- Scaffold creates app name "resolvekit-scaffold" in Cargo.toml and main.rs — updated both to use resolvekit_lib consistently
- tauri-plugin-opener was in scaffold Cargo.toml but not in plan's required deps and not referenced in new lib.rs; removed by overwriting Cargo.toml with plan-specified deps

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Tauri app compiles cleanly; cargo check passes
- All plugins registered and capabilities granted
- SQLite migration ready to run on first launch
- commands/mod.rs placeholder ready for Plan 02 CLI detection commands
- Frontend dep tree ready for Plan 03 (app shell + routing)
- No blockers

---
*Phase: 01-foundation*
*Completed: 2026-03-28*

## Self-Check: PASSED

- FOUND: src-tauri/src/lib.rs
- FOUND: src-tauri/src/main.rs
- FOUND: src-tauri/src/commands/mod.rs
- FOUND: src-tauri/migrations/001_initial.sql
- FOUND: src-tauri/capabilities/default.json
- FOUND: src-tauri/tauri.conf.json
- FOUND: package.json
- FOUND: commit 7e33e8f (Task 1)
- FOUND: commit b8cef25 (Task 2)
