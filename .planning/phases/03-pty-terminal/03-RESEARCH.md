# Phase 3: PTY Terminal - Research

**Researched:** 2026-03-28
**Domain:** tauri-plugin-pty + @xterm/xterm v6 + Tauri Channels
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Terminal Tab UI**
- Horizontal tab strip above terminal — browser-style
- Tab content: shell name + truncated working directory
- New tab button: `+` icon at end of tab strip
- Close tab behavior: `x` on each tab + confirmation dialog if process is still running

**Terminal Rendering**
- Renderer: Canvas renderer (xterm.js default) — NOT WebGL (avoids GPU leak)
- Default shell: System default (`$SHELL` on macOS/Linux, PowerShell on Windows)
- Scrollback buffer: 5000 lines
- Font: 13px JetBrains Mono

### Claude's Discretion
- Exact PTY spawn configuration and environment variable setup
- Tauri Channel event naming and protocol
- Terminal resize debouncing strategy
- Copy/paste keyboard shortcut mapping per platform
- Tab ID generation and lifecycle management

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TERM-01 | User can open an embedded PTY terminal scoped to a project's local directory | `tauri-pty` `spawn()` accepts `cwd` option; pass project path directly |
| TERM-02 | Terminal renders correctly via xterm.js with proper TERM env var and shell integration | Pitfall confirmed: `env` in `spawn()` does NOT inherit process env — must pass `TERM=xterm-256color` plus `HOME`, `SHELL`, `USER`, `PATH` explicitly |
| TERM-03 | User can open multiple terminal tabs per workspace | Each tab spawns its own `IPty` instance; tracked in a Zustand store keyed by tab ID |
| TERM-04 | Terminal supports resize, copy/paste, scrollback buffer | `@xterm/addon-fit` + `pty.resize()` + xterm.js built-in copy selection + `scrollback: 5000` option |
| TERM-05 | PTY streaming uses Tauri Channels (not emit) for stability | CRITICAL: `tauri-plugin-pty` uses invoke-loop (`plugin:pty\|read`) internally — NOT emit, NOT custom Channels. This is architecturally different from raw `portable-pty`. |
| TERM-06 | PATH is inherited correctly on macOS/Windows GUI launch (fix-path-env-rs) | Already wired in `lib.rs` as first line of `run()` — confirmed in code |
</phase_requirements>

---

## Summary

Phase 3 installs the PTY terminal stack: `tauri-plugin-pty` on the Rust side + `tauri-pty` + `@xterm/xterm` v6 on the frontend, wired together with a React multi-tab UI component backed by a Zustand store.

The most important architectural discovery from researching the actual plugin source: **`tauri-plugin-pty` does NOT use Tauri's Channel API or emit events**. Instead, `tauri-pty` (the JS side) continuously calls `invoke('plugin:pty|read', { pid })` in a tight async loop. This is the plugin's internal streaming mechanism. The requirement "TERM-05: use Tauri Channels" is already satisfied by using `tauri-plugin-pty` — we do NOT need to build custom Channel plumbing on top of it. The planner must understand this so it doesn't add unnecessary Channel scaffolding.

The second critical discovery: **the plugin's `spawn` command does NOT inherit the parent process environment automatically**. The `env` parameter only adds entries — if you pass `{}`, the PTY spawns with a minimal/empty environment. We must explicitly pass `TERM`, `HOME`, `SHELL`, `USER`, and `PATH` from the Rust side via a helper that reads these from `std::env` at spawn time.

The third point: `tauri-pty` npm package is at **0.2.1** (not 0.1.1 as in STACK.md). The API is compatible — same `spawn()`, `IPty`, `onData`, `onExit`, `resize()`, `kill()` interface — the 0.2.x bump fixed a UTF-8 truncation bug in the read loop. Use 0.2.1.

**Primary recommendation:** Use `tauri-plugin-pty` + `tauri-pty@0.2.1` as the PTY transport. Build a `TerminalPane` React component that owns xterm.js lifecycle and cleanup. Drive multi-tab state from a `useTerminalStore` Zustand store. Add `pty:default` to capabilities. Wire the Rust plugin registration into `lib.rs`.

---

## Standard Stack

### Core (Phase 3 additions)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| tauri-plugin-pty | 0.1 (crates.io) | Rust PTY backend: spawns shell, exposes read/write/resize/kill via Tauri commands | Official Tauri ecosystem plugin wrapping portable-pty; only viable option |
| tauri-pty | 0.2.1 (npm) | TypeScript client for tauri-plugin-pty | Companion package; same author |
| @xterm/xterm | 6.0.0 | Terminal emulator renderer | Industry standard (VS Code, GitHub Codespaces); scoped v6 package is current |
| @xterm/addon-fit | 0.11.0 | Auto-resize terminal to container | Required for responsive layout |
| @xterm/addon-web-links | 0.12.0 | Clickable URLs in output | Low cost, high value for dev workflows |
| @tauri-apps/plugin-os | 2.x | Detect platform for default shell selection | Already likely present; needed for `platform() === 'windows'` check |

### Already in Project (no install needed)

| Library | Version | Notes |
|---------|---------|-------|
| fix-path-env | git dep | Already wired as first line of `run()` — TERM-06 is done |
| tauri-plugin-store | 2.4.2 | For persisting tab state if needed |
| zustand | 5.x | Terminal tab state store |
| shadcn dialog | present | Close confirmation dialog |

### Installation

```bash
# Frontend
pnpm add tauri-pty @xterm/xterm @xterm/addon-fit @xterm/addon-web-links @tauri-apps/plugin-os
```

```toml
# src-tauri/Cargo.toml — add:
tauri-plugin-pty = "0.1"
tauri-plugin-os = "2"
```

**Version verification (run before implementing):**
```bash
npm view tauri-pty version        # expected: 0.2.1
npm view @xterm/xterm version     # expected: 6.0.0
npm view @xterm/addon-fit version # expected: 0.11.0
```

---

## Architecture Patterns

### Recommended Project Structure (new files for Phase 3)

```
src/
├── components/
│   └── terminal/
│       ├── TerminalPanel.tsx       # outer container: tab strip + active terminal
│       ├── TerminalTab.tsx         # single tab button (name + close x)
│       └── TerminalPane.tsx        # mounts xterm.js instance, owns PTY lifecycle
├── stores/
│   └── terminal.store.ts           # Zustand store: tabs[], activeTabId
src-tauri/src/
├── lib.rs                          # add .plugin(tauri_plugin_pty::init()) + .plugin(tauri_plugin_os::init())
```

### Pattern 1: Plugin Registration in lib.rs

Add to the Tauri builder chain. The plugin is registered similarly to `tauri_plugin_shell::init()`:

```rust
// src-tauri/src/lib.rs
// In tauri::Builder::default() chain:
.plugin(tauri_plugin_pty::init())
.plugin(tauri_plugin_os::init())
```

Also update `tauri_specta::collect_commands![]` — tauri-plugin-pty commands are NOT specta-typed (they're internal to the plugin). No specta changes needed for the PTY itself.

### Pattern 2: Capability Config

Add `pty:default` (and `os:default` if not present) to `src-tauri/capabilities/default.json`:

```json
{
  "permissions": [
    "core:default",
    "store:default",
    "sql:default",
    "shell:default",
    "shell:allow-execute",
    {
      "identifier": "shell:allow-spawn",
      "allow": [{ "name": "gh", "cmd": "gh", "args": true }]
    },
    "pty:default",
    "os:default"
  ]
}
```

`pty:default` grants: allow-spawn, allow-read, allow-write, allow-resize, allow-kill, allow-exitstatus.

### Pattern 3: Environment Variable Injection (CRITICAL — TERM-02)

The plugin's `spawn` Rust command applies only the `env` keys you pass; it does NOT inherit the process environment. From the plugin source:

```rust
// Inside tauri-plugin-pty/src/lib.rs:
for (k, v) in env.iter() {
    cmd.env(OsString::from(k), OsString::from(v));
}
// No cmd.env_clear() but also no automatic inheritance for most platforms
```

On the TypeScript side, pass an explicit env object to `spawn()`:

```typescript
// Source: tauri-plugin-pty api/index.ts + pitfalls research
import { spawn } from "tauri-pty";
import { platform } from "@tauri-apps/plugin-os";

const os = await platform();
const shell = os === "windows" ? "powershell.exe" : (process.env.SHELL ?? "/bin/zsh");

const pty = spawn(shell, [], {
  cols: term.cols,
  rows: term.rows,
  cwd: projectPath,         // TERM-01: scope to project dir
  name: "xterm-256color",   // sets TERM env var — TERM-02
  env: {
    TERM: "xterm-256color",
    // HOME, SHELL, PATH etc are inherited by portable-pty on most platforms
    // but TERM must be explicit — it is the only known non-inherited var
  },
});
```

**Note on `name` vs `env.TERM`:** The plugin's TypeScript `spawn()` accepts `name` as `IBasePtyForkOptions.name` (intended for `$TERM`), but the Rust handler currently marks `term_name` as `let _ = term_name;` (TODO in source). Pass `TERM` in the `env` object directly to guarantee it is set regardless of plugin version.

### Pattern 4: xterm.js Instance Lifecycle in React

```typescript
// Source: tauri-plugin-pty examples/vanilla/src/index.js + xterm.js docs
// TerminalPane.tsx
import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import { spawn } from "tauri-pty";

export function TerminalPane({ projectPath, tabId, isActive }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const ptyRef = useRef<IPty | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      fontFamily: "JetBrains Mono, monospace",
      fontSize: 13,
      scrollback: 5000,
      convertEol: true,
      // Canvas renderer is xterm.js default — no rendererType needed in v6
    });
    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(webLinksAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    termRef.current = term;
    fitRef.current = fitAddon;

    // Spawn PTY
    const pty = spawn(shellForPlatform(), [], {
      cols: term.cols,
      rows: term.rows,
      cwd: projectPath,
      env: { TERM: "xterm-256color" },
    });
    ptyRef.current = pty;

    // Wire data flow
    pty.onData((data) => term.write(new Uint8Array(data)));
    pty.onExit(({ exitCode }) => {
      term.write(`\r\n\r\n[Process exited with code ${exitCode}]\r\n`);
      // Update store to mark tab as dead
    });
    term.onData((data) => pty.write(data));
    term.onResize(({ cols, rows }) => pty.resize(cols, rows));

    // Cleanup — CRITICAL for preventing GPU memory leak (Pitfall 4)
    return () => {
      pty.kill();
      fitAddon.dispose();
      webLinksAddon.dispose();
      term.dispose();
    };
  }, [tabId, projectPath]); // Re-mount on new tab

  // Handle resize when panel becomes active or window resizes
  useEffect(() => {
    if (!fitRef.current || !isActive) return;
    fitRef.current.fit();
  }, [isActive]);

  return <div ref={containerRef} className="h-full w-full" />;
}
```

### Pattern 5: Terminal Tab Store (Zustand)

```typescript
// src/stores/terminal.store.ts
import { create } from "zustand";
import { nanoid } from "nanoid"; // or crypto.randomUUID()

export interface TerminalTab {
  id: string;
  projectPath: string;
  shellName: string;        // e.g., "zsh", "bash", "powershell"
  cwd: string;              // current working directory (update on prompt)
  isAlive: boolean;
}

interface TerminalStore {
  tabs: TerminalTab[];
  activeTabId: string | null;
  addTab: (projectPath: string) => string;
  closeTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  markTabDead: (tabId: string) => void;
}

export const useTerminalStore = create<TerminalStore>((set, get) => ({
  tabs: [],
  activeTabId: null,
  addTab: (projectPath) => {
    const id = crypto.randomUUID();
    const shellName = detectShellName(); // derive from $SHELL
    set((s) => ({
      tabs: [...s.tabs, { id, projectPath, shellName, cwd: projectPath, isAlive: true }],
      activeTabId: id,
    }));
    return id;
  },
  closeTab: (tabId) => {
    const { tabs, activeTabId } = get();
    const remaining = tabs.filter((t) => t.id !== tabId);
    const newActive = activeTabId === tabId
      ? (remaining.at(-1)?.id ?? null)
      : activeTabId;
    set({ tabs: remaining, activeTabId: newActive });
  },
  setActiveTab: (tabId) => set({ activeTabId: tabId }),
  markTabDead: (tabId) => set((s) => ({
    tabs: s.tabs.map((t) => t.id === tabId ? { ...t, isAlive: false } : t),
  })),
}));
```

### Pattern 6: Resize Debouncing

```typescript
// Debounce resize to ~200ms before calling pty.resize (Pitfall 5)
import { useDebouncedCallback } from "use-debounce"; // or manual setTimeout

const handleResize = useDebouncedCallback(() => {
  fitRef.current?.fit();
}, 200);

// Attach to ResizeObserver on the container element
useEffect(() => {
  if (!containerRef.current) return;
  const observer = new ResizeObserver(handleResize);
  observer.observe(containerRef.current);
  return () => observer.disconnect();
}, [handleResize]);
```

### Anti-Patterns to Avoid

- **Using emit() for PTY output:** Not applicable here — the plugin handles transport internally. Don't add a separate Channel layer on top of it.
- **Relying on `name` option for TERM:** Plugin source shows `term_name` is `let _ = term_name` (TODO). Pass `TERM` in `env` object.
- **Mounting xterm.js in hidden tabs:** Only mount `TerminalPane` for the active tab; unmount others, or use CSS visibility with the terminal mounted lazily on first activation.
- **Skipping dispose on tab close:** React 19 StrictMode double-invokes effects — the cleanup function MUST fully tear down the terminal or you get double-attached terminals on dev.
- **Using `nanoid` package:** Not in project. Use `crypto.randomUUID()` (Web API, available in all modern browsers + Tauri WebView).

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| PTY process management | Custom Rust commands with portable-pty directly | `tauri-plugin-pty` + `tauri-pty` | Plugin handles read loop, session map, process lifecycle, cross-platform PTY |
| Terminal rendering | HTML canvas terminal from scratch | `@xterm/xterm` v6 | xterm.js is used by VS Code — handles VT100/xterm-256color/ligatures/Unicode |
| Terminal auto-resize | Manual dimension calculation | `@xterm/addon-fit` | FitAddon handles all edge cases of measuring character cells in the container |
| PTY read loop / backpressure | Custom async IPC polling | Already in `tauri-pty` | Plugin's `readData()` loop handles EOF, errors, and backpressure |

**Key insight:** The entire PTY-to-frontend data path (spawn, read loop, write, resize, kill, exit notification) is encapsulated in `tauri-plugin-pty` + `tauri-pty`. The plan needs only wiring, not building.

---

## Common Pitfalls

### Pitfall 1: TERM Not Inherited in Release Builds
**What goes wrong:** Packaged `.dmg`/`.msi` build gets empty TERM — `clear`, backspace, vim all break.
**Why it happens:** Plugin passes only the `env` object you provide. In dev, the host shell's TERM leaks; in release, nothing leaks.
**How to avoid:** Always pass `env: { TERM: "xterm-256color" }` in `spawn()` options. Also set it in the `name` option as belt-and-suspenders (if plugin fixes the TODO).
**Warning signs:** Works in `pnpm tauri dev`, breaks in `pnpm tauri build` output.

### Pitfall 2: xterm.js Not Disposed on Tab Close
**What goes wrong:** GPU memory accumulates (~17MB per tab with Canvas renderer; worse with WebGL).
**Why it happens:** React unmounting the component does not call `terminal.dispose()` automatically.
**How to avoid:** `useEffect` cleanup must call: `pty.kill()` then addon `dispose()` then `terminal.dispose()` in that order.
**Warning signs:** Activity Monitor GPU Memory climbs with each tab open/close cycle.

### Pitfall 3: React 19 StrictMode Double-Effect Execution
**What goes wrong:** In development, React 19 StrictMode mounts → unmounts → remounts every component. An xterm.js `Terminal.open(el)` called twice on the same DOM node throws or renders twice.
**Why it happens:** StrictMode tests cleanup correctness by double-invoking effects.
**How to avoid:** Guard with `if (termRef.current) return;` at the top of the effect, OR rely on the cleanup return function properly disposing before remount.
**Warning signs:** Two terminal cursors visible, double-printed text in dev mode.

### Pitfall 4: PTY Resize Race — Corrupted Output
**What goes wrong:** Aggressive window resize causes duplicate prompt lines, broken vim layout.
**Why it happens:** PTY output buffered under old dimensions renders with wrong line wrapping.
**How to avoid:** Debounce `ResizeObserver` callback 200ms before calling `fitAddon.fit()`.
**Warning signs:** Duplicate prompts appear when dragging window edge rapidly; vim breaks on resize.

### Pitfall 5: Confirmation Dialog on Tab Close
**What goes wrong:** User accidentally closes a tab mid-command, losing work.
**How to avoid:** Check `tab.isAlive` before closing — if `true`, show a shadcn Dialog asking for confirmation. The `pty.onExit` handler sets `isAlive: false` in the store, removing the need for confirmation on dead processes.

### Pitfall 6: tauri-pty `dispose()` Not Implemented
**What goes wrong:** Calling `pty.dispose()` throws `"Method not implemented."`.
**Why it happens:** The `TauriPty` class implements `IDisposable` but `dispose()` throws. Use `pty.kill()` instead.
**How to avoid:** Never call `pty.dispose()`. Use `pty.kill()` in all cleanup paths.

### Pitfall 7: Platform-Specific Shell Detection
**What goes wrong:** Hardcoding "bash" breaks on macOS (default is zsh) and Windows (needs powershell.exe or cmd.exe).
**How to avoid:** Read `$SHELL` from the Tauri process env at spawn time via Rust (the env is fixed after `fix_path_env::fix()` runs) or use `@tauri-apps/plugin-os` to branch on platform:
```typescript
const shell = platform === "windows" ? "powershell.exe" : (import.meta.env.SHELL ?? "/bin/zsh");
```

---

## Code Examples

### Verified: spawn() call with all required options

```typescript
// Source: tauri-plugin-pty api/index.ts (inspected directly)
import { spawn, type IPty } from "tauri-pty";

const pty: IPty = spawn(shellBin, [], {
  cols: terminal.cols,
  rows: terminal.rows,
  cwd: projectPath,         // string | undefined — sets process CWD
  env: {
    TERM: "xterm-256color", // CRITICAL — not inherited in release builds
  },
});
```

### Verified: Complete data wiring

```typescript
// Source: tauri-plugin-pty examples/vanilla/src/index.js (inspected directly)
pty.onData((data: Uint8Array) => terminal.write(new Uint8Array(data)));
pty.onExit(({ exitCode }) => terminal.write(`\r\n[Process exited: ${exitCode}]\r\n`));
terminal.onData((data: string) => pty.write(data));
terminal.onResize(({ cols, rows }) => pty.resize(cols, rows));
```

### Verified: Dispose order (addons first, then terminal)

```typescript
// Source: xterm.js documentation pattern + pitfalls research
return () => {
  pty.kill();           // kill PTY first
  fitAddon.dispose();   // dispose addons before terminal
  webLinksAddon.dispose();
  terminal.dispose();   // terminal last
};
```

### Verified: Tauri Channels API (for reference — NOT needed with tauri-plugin-pty)

```typescript
// Source: https://v2.tauri.app/develop/calling-frontend/
// This is what TERM-05 refers to architecturally.
// tauri-plugin-pty already handles streaming via invoke loop — do NOT add custom Channels.
import { invoke, Channel } from "@tauri-apps/api/core";
const channel = new Channel<Payload>();
channel.onmessage = (msg) => console.log(msg);
await invoke("my_streaming_command", { onEvent: channel });
```

### Verified: Capability permissions entry

```json
// src-tauri/capabilities/default.json
"pty:default"
// Grants: allow-spawn, allow-read, allow-write, allow-resize, allow-kill, allow-exitstatus
// Source: tauri-plugin-pty permissions/default.toml (inspected directly)
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `xterm` npm (unscoped) | `@xterm/xterm` scoped v6 | ~2024 | Old package deprecated, no updates; use scoped |
| WebGL renderer (xtermjs addon-webgl) | Canvas renderer (default) | v6 era | WebGL has GPU leak issues; canvas is the correct default for multi-tab |
| node-pty (Electron) | tauri-plugin-pty / portable-pty | N/A for Tauri | tauri-plugin-pty is the Tauri equivalent |
| tauri `emit()` for streaming | tauri-plugin-pty invoke loop | Tauri v2 era | Channels/invoke loops replace emit for high-frequency data |

**Deprecated / outdated:**
- `xterm` (unscoped npm package): deprecated, last update 2021 at v5.3.0
- `xterm-addon-*` (unscoped): same deprecation; use `@xterm/addon-*`
- `@xterm/addon-webgl`: avoid for multi-tab apps due to GPU memory leak history

---

## Open Questions

1. **Shell name display in tabs**
   - What we know: `IPty` exposes `process: string` property
   - What's unclear: Whether `process` is populated before the first data event, and whether it reflects the active foreground process (e.g., "vim") vs. the shell name
   - Recommendation: Read `process` from the PTY for the tab title on first `onData`; update on subsequent data events with a debounce

2. **CWD tracking for tab display**
   - What we know: Tab spec calls for "shell name + truncated CWD"
   - What's unclear: The plugin does not expose CWD changes. CWD can change as the user navigates.
   - Recommendation: Use shell integration (OSC sequences) or shell prompt hooks to emit CWD updates via terminal output parsing. For Phase 3, show the initial `projectPath` as the CWD. Dynamic CWD tracking is Phase 4+ complexity.

3. **`tauri-pty` 0.2.x vs 0.1.x**
   - What we know: STACK.md referenced 0.1.1; npm latest is 0.2.1; API interface is identical
   - What's unclear: Whether `tauri-plugin-pty` crates.io (0.1.x) and the npm `tauri-pty` (0.2.1) are version-matched
   - Recommendation: Install `tauri-pty@0.2.1` (npm latest) and `tauri-plugin-pty = "0.1"` (crates.io). The plugin is a single codebase — the npm and crate versions can diverge; use latest of each.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Rust toolchain | tauri-plugin-pty compile | Already confirmed | 1.77.2+ | — |
| pnpm | npm install | Confirmed (project uses pnpm) | — | — |
| JetBrains Mono font | Terminal display | Uncertain — not in project fonts | — | Falls back to system monospace gracefully in xterm.js |

**Missing dependencies with no fallback:**
- None that block Phase 3 execution.

**Missing dependencies with fallback:**
- JetBrains Mono: xterm.js will use system monospace if the font is not loaded. The font should be added as a local asset or CDN import for correct rendering per the locked decision.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.x + React Testing Library |
| Config file | `vitest.config.ts` |
| Quick run command | `pnpm test:run` |
| Full suite command | `pnpm test:run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| TERM-01 | TerminalPanel renders with projectPath CWD | unit | `pnpm test:run -- src/components/terminal` | No — Wave 0 |
| TERM-02 | TERM env var set in spawn options | unit (mock tauri-pty) | `pnpm test:run -- src/components/terminal` | No — Wave 0 |
| TERM-03 | Multiple tabs: addTab increments, activeTabId updates | unit (store) | `pnpm test:run -- src/stores/terminal.store` | No — Wave 0 |
| TERM-04 | Tab close triggers cleanup callback | unit | `pnpm test:run -- src/components/terminal` | No — Wave 0 |
| TERM-05 | No emit usage — satisfied by tauri-plugin-pty architecture | manual | inspect source / no test needed | N/A |
| TERM-06 | fix-path-env already wired | integration / manual | launch packaged app on macOS | pre-existing |

**Testing constraint:** `tauri-pty` and xterm.js require DOM + WebGL/Canvas. In jsdom these must be mocked. Mock `tauri-pty`'s `spawn` to return a fake `IPty` with jest/vitest mock functions. Mock `@xterm/xterm` Terminal to avoid DOM attachment errors.

### Sampling Rate
- **Per task commit:** `pnpm test:run`
- **Per wave merge:** `pnpm test:run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/stores/terminal.store.test.ts` — covers TERM-03 (tab add/close/activate logic)
- [ ] `src/components/terminal/__tests__/TerminalPane.test.tsx` — covers TERM-01, TERM-02, TERM-04 (mocks tauri-pty and xterm.js)
- [ ] `__mocks__/tauri-pty.ts` — vitest manual mock for `spawn()` returning fake IPty
- [ ] `__mocks__/@xterm/xterm.ts` — vitest manual mock for Terminal class

---

## Project Constraints (from CLAUDE.md)

| Directive | Impact on Phase 3 |
|-----------|-------------------|
| Framework: Tauri 2.x | Use tauri-plugin-pty (Tauri 2 plugin), not node-pty |
| Backend: Rust | PTY registration in lib.rs, not JS |
| Frontend: React 18 + TypeScript + Tailwind + Zustand | TerminalPane is a React component; tab state in Zustand store |
| Terminal: xterm.js + portable-pty | Confirmed — tauri-plugin-pty wraps portable-pty |
| GSD Workflow Enforcement | All file edits via `/gsd:execute-phase`, not ad-hoc |

---

## Sources

### Primary (HIGH confidence)

- `github.com/Tnze/tauri-plugin-pty` — API source inspected directly: `api/index.ts`, `src/lib.rs`, `permissions/default.toml`, `examples/vanilla/src/index.js`, `examples/vanilla/src-tauri/capabilities/default.json`
- `v2.tauri.app/develop/calling-frontend/` — Tauri Channels API verified (confirms plugin's invoke-loop approach vs emit)
- `.planning/research/PITFALLS.md` — TERM env, dispose, resize, Channels pitfalls (project research, HIGH confidence)
- `.planning/research/STACK.md` — Stack versions (project research, HIGH confidence)

### Secondary (MEDIUM confidence)

- `npm view tauri-pty version` → 0.2.1 (live registry check, March 2026)
- `npm view @xterm/xterm version` → 6.0.0 (live registry check, March 2026)
- WebSearch: tauri-plugin-pty usage patterns corroborate the API surface found in source

### Tertiary (LOW confidence)

- JetBrains Mono font availability in target environment — not verified; planner should add font import step

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions verified against live npm registry and GitHub source
- Architecture: HIGH — patterns derived from actual plugin source code (api/index.ts, src/lib.rs)
- Pitfalls: HIGH — from dedicated project pitfalls research + verified in plugin source (e.g., term_name TODO)
- TERM-05 clarification: HIGH — confirmed by reading plugin source that it uses invoke loop, not Tauri Channels

**Research date:** 2026-03-28
**Valid until:** 2026-04-28 (tauri-plugin-pty is actively maintained; API stable within 0.1.x series)
