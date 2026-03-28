# Pitfalls Research

**Domain:** Tauri 2.x desktop app with embedded PTY terminals and GitHub integration
**Researched:** 2026-03-28
**Confidence:** HIGH (most pitfalls verified against official docs, GitHub issues, or known bugs)

---

## Critical Pitfalls

### Pitfall 1: TERM Environment Variable Not Set in Release Builds

**What goes wrong:**
In `tauri dev`, the PTY inherits a rich environment from the shell that launched the dev process. In a release build (packaged `.dmg`, `.msi`, `.AppImage`), the app launches without a terminal parent — so `TERM` is not set. This causes `clear` to stop working, backspace to behave incorrectly, and many TUI programs to misbehave or refuse to start.

**Why it happens:**
`portable-pty` spawns the child process, but it doesn't inject a `TERM` value by default. In dev the host shell's `TERM=xterm-256color` leaks through. In release it's unset.

**How to avoid:**
When constructing the `CommandBuilder` for the PTY, always explicitly set `TERM`:
```rust
let mut cmd = portable_pty::CommandBuilder::new(&shell);
cmd.env("TERM", "xterm-256color");
```
Do this unconditionally — don't rely on inheritance.

**Warning signs:**
- `clear` command does nothing in packaged app
- Backspace deletes characters but doesn't erase them visually
- vim/nano refuse to open
- Works fine in `tauri dev`, breaks in `tauri build`

**Phase to address:** PTY/terminal implementation phase (before any beta release)

---

### Pitfall 2: PATH Not Inherited by GUI Apps on macOS/Windows

**What goes wrong:**
Tools like `gh` and `claude` are installed in paths (`/usr/local/bin`, `~/.local/bin`, Homebrew paths) that are only available in interactive shell sessions. When Tauri launches as a GUI app (double-clicked or via Finder/Explorer), it gets the system PATH, not the user's shell-configured PATH. Commands that work in `tauri dev` fail with "not found" in packaged builds.

**Why it happens:**
On macOS, `.zshrc`/`.bashrc` are only sourced for interactive terminals. GUI apps launched from the OS receive a minimal `/etc/paths` PATH. The Tauri team published `fix-path-env-rs` specifically for this issue.

**How to avoid:**
Call `fix_path_env::fix()` as the **first line** of `main()` before any other initialization:
```rust
fn main() {
    fix_path_env::fix().ok(); // must be first
    tauri::Builder::default()...
}
```
Add `fix-path-env` to `Cargo.toml`. Also: when spawning the PTY shell, explicitly source `~/.profile` or detect tool locations at startup and store them.

**Warning signs:**
- `gh auth status` works in dev, returns "command not found" in packaged app
- PATH-dependent features work when launched from a terminal (`open MyApp.app`) but fail when double-clicked
- Tools installed via Homebrew (especially on Apple Silicon at `/opt/homebrew/bin`) not found

**Phase to address:** Phase 1 / CLI detection feature — build a PATH-verification + guidance flow early

---

### Pitfall 3: High-Frequency PTY Output Crashes or Freezes the App

**What goes wrong:**
Terminal programs (compilers, test runners, `npm install`) emit hundreds or thousands of output lines per second. Forwarding each chunk as a Tauri event via `emit()` at that rate causes the event queue to back up, the WebView to freeze, and in some cases the app to crash (documented bug: `tauri-apps/tauri#8177`).

**Why it happens:**
Tauri's general-purpose event system evaluates JavaScript directly and serializes every payload to JSON. It is not designed for streaming data at PTY throughput rates.

**How to avoid:**
Use **Tauri Channels** (`tauri::ipc::Channel`) instead of `emit()` for PTY output. Channels are the mechanism Tauri uses internally for child process output and download progress — they are purpose-built for high-frequency ordered data delivery. Also implement write batching: accumulate ~16ms of PTY output chunks on the Rust side before sending, reducing IPC round trips dramatically.

**Warning signs:**
- App slows down or becomes unresponsive during `cargo build` or `npm install` in the terminal
- Memory usage climbs during long-running commands
- Console errors about dropped events or IPC backpressure
- Freezes disappear if you close the terminal tab

**Phase to address:** PTY/terminal implementation phase — use Channels from day one, not as a later optimization

---

### Pitfall 4: xterm.js Terminal Instances Not Properly Disposed

**What goes wrong:**
When users close terminal tabs, the xterm.js `Terminal` instance and its WebGL renderer are not fully garbage collected unless `terminal.dispose()` is explicitly called. GPU memory accumulates: ~17MB per idle terminal with the WebGL renderer. After opening and closing a few dozen tabs in a long session, the app gets noticeably sluggish.

**Why it happens:**
WebGL contexts hold references outside the JavaScript heap — the GC can't release GPU memory automatically. The xterm.js WebGL addon had documented memory leaks (issues #3889, fixed in recent versions) and a race condition during disposal (#5181). Developers assume closing the React component is sufficient.

**How to avoid:**
Always call `terminal.dispose()` (and dispose all addons first: `webglAddon.dispose()`, `fitAddon.dispose()`) in the React component's `useEffect` cleanup or `componentWillUnmount`. Also kill the corresponding PTY process on the Rust side via a Tauri command when the tab closes — zombie PTY processes continue consuming memory.

**Warning signs:**
- GPU memory in Activity Monitor/Task Manager keeps climbing across a session
- Chrome DevTools heap snapshots show xterm Terminal objects that should be gone
- Performance degrades after opening/closing many terminal tabs

**Phase to address:** PTY/terminal implementation phase — write cleanup code alongside creation code

---

### Pitfall 5: PTY Resize Race Conditions Cause Corrupted Output

**What goes wrong:**
When the user resizes the window or panel, the xterm.js `FitAddon` reports new dimensions to the frontend, which calls a Tauri command to resize the PTY. If the PTY process has buffered output under the old dimensions, that output renders with the wrong line wrapping, producing duplicate prompt lines, garbled text, or misaligned TUI layouts (vim, htop, etc.).

**Why it happens:**
PTY resize is asynchronous across the IPC bridge. The shell may already be writing output that assumes the old width. On Windows, ConPTY has additional behavior where it synthesizes full-screen repaints on certain resize events, making this worse.

**How to avoid:**
Debounce resize events with a ~200ms delay before sending to the Rust backend. Clear the xterm.js terminal buffer after resize if the shell supports it. Test vim and htop resize behavior explicitly on all three platforms.

**Warning signs:**
- Duplicate prompt lines appear when resizing
- vim's layout breaks on window resize
- Worse on Windows than macOS/Linux

**Phase to address:** PTY/terminal implementation phase — add debounce before first demo

---

### Pitfall 6: Windows Spawns a Visible cmd.exe Console Window

**What goes wrong:**
On Windows, using `portable-pty` causes a `cmd.exe` console window to briefly flash or remain open alongside the app, even though ResolveKit has its own embedded terminal UI.

**Why it happens:**
Windows GUI apps that spawn processes can trigger a new console window unless the process creation flags explicitly suppress it. `portable-pty` uses `EXTENDED_STARTUPINFO_PRESENT` to prevent this, but the behavior depends on how the parent process was compiled (requires `#![windows_subsystem = "windows"]` in `main.rs`).

**How to avoid:**
Ensure `src-tauri/src/main.rs` includes `#![windows_subsystem = "windows"]` at the top. Verify behavior in a fresh Windows VM — not just in dev mode. This is the specific scenario documented in `wezterm/wezterm#6946`.

**Warning signs:**
- A black console window flashes on Windows at startup or when spawning a terminal
- Issue only manifests in the packaged `.msi` build, not during `tauri dev`

**Phase to address:** Windows packaging/distribution phase — verify before publishing `.msi`

---

### Pitfall 7: gh CLI Stdout/Stderr Confusion Breaks Parsing

**What goes wrong:**
Some `gh` commands write status/diagnostic output to `stderr` even on success (e.g., `gh auth status`). If the app captures only `stdout` and checks for errors by looking for any `stderr` output, it will incorrectly treat successful operations as failures. Conversely, parsing human-formatted output (without `--json`) breaks across `gh` versions.

**Why it happens:**
The `gh` CLI was designed for interactive use first. Some commands have inconsistent stream routing (`gh auth status` success goes to stderr — documented issue `cli/cli#7447`). Human output format is not guaranteed stable across versions.

**How to avoid:**
Always use `--json <fields>` flag for any `gh` command that supports it. For commands that don't support `--json` (like `gh auth status`), check exit code rather than parsing output. Never parse human-formatted `gh` output. Treat non-zero exit code as the sole error signal, and stdout as data only when `--json` was specified.

**Warning signs:**
- Auth detection breaks for some users but works for others
- Output parsing works in dev but breaks after `gh` updates
- "not logged in" errors despite user being authenticated

**Phase to address:** GitHub integration phase — establish parsing contract before building any feature on top of it

---

### Pitfall 8: GitHub GraphQL Rate Limiting Not Accounted For

**What goes wrong:**
The app fetches issues, comments, and PR data for potentially many repos. Without careful query design and caching, the user's 5,000 points/hour GraphQL budget depletes quickly (especially on initial sync of large repos), causing all GitHub features to stop working for up to an hour.

**Why it happens:**
GraphQL queries are billed by complexity (nodes returned), not by request count. Fetching 100 issues with their comments and labels in a single query can cost hundreds of points. Apps that re-fetch on every focus or navigation event burn through the budget fast.

**How to avoid:**
- Cache responses in SQLite with a timestamp; only re-fetch if older than a configurable threshold (default: 5 minutes for issue lists, 1 minute for active issue detail)
- Always check `rateLimit { remaining resetAt }` in every GraphQL query
- Implement exponential backoff with jitter when receiving 429 responses
- Use `gh api graphql` for authenticated requests so the rate limit is tied to the user's personal token (5k/hr), not a shared app token
- Show remaining rate limit in the UI as a debug indicator during development

**Warning signs:**
- GitHub features stop working after extended use of the app
- Users with many repos hit limits sooner than users with few repos
- No rate limit display in dev mode makes this invisible until it's a user complaint

**Phase to address:** GitHub data fetching phase — build rate limit awareness into the first API call, not later

---

### Pitfall 9: Session Logs Grow Unbounded in SQLite

**What goes wrong:**
Terminal I/O is chatty. A developer running `cargo build` or `npm ci` generates megabytes of output per session. If every byte of PTY output is written directly to SQLite as it arrives, the database grows rapidly and query performance degrades. Users with months of sessions could see a 10GB+ database.

**Why it happens:**
The feature requirement ("capture all terminal I/O") sounds like a simple INSERT loop, so developers implement it that way without considering volume. SQLite is fast but not designed for append-heavy streaming writes at PTY throughput.

**How to avoid:**
- Buffer PTY output in memory (e.g., in a `Vec<u8>` in the Rust command handler) and flush to SQLite in batches every ~5 seconds or on session end, not on every chunk
- Store raw terminal bytes as compressed BLOB (zstd or lz4) — terminal output typically compresses 10:1
- Implement retention policy: auto-delete raw logs older than N days (configurable), keep session metadata forever
- Enable SQLite WAL mode from day one for the concurrent read/write pattern (session logger writing, history viewer reading)

**Warning signs:**
- Database file grows at >1MB/min during active terminal use
- Session history queries become slow after a few weeks of use
- `PRAGMA page_count` shows millions of pages in the SQLite database

**Phase to address:** Session logging phase — design storage format before writing the first log byte

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Use `emit()` for PTY output instead of Channels | Simpler code | App freezes/crashes under heavy terminal load | Never — use Channels from day one |
| Skip `terminal.dispose()` on tab close | Faster UI code | GPU memory leak, performance degradation | Never |
| Parse `gh` human output without `--json` | No version pinning | Breaks across `gh` updates silently | Never |
| Write every PTY chunk directly to SQLite | Simple logging loop | Database bloat, write contention, slow history queries | Never for raw I/O; acceptable for metadata only |
| Skip TERM env var setting, rely on inheritance | Works in dev | Broken backspace/clear in all packaged builds | Never |
| Skip `fix-path-env` for initial prototype | Less boilerplate | CLI detection fails for all packaged macOS/Windows users | Only for Linux-only dev testing |
| No rate limit handling on GitHub API calls | Faster feature dev | App stops working for power users after 1 hour | Never — add on first API call |
| Single SQLite connection without WAL | Simpler setup | Deadlocks when session logger and UI query simultaneously | Only for read-only prototyping |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| `gh` CLI auth detection | Check stderr for "Logged in as" string | Run `gh auth status`, check exit code only (0 = authenticated) |
| `gh` CLI JSON output | Use `--json` without specifying fields | Always specify fields: `gh issue list --json number,title,state,labels` |
| `gh` CLI auth status | Assume stdout contains auth info | `gh auth status` success output goes to stderr (known issue) |
| GitHub GraphQL | Fetch all data on app focus | Cache in SQLite, check `updatedAt` cursor before re-fetching |
| GitHub GraphQL pagination | Fetch all pages upfront | Lazy-load with `after` cursor; show partial data immediately |
| portable-pty environment | Rely on inherited environment | Explicitly set `TERM`, `HOME`, `SHELL`, `USER` on every `CommandBuilder` |
| xterm.js fit addon | Call `fitAddon.fit()` on every render | Debounce resize observer; call fit only after stable dimensions |
| Tauri IPC binary data | Return `Vec<u8>` from Tauri command | Use Tauri's RAW response or encode as base64; raw Vec gets JSON-serialized inefficiently |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Emit-per-PTY-chunk | UI freeze during builds; potential app crash | Use Tauri Channels; batch chunks ~16ms | First time user runs `cargo build` |
| Unbatched SQLite session writes | High CPU from SQLite WAL checkpointing; slow history queries | Buffer in memory, flush every 5s | After first week of daily use |
| xterm.js scrollback unlimited | Each terminal tab consumes 34MB+ RAM for 5000 lines | Set `scrollback: 1000` (configurable), default to 500 | After ~10 open terminal tabs |
| GitHub API re-fetch on focus | Rate limit hit after normal usage; UI feels slow | Cache with TTL in SQLite; only poll changes | When user has 5+ repos with active issues |
| Full issue list re-render in React | Visible lag when switching projects | Virtualize issue list (react-window/tanstack-virtual) | Lists with 100+ issues |
| WebGL renderer on multiple tabs | GPU memory exhaustion | Dispose addons on tab close; consider canvas renderer for background tabs | After 10+ tab open/close cycles |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Overly broad Tauri capability (e.g., `fs:allow-read-dir` on `/`) | Malicious web content in WebView could read arbitrary files | Scope `fs` permissions to project directories only in `capabilities/*.json` |
| Logging PTY output to SQLite without scrubbing | Passwords typed in terminal (e.g., `sudo` prompt) stored in plaintext | Add a pattern scrubber for common secret patterns (passwords, tokens) before writing to DB; document the limitation clearly |
| Passing user-supplied repo URLs directly to shell commands | Command injection if URL contains shell metacharacters | Use `gh api` / `gh repo clone` with structured arguments, never string interpolation |
| Storing GitHub token extracted from `gh auth token` output | Token in SQLite plaintext; leaked if database is exfiltrated | Never store the token — invoke `gh` for every API action and let it manage auth |
| No validation on IPC command parameters | Frontend (compromised) could invoke Rust commands with arbitrary paths | Validate all path parameters in Rust command handlers; reject paths outside allowed scope |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Showing raw "command not found" errors when `gh`/`claude` missing | Confusing first-run experience; user doesn't know what to do | Proactive CLI detection at startup with guided installation instructions and links |
| Terminal tab with no visual indicator that the process has exited | User types into a dead shell; confused why nothing responds | Listen for PTY child exit event; show "[Process exited with code N]" in terminal and dim the tab |
| No feedback during initial GitHub issue sync for large repos | User sees blank issue list, thinks app is broken | Show sync progress (page X of Y), display issues as they arrive (streaming pagination) |
| Session log storage silently filling disk | User discovers 10GB database after weeks of use | Show database size in settings; prompt for retention cleanup when size exceeds threshold |
| Focus mode layout state not persisted | User has to resize panels on every session | Persist split-pane ratios to SQLite per-project |
| Rate limit hit with no user-visible explanation | GitHub features silently stop working | Show rate limit status and reset time prominently when approaching limit |
| Terminal font not matching user's system monospace preference | Terminal looks "wrong" compared to other tools | Default to system monospace font detected at startup; allow override in settings |

---

## "Looks Done But Isn't" Checklist

- [ ] **PTY terminal:** Works in `tauri dev` but broken `clear`/backspace in packaged build — verify `TERM` is set explicitly
- [ ] **CLI detection:** Works when launched from terminal; fails when double-clicked on macOS/Windows — verify `fix-path-env` is called
- [ ] **Terminal tab close:** No obvious errors but GPU memory never released — verify `terminal.dispose()` + PTY process kill is called
- [ ] **GitHub auth:** `gh auth status` exit code checked, not stderr string parsing — verify against a logged-out user
- [ ] **Session logging:** Works for short sessions but DB grows unbounded in extended use — verify compression + retention is in place before calling feature complete
- [ ] **Issue list:** Renders fine at 20 issues; laggy at 200 — verify virtualization before shipping
- [ ] **Rate limiting:** Works in dev with personal account; breaks for users with many active repos — verify rate limit check in every GraphQL call
- [ ] **Windows console window:** No visible flash in dev mode; flash present in `.msi` build — verify `#![windows_subsystem = "windows"]` in release target
- [ ] **Terminal resize:** Looks fine with small windows; corrupts vim layout on aggressive resize — verify debounce + test with TUI programs
- [ ] **SQLite WAL mode:** No deadlocks with single connection; deadlocks when session logging + UI queries run concurrently — verify WAL pragma is set on every connection

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| TERM not set discovered post-ship | LOW | Patch release: add `cmd.env("TERM", "xterm-256color")` to PTY builder |
| PATH not inherited discovered post-ship | LOW | Patch release: add `fix-path-env` crate, call in main() |
| PTY output via emit() causing crashes | MEDIUM | Refactor PTY streaming to use Channels; requires updating Rust handler + frontend listener contract |
| Terminal dispose leak discovered | LOW | Add dispose calls to React tab close handler + Rust PTY kill command |
| Session logs bloated existing databases | MEDIUM | Migration: add compression on write for new sessions; add background job to compress/prune old raw logs |
| Rate limit burned without caching | MEDIUM | Add SQLite caching layer with TTL; requires refactoring data fetch layer |
| GitHub token stored in DB (security) | HIGH | Revoke token, remove from schema, audit all users; never store going forward |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| TERM env var not set | PTY terminal implementation | Test packaged build with `clear` and `vim` before any other QA |
| PATH not inherited | Phase 1 / CLI detection | Test double-click launch on macOS and Windows (not from terminal) |
| High-frequency PTY output | PTY terminal implementation | Run `cargo build` in embedded terminal; app must remain responsive |
| xterm.js dispose leak | PTY terminal implementation | Open and close 20 terminal tabs; check GPU memory via system monitor |
| PTY resize race condition | PTY terminal implementation | Resize window aggressively while vim is open; no corruption allowed |
| Windows cmd.exe console | Windows packaging | Verify `.msi` install; no console window should appear |
| gh CLI stdout/stderr confusion | GitHub integration foundation | Test with a logged-out `gh` CLI; auth detection must not false-positive |
| GraphQL rate limiting | GitHub data fetching | Simulate rate limit (mock 429); app must handle gracefully with retry |
| Session log unbounded growth | Session logging implementation | Run 10-minute session with chatty command; measure DB write rate |
| SQLite WAL mode | Session logging / DB setup | Concurrent session write + issue list query must not deadlock |
| Overly broad capabilities | Security review before v1 | Audit `src-tauri/capabilities/` — no wildcard scopes |
| PTY output scrubbing | Session logging implementation | Type a `sudo` password in terminal; verify it is not in session log |

---

## Sources

- [tauri-apps/tauri#8177 — Event emit crashes app with high call rate](https://github.com/tauri-apps/tauri/issues/8177)
- [Tauri Channels documentation — designed for high-frequency streaming](https://v2.tauri.app/develop/calling-frontend/)
- [tauri-apps/fix-path-env-rs — Official Tauri crate for PATH fix](https://github.com/tauri-apps/fix-path-env-rs)
- [wezterm/wezterm#6946 — cmd.exe console window with portable_pty](https://github.com/wezterm/wezterm/issues/6946)
- [xtermjs/xterm.js#3889 — WebGL addon GPU memory leak](https://github.com/xtermjs/xterm.js/issues/3889)
- [microsoft/vscode#279579 — WebGL context memory leak fix](https://github.com/microsoft/vscode/pull/279579)
- [xtermjs/xterm.js#5181 — Race condition in terminal.dispose](https://github.com/xtermjs/xterm.js/issues/5181)
- [wezterm/wezterm discussions #3363 — duplicate lines on xterm.js + portable_pty resize](https://github.com/wezterm/wezterm/discussions/3363)
- [cli/cli#7447 — gh auth status writes to stderr instead of stdout on success](https://github.com/cli/cli/issues/7447)
- [GitHub GraphQL rate limits and query limits](https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api)
- [Tauri IPC Discussion #7146 — Send data from Rust to frontend at high rate](https://github.com/tauri-apps/tauri/discussions/7146)
- [Tauri Capabilities and Permissions security model](https://v2.tauri.app/security/capabilities/)
- [SQLite WAL documentation](https://www.sqlite.org/wal.html)
- [Cross-platform layout/rendering differences in Tauri — Discussion #12311](https://github.com/tauri-apps/tauri/discussions/12311)

---
*Pitfalls research for: Tauri 2.x desktop app with embedded PTY terminals and GitHub CLI integration*
*Researched: 2026-03-28*
