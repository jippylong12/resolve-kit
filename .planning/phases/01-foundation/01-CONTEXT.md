# Phase 1: Foundation - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

The app launches as a Tauri 2.x desktop application, detects required CLIs (`gh` and `claude`), initializes a SQLite database with versioned migrations, and provides a navigable app shell with sidebar navigation, light/dark theming, and keyboard shortcuts. This phase delivers the skeleton that all subsequent phases build on.

</domain>

<decisions>
## Implementation Decisions

### App Shell & Navigation
- Collapsible icon+label sidebar on the left side — standard for desktop dev tools (VS Code, Linear pattern)
- Navigation items: Projects, Analytics, Notifications, Settings — the 4 main views from the spec
- Default view on launch: Projects dashboard — the primary workflow entry point
- Sidebar position: Left side — convention for developer tools

### Theming & Visual Identity
- Default theme: Dark — developer tools default dark
- Color accent: Amber/Orange (#F59E0B) — warm, uncommon in dev tools, distinctive identity
- Font for UI: Inter — standard for modern desktop apps
- Font for terminal/code: JetBrains Mono — ligatures, excellent readability

### CLI Detection & Onboarding
- Check CLIs on every app launch (fast PATH check)
- Missing `gh` behavior: Show banner with install link, disable GitHub features but allow app navigation
- CLI status display: Settings page with status indicators + toast on launch if issues detected
- Keyboard shortcut overlay: Modal overlay triggered by `?` key — matches Linear/GitHub pattern

### Claude's Discretion
- SQLite migration strategy and schema versioning approach
- Tauri plugin selection and configuration details
- Component library choices within the React/Tailwind stack
- Exact sidebar collapse/expand animation and breakpoint behavior

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- None — greenfield project, no existing code

### Established Patterns
- None yet — this phase establishes the foundational patterns for the entire app

### Integration Points
- Tauri 2.x entry point (src-tauri/src/main.rs)
- React app entry (src/main.tsx, src/App.tsx)
- Tauri IPC bridge for CLI detection commands
- SQLite via tauri-plugin-sql for persistent storage

</code_context>

<specifics>
## Specific Ideas

- Use fix-path-env-rs for PATH inheritance on macOS/Windows GUI launch (from pitfalls research)
- TERM env var must be set explicitly on CommandBuilder (from pitfalls research)
- Tailwind CSS v4 setup: first-party Vite plugin, no tailwind.config.js, just @import "tailwindcss"
- Use tauri-specta from project start for type-safe IPC (from stack research)

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
