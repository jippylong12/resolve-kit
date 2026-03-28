# Phase 3: PTY Terminal - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Production-quality embedded PTY terminals run inside the app with multiple tabs, correct environment variables, proper resource cleanup, and high-throughput streaming via Tauri Channels. This is the core technical infrastructure that session logging (Phase 4) and focus mode (Phase 5) build on.

</domain>

<decisions>
## Implementation Decisions

### Terminal Tab UI
- Horizontal tab strip above terminal — browser-style, standard for terminal apps
- Tab content: shell name + truncated working directory
- New tab button: `+` icon at end of tab strip — universal convention
- Close tab behavior: `×` on each tab + confirmation dialog if process is still running

### Terminal Rendering
- Renderer: Canvas renderer (xterm.js default) — good balance of performance and compatibility
- Default shell: System default ($SHELL on macOS/Linux, PowerShell on Windows)
- Scrollback buffer: 5000 lines
- Font: 13px JetBrains Mono — matches UI-SPEC mono track

### Claude's Discretion
- Exact PTY spawn configuration and environment variable setup
- Tauri Channel event naming and protocol
- Terminal resize debouncing strategy
- Copy/paste keyboard shortcut mapping per platform
- Tab ID generation and lifecycle management

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src-tauri/src/lib.rs` — Tauri plugin registration pattern, specta builder
- `src-tauri/src/commands/` — command module pattern
- `src/stores/ui.store.ts` — Zustand store pattern
- `src/bindings.ts` — IPC command wrapper pattern
- shadcn components: dialog (for close confirmation), tooltip, button, separator

### Established Patterns
- tauri-specta for type-safe IPC
- Zustand for client state
- fix-path-env for PATH inheritance (already called in main.rs)
- Canvas-based rendering (no WebGL — avoids GPU leak pitfall from research)

### Integration Points
- `src-tauri/src/lib.rs` — register new PTY commands
- `src/bindings.ts` — add PTY command wrappers
- Layout route or future focus mode — mount terminal panel
- TERM env var must be set explicitly on PTY spawn (pitfall from research)
- Tauri Channels for PTY streaming (NOT emit — pitfall from research)

</code_context>

<specifics>
## Specific Ideas

- Use tauri-plugin-pty for PTY management (from stack research)
- Set TERM=xterm-256color explicitly on every CommandBuilder (pitfall from research)
- Use Tauri Channels API (not emit) for PTY output streaming (pitfall: emit crashes at high throughput)
- Call terminal.dispose() explicitly on tab close to prevent GPU memory leaks (pitfall from research)
- Kill PTY process on tab close — don't leave orphans
- @xterm/xterm v6 (scoped package — old xterm package is deprecated)
- @xterm/addon-fit for auto-resize
- @xterm/addon-web-links for clickable URLs

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
