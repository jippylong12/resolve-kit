# Phase 1: Foundation - Research

**Researched:** 2026-03-28
**Domain:** Tauri 2.x project scaffold, SQLite migrations, CLI detection, React app shell, theming
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**App Shell & Navigation**
- Collapsible icon+label sidebar on the left side — standard for desktop dev tools (VS Code, Linear pattern)
- Navigation items: Projects, Analytics, Notifications, Settings — the 4 main views from the spec
- Default view on launch: Projects dashboard — the primary workflow entry point
- Sidebar position: Left side — convention for developer tools

**Theming & Visual Identity**
- Default theme: Dark — developer tools default dark
- Color accent: Amber/Orange (#F59E0B) — warm, uncommon in dev tools, distinctive identity
- Font for UI: Inter — standard for modern desktop apps
- Font for terminal/code: JetBrains Mono — ligatures, excellent readability

**CLI Detection & Onboarding**
- Check CLIs on every app launch (fast PATH check)
- Missing `gh` behavior: Show banner with install link, disable GitHub features but allow app navigation
- CLI status display: Settings page with status indicators + toast on launch if issues detected
- Keyboard shortcut overlay: Modal overlay triggered by `?` key — matches Linear/GitHub pattern

### Claude's Discretion
- SQLite migration strategy and schema versioning approach
- Tauri plugin selection and configuration details
- Component library choices within the React/Tailwind stack
- Exact sidebar collapse/expand animation and breakpoint behavior

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FOUND-01 | App detects `gh` CLI on system PATH and reports auth status on launch | Rust `which` crate v7 for PATH detection; `tauri-plugin-shell` to run `gh auth status`; `fix-path-env-rs` for GUI PATH inheritance |
| FOUND-02 | App detects `claude` CLI on system PATH (optional, not blocking) | Same `which` crate pattern; non-blocking at app init |
| FOUND-03 | App guides user through installation if `gh` or `claude` is missing | Frontend banner component + install link; Settings page status indicator; toast on launch |
| FOUND-04 | SQLite database initialized with versioned schema migrations on first launch | `tauri-plugin-sql` 2.3.2 with `Migration` struct; migrations run atomically via `add_migrations()` + preload in tauri.conf.json |
| FOUND-05 | App shell renders with sidebar navigation, routing between views | React Router 7.x with nested layout routes; Zustand for sidebar collapse state; Tailwind for layout |
| POLI-01 | Light and dark theme with persisted preference | Tailwind v4 `@custom-variant dark`; `tauri-plugin-store` for persistence; `document.documentElement.classList.toggle("dark")` pattern |
| POLI-02 | Keyboard shortcuts throughout the app with discoverable help overlay (`?` key) | Pure browser `keydown` event listener in a React custom hook; modal overlay component; no global shortcut plugin needed for in-app keys |
</phase_requirements>

---

## Summary

This phase bootstraps the entire application: Tauri project scaffold, Rust backend wired with plugins, and a React frontend with routing, theming, and CLI detection. It is greenfield — nothing to migrate.

The core risk is the Tauri project scaffold being set up correctly from day one. Mistakes here (wrong plugin registration order, missing capability permissions, no `fix-path-env` call) cascade into every subsequent phase. All plugin dependencies (sql, store, shell, specta) should be registered in Wave 0 so later phases can assume they exist.

CLI detection is a Rust `#[tauri::command]` backed by the `which` crate — fast, synchronous, returns a struct with `found: bool` and optional auth status. The `?` shortcut overlay is pure React browser event handling, not the global-shortcut Tauri plugin (which is for system-wide shortcuts outside the app window).

**Primary recommendation:** Scaffold with `pnpm create tauri-app`, register all four Tauri plugins in `lib.rs` in Wave 0, then build features (CLI detection, SQLite init, app shell, theming) in subsequent waves.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Tauri | 2.10.x (CLI 2.10.1) | Desktop app shell | Project constraint; CLAUDE.md |
| Rust | 1.77.2+ | Backend runtime | Required by Tauri plugins |
| React | 19.2.x (npm latest) | Frontend UI | Project constraint |
| TypeScript | 5.x / 6.0.x (npm 6.0.2) | Type safety | Project constraint |
| Vite | 8.0.x (npm latest) | Build tooling | Official Tauri recommendation |
| Tailwind CSS | 4.2.2 (npm latest) | Utility styling | Project constraint; v4 Vite-native |
| Zustand | 5.0.12 | Global state | Project constraint |
| React Router | 7.13.2 | Client-side routing | Current major; file-based or config routes |
| tauri-plugin-sql | 2.3.2 | SQLite + migrations | Official Tauri plugin; CLAUDE.md |
| tauri-plugin-store | 2.4.2 | Key-value persistence | Official Tauri plugin; for theme preference |
| tauri-plugin-shell | 2.3.5 | Spawn `gh` for auth check | Official Tauri plugin; CLAUDE.md |
| tauri-specta | 2.x | Type-safe IPC bindings | Project constraint; CLAUDE.md |
| fix-path-env | git dep (no crates.io release) | Fix macOS/Windows GUI PATH | CLAUDE.md / project specifics note |
| which | 7.0.0 | Detect CLI binaries in PATH | Cross-platform; de facto standard |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @tanstack/react-query | 5.95.2 | Tauri command caching layer | Phase 1 wires it up; heavy use in Phase 2+ |
| serde / serde_json | 1.x | Rust ↔ JSON serialization | Required for all Tauri commands |
| specta | 2.x | Type generation backing tauri-specta | Pulled in by tauri-specta |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| tauri-plugin-store | localStorage | Store is Rust-backed and more reliable for desktop; no same-origin limitations |
| which crate | tauri-plugin-shell `which` command | Rust-side detection is synchronous and doesn't require shell scope permission for this path |
| React Router 7 | TanStack Router | React Router 7 is the simpler standard; TanStack adds type-safety but more boilerplate for a 4-view app |

**Installation:**
```bash
# Frontend
pnpm add react-router @tanstack/react-query zustand
pnpm add @tauri-apps/plugin-sql @tauri-apps/plugin-store @tauri-apps/plugin-shell
pnpm add -D @tailwindcss/vite

# Cargo.toml additions (src-tauri)
# fix-path-env = { git = "https://github.com/tauri-apps/fix-path-env-rs" }
# which = "7"
# tauri-plugin-sql = { version = "2", features = ["sqlite"] }
# tauri-plugin-store = "2"
# tauri-plugin-shell = "2"
# tauri-specta = { version = "2", features = ["javascript", "typescript"] }
# specta-typescript = "0.0.7"
```

---

## Architecture Patterns

### Recommended Project Structure
```
src-tauri/
├── src/
│   ├── lib.rs           # Plugin registration, migration definitions, command registration
│   ├── main.rs          # fix_path_env::fix() first, then lib::run()
│   └── commands/
│       ├── mod.rs
│       └── cli_detect.rs  # detect_gh(), detect_claude() commands
├── capabilities/
│   └── default.json     # Permission grants for shell, store, sql
└── tauri.conf.json      # Plugin preload, app metadata

src/
├── main.tsx             # React entry; theme init before render to avoid FOUC
├── App.tsx              # Router setup; QueryClientProvider; theme class on <html>
├── routes/
│   ├── layout.tsx       # Root layout: sidebar + <Outlet />
│   ├── projects.tsx     # /projects
│   ├── analytics.tsx    # /analytics
│   ├── notifications.tsx # /notifications
│   └── settings.tsx     # /settings — CLI status indicators here
├── stores/
│   ├── ui.store.ts      # sidebar collapsed state, active route
│   └── cli.store.ts     # gh status, claude status
├── components/
│   ├── Sidebar.tsx
│   ├── CliStatusBanner.tsx   # Launch-time warning if gh missing
│   ├── KeyboardShortcutOverlay.tsx
│   └── ThemeToggle.tsx
├── hooks/
│   ├── useKeyboardShortcut.ts
│   └── useCliStatus.ts
├── bindings.ts          # Generated by tauri-specta — DO NOT EDIT
└── styles/
    └── app.css          # @import "tailwindcss"; @custom-variant dark; font imports
```

### Pattern 1: Tauri Plugin Registration Order
**What:** All plugins registered in `lib.rs` in a specific order; SQL migrations defined inline.
**When to use:** Always — this is the single place where the app's data layer is configured.
**Example:**
```rust
// Source: https://v2.tauri.app/plugin/sql/
use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};

pub fn run() {
    let _ = fix_path_env::fix(); // Must be FIRST

    let migrations = vec![
        Migration {
            version: 1,
            description: "create_app_config",
            sql: "CREATE TABLE IF NOT EXISTS app_config (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at INTEGER NOT NULL DEFAULT (unixepoch())
            );",
            kind: MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .plugin(
            SqlBuilder::default()
                .add_migrations("sqlite:resolvekit.db", migrations)
                .build(),
        )
        .invoke_handler(/* tauri-specta generated handler */)
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

### Pattern 2: CLI Detection Command
**What:** Rust Tauri command using `which` crate; returns a typed struct serialized to TypeScript via tauri-specta.
**When to use:** On every app launch — called from React `useEffect` in App.tsx.
**Example:**
```rust
// Source: https://crates.io/crates/which (v7) + tauri-specta pattern
use specta::Type;
use serde::Serialize;
use which::which;

#[derive(Serialize, Type)]
pub struct CliStatus {
    pub found: bool,
    pub path: Option<String>,
    pub auth_ok: Option<bool>, // None = not checked (claude); Some(bool) = gh auth
}

#[tauri::command]
#[specta::specta]
pub async fn detect_gh(app: tauri::AppHandle) -> CliStatus {
    match which("gh") {
        Err(_) => CliStatus { found: false, path: None, auth_ok: None },
        Ok(p) => {
            // Run `gh auth status` via tauri-plugin-shell to check auth
            let auth_ok = check_gh_auth(&app).await.ok();
            CliStatus { found: true, path: Some(p.to_string_lossy().into()), auth_ok }
        }
    }
}

#[tauri::command]
#[specta::specta]
pub fn detect_claude() -> CliStatus {
    match which("claude") {
        Err(_) => CliStatus { found: false, path: None, auth_ok: None },
        Ok(p) => CliStatus { found: true, path: Some(p.to_string_lossy().into()), auth_ok: None },
    }
}
```

### Pattern 3: Tailwind v4 Dark Mode Setup
**What:** `@custom-variant` directive in CSS overrides default media-query dark mode with class-based toggle; theme stored via tauri-plugin-store.
**When to use:** Phase 1 sets this up; all components use `dark:` utilities forever after.
**Example:**
```css
/* src/styles/app.css */
/* Source: https://tailwindcss.com/docs/dark-mode */
@import "tailwindcss";

@custom-variant dark (&:where(.dark, .dark *));

@theme {
  --color-accent: #F59E0B; /* amber — project identity color */
  --font-ui: "Inter", sans-serif;
  --font-mono: "JetBrains Mono", monospace;
}
```

```typescript
// src/main.tsx — runs before React renders, preventing FOUC
import { load } from "@tauri-apps/plugin-store";

const store = await load("settings.json");
const theme = (await store.get<string>("theme")) ?? "dark";
document.documentElement.classList.toggle("dark", theme === "dark");
```

### Pattern 4: tauri-specta Binding Export
**What:** Generates `src/bindings.ts` from Rust command signatures at dev time; import in React instead of raw `invoke`.
**When to use:** All Tauri IPC. Set up in Wave 0 so every subsequent wave gets type-safe commands for free.
**Example:**
```rust
// lib.rs — export only in debug builds
#[cfg(debug_assertions)]
{
    use tauri_specta::{collect_commands, ts};
    ts::builder()
        .commands(collect_commands![detect_gh, detect_claude])
        .path("../src/bindings.ts")
        .build()
        .unwrap()
        .export()
        .unwrap();
}
```

```typescript
// React component
import { commands } from "../bindings";
const status = await commands.detectGh(); // fully typed
```

### Pattern 5: Keyboard Shortcut Overlay
**What:** Global `keydown` listener on `window`; checks `event.key === "?"` and toggles modal state in Zustand.
**When to use:** `?` key for shortcuts overlay; extend this hook for all in-app keyboard shortcuts.
**Example:**
```typescript
// src/hooks/useKeyboardShortcut.ts
import { useEffect } from "react";

export function useKeyboardShortcut(key: string, handler: () => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore when user is typing in an input/textarea
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === key) handler();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key, handler]);
}
```

### Anti-Patterns to Avoid
- **Using `tauri-plugin-global-shortcut` for the `?` overlay:** That plugin registers OS-level shortcuts (fire when app is backgrounded). In-app key bindings belong in the browser event system.
- **Calling `fix_path_env::fix()` after plugin registration:** PATH must be fixed before any plugin that might spawn processes (shell, pty). It must be the first line of `main()` / `run()`.
- **Storing theme in SQLite:** Theme is a UI preference, not app data. `tauri-plugin-store` (JSON file) is the correct persistence layer per CLAUDE.md stack guidelines.
- **Using raw `invoke<unknown>()` instead of generated bindings:** Always use tauri-specta generated `commands.*` — enforces compile-time correctness.
- **Mixing unscoped `xterm` with `@xterm/xterm`:** Not relevant to Phase 1 but flag now — the old `xterm` npm package is deprecated; scoped `@xterm/xterm` 6.x only.
- **Hardcoding `display: none` for sidebar collapse:** Use CSS `width` transition for smooth collapse animation; conditionally render labels only (not entire sidebar).

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| PATH detection for CLI binaries | Custom env var parsing, shell subprocess `which` | `which` crate v7 | Handles Windows `.exe` lookup, PATH tokenization edge cases, permission checks |
| Persistent key-value settings | Write JSON to disk manually | `tauri-plugin-store` | Handles atomic writes, file locking, concurrent access from Rust + JS |
| SQLite schema versioning | Manual version table + IF NOT EXISTS guards | `tauri-plugin-sql` Migration struct | Runs atomically in transaction; rolls back on failure; version tracked automatically |
| TypeScript types for Tauri commands | Manual `interface` files matching Rust structs | `tauri-specta` + `#[specta::specta]` | Auto-generated from Rust source; impossible to drift |
| macOS/Windows GUI PATH fix | Shell subprocess to read dotfiles | `fix-path-env` crate | Official Tauri solution; handles macOS `.zshrc`/`.bashrc` + Windows registry edge cases |

**Key insight:** Every item here looks simple but has platform-specific edge cases that have already burned other Tauri developers. The crates exist because the naive solutions fail in production.

---

## Common Pitfalls

### Pitfall 1: GUI PATH Inheritance (macOS/Windows)
**What goes wrong:** `which("gh")` returns `Err` even though `gh` is on the user's shell PATH. App reports CLI missing when it is actually installed.
**Why it happens:** macOS GUI apps launched from Dock/Finder do not inherit shell `$PATH` from `.zshrc`/`.bash_profile`. Homebrew installs go to `/opt/homebrew/bin` which isn't in the GUI launch PATH.
**How to avoid:** Call `fix_path_env::fix()` as the very first line of `main()` before any plugin or command registration.
**Warning signs:** Detection works in `cargo run` (terminal launch) but fails in the packaged `.app` bundle.

### Pitfall 2: Tauri Capabilities Not Granted
**What goes wrong:** Plugin calls fail silently or with cryptic IPC errors at runtime; `store`, `shell`, and `sql` commands all blocked by default.
**Why it happens:** Tauri 2 has a capability/permission system where all plugin commands are blocked unless explicitly allowed in `src-tauri/capabilities/default.json`.
**How to avoid:** After adding each plugin, add its `"<plugin>:default"` permission to `capabilities/default.json`. For shell, also scope the allowed binaries (e.g., `gh`).
**Warning signs:** `plugin invocation returned error` or `command X not found` in the WebView console after plugin is registered in Rust.

### Pitfall 3: FOUC (Flash of Unstyled Content) on Theme Init
**What goes wrong:** On app launch, the UI briefly flashes white (light mode) before switching to dark, even when the user had dark mode saved.
**Why it happens:** React renders before the async `store.get("theme")` call completes; the `dark` class isn't applied until after first paint.
**How to avoid:** Apply the theme class synchronously from `localStorage` or as part of the Tauri app init before React mounts — or in `main.tsx` before `ReactDOM.createRoot()`.
**Warning signs:** Visible flash on startup, especially noticeable on slower machines.

### Pitfall 4: tauri-specta Not Regenerating After Command Changes
**What goes wrong:** TypeScript types in `bindings.ts` are stale after adding a new Rust command or changing a struct; runtime errors or wrong types at compile time.
**Why it happens:** `bindings.ts` is only regenerated when the app is run in debug mode (`pnpm tauri dev`). If the developer only runs tests or checks Rust without launching the full app, bindings stay stale.
**How to avoid:** Re-run `pnpm tauri dev` after every Rust command or type change. Document this in project conventions.
**Warning signs:** TypeScript compiler errors referencing `commands.*` that don't match the current Rust source.

### Pitfall 5: React Router and Tauri WebView Base URL
**What goes wrong:** Deep-linked routes (`/settings`) fail to load on app restart because the WebView tries to fetch the URL from the filesystem.
**Why it happens:** Tauri's WebView uses a custom protocol (`tauri://`); hash-based routing or a proper router base path is required.
**How to avoid:** Use React Router with `createHashRouter` OR configure Tauri's `frontendDist` and `devUrl` correctly so all routes resolve to `index.html`. Hash router is the simpler choice for a desktop app.
**Warning signs:** Direct navigation to a route works, but refreshing the WebView (during development) shows a blank screen.

---

## Code Examples

### Full Rust Plugin Registration (lib.rs)
```rust
// Source: https://v2.tauri.app/plugin/sql/ + https://v2.tauri.app/plugin/store/
use fix_path_env;
use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};

pub fn run() {
    let _ = fix_path_env::fix(); // FIRST LINE ALWAYS

    let migrations = vec![
        Migration {
            version: 1,
            description: "create_initial_schema",
            sql: include_str!("../migrations/001_initial.sql"),
            kind: MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .plugin(
            SqlBuilder::default()
                .add_migrations("sqlite:resolvekit.db", migrations)
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            commands::cli_detect::detect_gh,
            commands::cli_detect::detect_claude,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

### Capabilities Config (capabilities/default.json)
```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Default permissions",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "store:default",
    "sql:default",
    "shell:default",
    "shell:allow-execute",
    {
      "identifier": "shell:allow-spawn",
      "allow": [{ "name": "gh", "cmd": "gh", "args": true }]
    }
  ]
}
```

### Theme Persistence (React init)
```typescript
// Source: https://tailwindcss.com/docs/dark-mode + tauri-plugin-store
// src/main.tsx
import React from "react";
import ReactDOM from "react-dom/client";
import { load } from "@tauri-apps/plugin-store";
import App from "./App";
import "./styles/app.css";

async function init() {
  const store = await load("settings.json");
  const theme = (await store.get<string>("theme")) ?? "dark"; // dark by default
  document.documentElement.classList.toggle("dark", theme === "dark");

  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

init();
```

### SQLite Frontend Usage
```typescript
// Source: https://v2.tauri.app/plugin/sql/
import Database from "@tauri-apps/plugin-sql";

export async function getDb() {
  // Migrations run automatically on load() if preloaded in tauri.conf.json
  return Database.load("sqlite:resolvekit.db");
}
```

### tauri.conf.json SQL Preload
```json
{
  "plugins": {
    "sql": {
      "preload": ["sqlite:resolvekit.db"]
    }
  }
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `xterm` npm package (v5) | `@xterm/xterm` v6 (scoped) | Jan 2026 | Old package deprecated; do not mix |
| Tailwind v3 + tailwind.config.js + PostCSS | Tailwind v4 + `@tailwindcss/vite` + no config file | Feb 2025 | v4 is breaking; `@custom-variant` replaces `darkMode` config key |
| `tauri-specta` beta with Tauri v2 beta | `tauri-specta` v2 stable + `specta` v2 | Late 2024 | Tauri v2 stable + specta v2 stable now required |
| `rusqlite` directly | `tauri-plugin-sql` wrapping `sqlx` | Tauri 2 era | Plugin handles migrations, async, JS bridge |
| Hash routing optional | Hash routing recommended for Tauri WebView | Tauri 2 | Custom protocol makes history routing unreliable without server config |

**Deprecated/outdated:**
- `xterm` (unscoped npm package): Deprecated ~2025; replaced by `@xterm/xterm` 6.x
- `tailwind.config.js` darkMode key: Removed in v4; use `@custom-variant dark` in CSS
- `tauri-plugin-global-shortcut` for in-app shortcuts: Correct for OS-level; wrong for in-app `?` key

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vite, pnpm scripts | ✓ | 24.6.0 | — |
| pnpm | Package management | ✓ | 10.28.0 | npm (slower) |
| Rust / cargo | Tauri backend | ✗ | — | Install via rustup |
| @tauri-apps/cli | `pnpm tauri dev` | ✓ (npm) | 2.10.1 | — |
| gh CLI | FOUND-01 detection test | ✓ | 2.89.0 | — |
| claude CLI | FOUND-02 detection test | ✓ | 2.1.86 | — |
| Xcode / macOS SDK | macOS Tauri builds | Assumed present | — | Required on macOS |

**Missing dependencies with no fallback:**
- Rust/cargo: Must install via `rustup` before any Tauri build. `rustup target add aarch64-apple-darwin` for Apple Silicon.

**Missing dependencies with fallback:**
- pnpm: npm works as fallback but pnpm is preferred per CLAUDE.md stack.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | None detected — Wave 0 must establish |
| Config file | `vitest.config.ts` — Wave 0 creates |
| Quick run command | `pnpm test --run` |
| Full suite command | `pnpm test --run --reporter=verbose` |
| Rust tests | `cargo test` in `src-tauri/` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FOUND-01 | `detect_gh` returns correct `found`/`auth_ok` | unit (Rust) | `cargo test test_detect_gh` | ❌ Wave 0 |
| FOUND-02 | `detect_claude` returns `found: true/false` non-blocking | unit (Rust) | `cargo test test_detect_claude` | ❌ Wave 0 |
| FOUND-03 | Banner renders when `gh.found === false` | unit (React) | `pnpm test --run src/components/CliStatusBanner` | ❌ Wave 0 |
| FOUND-04 | DB initializes and migration version increments | integration (Rust) | `cargo test test_migrations` | ❌ Wave 0 |
| FOUND-05 | Sidebar renders 4 nav items; routing changes active item | unit (React) | `pnpm test --run src/components/Sidebar` | ❌ Wave 0 |
| POLI-01 | Dark class applied on html when theme is "dark" | unit (React) | `pnpm test --run src/hooks/useTheme` | ❌ Wave 0 |
| POLI-02 | `?` key opens overlay; `Escape` closes it | unit (React) | `pnpm test --run src/components/KeyboardShortcutOverlay` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm test --run` (Vitest, fast) + `cargo test` for Rust units
- **Per wave merge:** Full suite + manual smoke test of packaged dev build
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `vitest.config.ts` — project root
- [ ] `src/test/setup.ts` — jsdom + @testing-library/react setup
- [ ] `src-tauri/tests/cli_detect.rs` — FOUND-01, FOUND-02 unit tests
- [ ] `src-tauri/tests/migrations.rs` — FOUND-04 migration tests
- [ ] `src/components/__tests__/Sidebar.test.tsx` — FOUND-05
- [ ] `src/components/__tests__/CliStatusBanner.test.tsx` — FOUND-03
- [ ] `src/components/__tests__/KeyboardShortcutOverlay.test.tsx` — POLI-02
- [ ] `src/hooks/__tests__/useTheme.test.ts` — POLI-01

---

## Open Questions

1. **fix-path-env crates.io vs git dependency**
   - What we know: The repo shows "No releases published" on GitHub; git dependency required.
   - What's unclear: Whether a crates.io version exists that wasn't found. Issue #16 noted Tauri 2.0.0-rc.0 compatibility concerns.
   - Recommendation: Use git dependency as documented. Verify the issue is resolved before Phase 1 execution by checking the issue tracker.

2. **tauri-specta exact version pinning**
   - What we know: The official docs showed `rc` version numbers in examples; the crate has stable releases but version pinning syntax varies across sources.
   - What's unclear: Exact `specta-typescript` companion crate version compatible with specta 2.x stable.
   - Recommendation: Run `cargo add tauri-specta --features javascript,typescript` and let Cargo resolve compatible versions; lock in Cargo.lock.

3. **React Router createHashRouter vs createBrowserRouter**
   - What we know: Hash routing is recommended for Tauri WebView; browser router requires a proper devServer configuration.
   - What's unclear: Whether Tauri 2's dev server (`pnpm tauri dev`) correctly handles client-side history routing out of the box.
   - Recommendation: Start with `createHashRouter`; URLs will be `tauri://localhost/#/settings` style. Acceptable for a desktop app with no deep-link sharing requirement.

---

## Sources

### Primary (HIGH confidence)
- https://v2.tauri.app/plugin/sql/ — Migration struct API, Cargo.toml setup, tauri.conf.json preload, TypeScript usage
- https://v2.tauri.app/plugin/store/ — Load/get/set API, LazyStore, Rust setup, permissions
- https://tailwindcss.com/docs/dark-mode — `@custom-variant dark` directive, React toggle pattern (v4)
- https://specta.dev/docs/tauri-specta/v2 — Command collection, TypeScript export, `#[specta::specta]` usage
- https://github.com/tauri-apps/fix-path-env-rs — Confirmed git-only dep, `fix_path_env::fix()` call pattern
- https://crates.io/crates/which — v7.0.0 confirmed, cross-platform CLI binary detection

### Secondary (MEDIUM confidence)
- https://v2.tauri.app/start/create-project/ — `pnpm create tauri-app` scaffold command
- WebSearch: Tailwind v4 dark mode with React — class-based toggle with `classList.toggle` + localStorage pattern; cross-verified with official Tailwind docs

### Tertiary (LOW confidence)
- WebSearch: React Router 7 + Tauri hash router recommendation — single source; verified indirectly via Tauri WebView custom protocol behavior

---

## Project Constraints (from CLAUDE.md)

| Directive | Constraint on Phase 1 |
|-----------|----------------------|
| Framework: Tauri 2.x | No Electron; no alternative desktop frameworks |
| Backend: Rust | All CLI detection, migrations, IPC commands in Rust |
| Frontend: React 18 + TypeScript + Tailwind CSS + Zustand | These only; no Vue, no Svelte, no Redux |
| Database: SQLite via rusqlite or tauri-plugin-sql | tauri-plugin-sql preferred (per CLAUDE.md stack) |
| Requires gh CLI; claude optional | Detection is required behavior, not optional |
| GSD Workflow Enforcement | All file changes go through GSD commands |

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions verified via npm registry and official Tauri docs
- Architecture: HIGH — patterns derived from official plugin docs and Tauri 2 conventions
- Pitfalls: HIGH — fix-path-env and capability pitfalls are well-documented in official Tauri resources; FOUC pattern is standard React knowledge
- Test framework: MEDIUM — Vitest is the obvious choice for Vite projects but not yet confirmed installed; Wave 0 must establish

**Research date:** 2026-03-28
**Valid until:** 2026-04-28 (Tauri 2.x releases frequently; verify plugin versions before execution)
