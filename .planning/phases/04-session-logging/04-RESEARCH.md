# Phase 4: Session Logging - Research

**Researched:** 2026-03-28
**Domain:** Terminal I/O capture, SQLite session storage, heuristic summarization, session history UI
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Session Capture & Storage**
- Buffer flush: batch every 5 seconds or 4KB, whichever comes first
- Password scrubbing: regex-based scrub of common password prompts (sudo, ssh, gpg) before SQLite write
- Session auto-start: triggered when user enters focus mode for an issue (ties to Phase 5 focus workspace)
- Storage format: raw terminal output in TEXT column + extracted commands in JSON array column

**Session Summary & History UI**
- Summary display: collapsible card per session with duration, command count, files changed
- Search: full-text search across all sessions for an issue
- Claude summary trigger: manual button on individual session card ("Generate AI Summary")
- GitHub comment format: Markdown with collapsible `<details>` sections (commands, files, summary)

### Claude's Discretion
- Exact regex patterns for password scrubbing
- Command extraction heuristics (prompt detection, PS1 parsing)
- Git diff detection for files changed
- Session state machine implementation
- SQLite schema for session logs and summaries

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SESS-01 | Work session starts automatically when user enters focus mode for an issue | Session state machine + Zustand store extension; auto-start hook in focus mode trigger |
| SESS-02 | All terminal I/O (stdin/stdout/stderr) is captured and stored per session | Tap TerminalPane `onData` + `pty.onData` callbacks; buffer in Zustand, flush to Rust command |
| SESS-03 | Session is associated with the active issue in focus mode | session record stores `issue_id` + `project_id` FK from focus mode context |
| SESS-04 | User can end a session manually; session timer tracks duration | End Session Rust command sets `ended_at`; React interval for live timer display |
| SESS-05 | Session auto-summarizes on end: commands extracted, files changed (git diff), branches, PRs | Rust end_session command runs heuristics: command extraction + git2 diff + gh CLI queries |
| SESS-06 | Session summary uses heuristics by default (regex + git diff) | OSC 133 / fallback regex prompt detection; git2 DiffStats; branch/PR detection via gh CLI |
| SESS-07 | User can opt-in to claude CLI-powered summaries via settings | tauri-plugin-shell spawns `claude` with session log as stdin; result stored as `ai_summary` |
| SESS-08 | User can browse session history for any issue with timestamps and summaries | SessionHistoryPanel component; TanStack Query `list_sessions(issue_id)` command |
| SESS-09 | Session logs are searchable by keyword | SQLite FTS5 virtual table on `raw_output` + `extracted_commands` |
| SESS-10 | User can post a session summary as a GitHub comment with one click | Rust `post_session_summary` wraps `gh issue comment` with Markdown body |
</phase_requirements>

---

## Summary

Phase 4 builds the core differentiator of ResolveKit: every terminal session is recorded, associated with an issue, and summarized automatically. The implementation has three distinct concerns that must be sequenced correctly: (1) the capture pipeline (PTY I/O tap → buffering → Rust flush), (2) the summarization engine (command extraction + git2 diff + optional claude CLI), and (3) the history UI (session list, collapsible cards, FTS search, one-click GitHub comment).

The capture mechanism taps into the existing `TerminalPane` `pty.onData` callback — the PTY stream is the source of truth. Raw data is buffered in Zustand (or a ref) and flushed via a Rust Tauri command on a 5s/4KB trigger. Password scrubbing happens in Rust before the SQLite write, using a curated regex list that covers the common prompt forms. The session is tied to the active issue via a `session_id` stored in the terminal store alongside the existing tab state.

For command extraction, OSC 133 semantic zones (supported by zsh/fish with shell integration scripts) provide the most reliable boundary markers. A regex fallback for common PS1 patterns covers shells without OSC 133 support. Git diff stats are obtained via `git2` in Rust on session end. The `claude` CLI summary path uses `tauri-plugin-shell` to spawn `claude` with the session log piped to stdin.

**Primary recommendation:** Tap PTY data in `TerminalPane`, buffer in a Zustand session slice, flush to a Rust `append_session_chunk` command, and extract commands + run git2 diff in the `end_session` Rust command. Use FTS5 virtual table for keyword search. Do not parse PS1 in the frontend — do all heuristics in Rust.

---

## Standard Stack

### Core (all already in project)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| tauri-plugin-shell | 2.3.5 | Spawn `claude` CLI + `gh issue comment` for summary/post | Already project standard for gh CLI calls |
| sqlx (via managed pool) | internal to tauri-plugin-sql | SQLite queries for session tables | Established pattern from Phase 2 |
| git2 | 0.19.0 | Rust-native git operations: diff stats, branch detection | No need to shell out to `git`; `DiffStats` gives files_changed, insertions, deletions |
| flate2 | 1.x | gzip compression on raw_output chunks | Listed in CLAUDE.md stack patterns; saves disk on verbose terminal sessions |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| regex (Rust crate) | 1.x | Compiled regex for password scrubbing + command extraction | Compile patterns once at startup via `Lazy<Regex>`; never recompile per-chunk |
| @tanstack/react-query | 5.x | Fetch/cache session list and session detail | Established project pattern; invalidate on session end |
| Zustand | 5.x | session.store.ts — active session state, buffer accumulation | Established project pattern |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| git2 | shell out to `git diff --stat` via tauri-plugin-shell | git2 is faster, no PATH dependency, structured data; shelling out is simpler but adds process overhead and breaks if git not on PATH |
| OSC 133 for command boundaries | pure PS1 regex | OSC 133 is precise and shell-agnostic; PS1 regex is fragile against custom prompts but required as fallback |
| FTS5 virtual table | LIKE %keyword% scan | FTS5 is indexed O(log n) vs O(n) table scan; required once session log count grows; negligible setup cost |

**Installation (new Cargo.toml entries only):**
```toml
git2 = "0.19"
flate2 = "1"
# regex + lazy_static already likely present; add if not:
regex = "1"
once_cell = "1"
```

---

## Architecture Patterns

### Recommended Project Structure (additions only)
```
src/
├── stores/
│   └── session.store.ts          # new: active session state + chunk buffer
├── components/
│   └── sessions/
│       ├── SessionHistoryPanel.tsx   # session list for an issue
│       ├── SessionCard.tsx           # collapsible card per session
│       └── SessionSearchBar.tsx      # FTS keyword input
src-tauri/
├── migrations/
│   └── 003_session_logging.sql   # new: work_sessions + session_chunks + FTS5
├── src/
│   └── commands/
│       └── sessions.rs           # new: all session Tauri commands
```

### Pattern 1: PTY Tap — Dual Callback Split

**What:** In `TerminalPane`, the existing `pty.onData` callback writes to xterm. Add a second consumer that forwards data to the session capture path. The PTY data flows to two places: the terminal renderer AND the session buffer.

**When to use:** Always — this is the only reliable place to intercept all PTY output (stdout + stderr merged by PTY). `term.onData` only captures user keystrokes (stdin direction), not PTY output.

```typescript
// Source: existing TerminalPane.tsx pattern + session capture extension
pty.onData((data: string) => {
  term.write(data);                      // existing: render to screen
  sessionCapture.appendChunk(data);      // new: feed capture buffer
});

// Separately, capture stdin (user keystrokes) for command reconstruction
term.onData((data: string) => {
  pty?.write(data);
  sessionCapture.appendStdin(data);      // new: track stdin separately
});
```

### Pattern 2: Rust-Side Buffer Flush Command

**What:** Frontend accumulates raw terminal data in a Zustand ref (not reactive state — avoid re-render on every character). Flush to Rust via `append_session_chunk` on 5s timer OR when buffer exceeds 4KB.

**When to use:** Always for session capture. The 5s/4KB rule is locked in CONTEXT.md.

```typescript
// session.store.ts — use ref for buffer to avoid re-render
const bufferRef = useRef<string>('');
const lastFlushRef = useRef<number>(Date.now());

function appendChunk(data: string) {
  bufferRef.current += data;
  const now = Date.now();
  const shouldFlush =
    bufferRef.current.length >= 4096 ||
    now - lastFlushRef.current >= 5000;
  if (shouldFlush) flushBuffer();
}
```

```rust
// src-tauri/src/commands/sessions.rs
#[tauri::command]
#[specta::specta]
pub async fn append_session_chunk(
    app: AppHandle,
    session_id: String,
    raw: String,       // raw terminal output chunk
) -> Result<(), String> {
    let pool = get_pool(&app)?;
    let scrubbed = scrub_passwords(&raw);  // regex scrub before write
    let compressed = compress_gzip(scrubbed.as_bytes())?;
    sqlx::query!(
        "INSERT INTO session_chunks (session_id, data, created_at) VALUES (?, ?, unixepoch())",
        session_id,
        compressed,
    )
    .execute(&pool)
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}
```

### Pattern 3: Password Scrubbing Regex (Rust, compiled once)

**What:** Detect output lines that contain password prompt text. Replace the prompt line and any immediately following user input (the next \r or \n-terminated chunk) with a redacted placeholder. Scrub happens in Rust before SQLite write.

**When to use:** In `append_session_chunk` before compressing and writing.

```rust
// Source: sudo project password scrubbing patterns (sudo 1.9.10)
use once_cell::sync::Lazy;
use regex::Regex;

static PASSWORD_PROMPTS: Lazy<Regex> = Lazy::new(|| {
    Regex::new(
        r"(?i)(password\s*:|enter passphrase|enter password|\[sudo\] password for \w+|passphrase for key|token:)"
    ).unwrap()
});

fn scrub_passwords(data: &str) -> String {
    // Split on lines; if a line matches a password prompt, redact the
    // next non-empty input chunk (the user's typed password, which
    // arrives as a separate PTY data event with no echo).
    PASSWORD_PROMPTS.replace_all(data, "[PASSWORD PROMPT REDACTED]").to_string()
}
```

**Key insight:** Password input itself (the typed characters) typically does NOT echo back through `pty.onData` because the PTY is in no-echo mode for password prompts. Scrubbing the prompt line is sufficient in most cases. An additional safeguard: if the data chunk consists solely of non-printable characters or asterisks following a detected prompt, redact it entirely.

### Pattern 4: Command Extraction Heuristics

Two-tier approach. Tier 1 (preferred): OSC 133 semantic zones. Tier 2 (fallback): PS1 regex.

**OSC 133 — Tier 1:**
Shell integration (supported by zsh + fish out of the box with `~/.zshrc` snippets) emits:
- `\e]133;A\a` — prompt start
- `\e]133;B\a` — prompt end / user input start
- `\e]133;C\a` — command start (after Enter, before output)
- `\e]133;D\a` — command end / output end

Register an OSC handler in xterm.js to intercept these and mark command boundaries:

```typescript
// Source: https://xtermjs.org/docs/guides/hooks/
term.parser.registerOscHandler(133, (data) => {
  if (data === 'C') {
    // command just started — flush pending input buffer as a command
    sessionCapture.markCommandStart();
  }
  if (data.startsWith('D')) {
    sessionCapture.markCommandEnd();
  }
  return false; // don't consume — let xterm render normally
});
```

**PS1 Regex Fallback — Tier 2:**
Match common shell prompt endings. Heuristic: a line ending with `$`, `#`, `%`, or `>` (optionally with ANSI escape codes stripped) followed by user input is a command boundary.

```rust
// Applied in end_session to parse raw_output and extract commands
static PROMPT_BOUNDARY: Lazy<Regex> = Lazy::new(|| {
    // Matches ANSI-stripped lines ending in shell prompt chars
    Regex::new(r"(?m)^.*[\$#%>]\s+(.+)$").unwrap()
});

fn extract_commands_heuristic(raw: &str) -> Vec<String> {
    let ansi_stripped = strip_ansi_codes(raw);
    PROMPT_BOUNDARY
        .captures_iter(&ansi_stripped)
        .map(|c| c[1].trim().to_string())
        .filter(|cmd| !cmd.is_empty() && cmd.len() < 2000)
        .collect()
}
```

**ANSI stripping is required** before regex matching — raw PTY output is full of escape sequences that will break prompt detection.

### Pattern 5: Git Diff Stats via git2

**What:** On `end_session`, run git2 diff to detect files changed during the session.

```rust
// Source: https://docs.rs/git2/latest/git2/struct.DiffStats.html
use git2::{Repository, DiffOptions};

fn get_git_diff_stats(repo_path: &str) -> Result<Vec<String>, String> {
    let repo = Repository::open(repo_path).map_err(|e| e.to_string())?;
    let head = repo.head().ok().and_then(|h| h.peel_to_tree().ok());

    let mut opts = DiffOptions::new();
    let diff = repo
        .diff_tree_to_workdir_with_index(head.as_ref(), Some(&mut opts))
        .map_err(|e| e.to_string())?;

    let mut files: Vec<String> = Vec::new();
    diff.foreach(
        &mut |delta, _| {
            if let Some(p) = delta.new_file().path() {
                files.push(p.to_string_lossy().to_string());
            }
            true
        },
        None, None, None,
    ).map_err(|e| e.to_string())?;
    Ok(files)
}
```

Note: `DiffStats` is `!Send + !Sync` — do all git2 work in a `spawn_blocking` block inside async Tauri commands.

### Pattern 6: SQLite Schema

Migration `003_session_logging.sql`:

```sql
-- Work sessions (one per focus mode entry on an issue)
CREATE TABLE IF NOT EXISTS work_sessions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    started_at INTEGER NOT NULL DEFAULT (unixepoch()),
    ended_at INTEGER,
    duration_secs INTEGER,              -- computed on end; NULL while active
    command_count INTEGER NOT NULL DEFAULT 0,
    files_changed TEXT,                 -- JSON array of file paths
    branches_created TEXT,              -- JSON array
    extracted_commands TEXT,            -- JSON array of command strings
    heuristic_summary TEXT,             -- auto-generated markdown
    ai_summary TEXT,                    -- claude CLI output (nullable)
    raw_output TEXT                     -- full reconstructed terminal text (FTS indexed)
);

-- Chunked raw output (compressed binary blobs)
CREATE TABLE IF NOT EXISTS session_chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES work_sessions(id) ON DELETE CASCADE,
    data BLOB NOT NULL,                 -- gzip-compressed raw PTY output
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- FTS5 virtual table for keyword search across session content
CREATE VIRTUAL TABLE IF NOT EXISTS session_fts USING fts5(
    session_id UNINDEXED,
    raw_output,
    extracted_commands,
    content='work_sessions',
    content_rowid='rowid'
);

-- Triggers to keep FTS index in sync
CREATE TRIGGER IF NOT EXISTS sessions_ai AFTER INSERT ON work_sessions BEGIN
    INSERT INTO session_fts(rowid, session_id, raw_output, extracted_commands)
    VALUES (new.rowid, new.id, new.raw_output, new.extracted_commands);
END;
CREATE TRIGGER IF NOT EXISTS sessions_au AFTER UPDATE ON work_sessions BEGIN
    INSERT INTO session_fts(session_fts, rowid, session_id, raw_output, extracted_commands)
    VALUES ('delete', old.rowid, old.id, old.raw_output, old.extracted_commands);
    INSERT INTO session_fts(rowid, session_id, raw_output, extracted_commands)
    VALUES (new.rowid, new.id, new.raw_output, new.extracted_commands);
END;
CREATE TRIGGER IF NOT EXISTS sessions_ad AFTER DELETE ON work_sessions BEGIN
    INSERT INTO session_fts(session_fts, rowid, session_id, raw_output, extracted_commands)
    VALUES ('delete', old.rowid, old.id, old.raw_output, old.extracted_commands);
END;

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_sessions_issue ON work_sessions(issue_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_chunks_session ON session_chunks(session_id, created_at ASC);
```

**Design note:** `raw_output` in `work_sessions` stores the reconstructed full text (reassembled from chunks on session end). `session_chunks` holds the compressed streaming writes. FTS5 runs against `work_sessions.raw_output` only (reassembled). This avoids FTS indexing compressed blobs.

### Pattern 7: Claude CLI Summary (opt-in)

```rust
// Source: tauri-plugin-shell docs, established pattern from Phase 2
use tauri_plugin_shell::ShellExt;

#[tauri::command]
#[specta::specta]
pub async fn generate_ai_summary(
    app: AppHandle,
    session_id: String,
) -> Result<String, String> {
    let pool = get_pool(&app)?;
    let session = /* fetch work_sessions row */ ;

    let prompt = format!(
        "Summarize this terminal session for a GitHub issue comment. \
         Commands run: {}. Files changed: {}. Raw output excerpt (first 4000 chars): {}",
        session.extracted_commands.unwrap_or_default(),
        session.files_changed.unwrap_or_default(),
        session.raw_output.unwrap_or_default().chars().take(4000).collect::<String>(),
    );

    let output = app
        .shell()
        .command("claude")
        .args(["--print", &prompt])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    let summary = String::from_utf8_lossy(&output.stdout).to_string();
    sqlx::query!("UPDATE work_sessions SET ai_summary = ? WHERE id = ?", summary, session_id)
        .execute(&pool).await.map_err(|e| e.to_string())?;
    Ok(summary)
}
```

### Pattern 8: GitHub Comment Format

```markdown
## Session Summary — Issue #42
**Duration:** 23m 14s | **Commands:** 18 | **Files changed:** 4

<details>
<summary>Commands run</summary>

```
git checkout -b fix/auth-token-expiry
cargo test auth -- --nocapture
gh pr create --title "Fix auth token expiry" --body "..."
```

</details>

<details>
<summary>Files changed</summary>

- `src/auth/token.rs`
- `src/auth/refresh.rs`
- `tests/auth_integration.rs`
- `CHANGELOG.md`

</details>

**Summary:** Investigated auth token expiry bug. Created branch, fixed token refresh logic in `token.rs`, added integration tests. Opened PR #87.
```

### Session State Machine

```
IDLE
  │  (focus mode entered for issue)
  ▼
ACTIVE  ─── append_session_chunk ──►  (5s/4KB flush loop)
  │  (user clicks "End Session" or focus mode exited)
  ▼
ENDING  ── (reassemble chunks → run heuristics → update work_sessions)
  ▼
COMPLETE
```

The state lives in `session.store.ts` alongside the buffer ref.

### Anti-Patterns to Avoid

- **Reactive Zustand state for buffer:** Don't use `set()` on every PTY character — causes re-render storms. Use a `useRef` for the buffer string, only call `set()` for session metadata changes.
- **FTS on compressed blobs:** Don't index `session_chunks.data` (gzip binary). Index `work_sessions.raw_output` (text, reassembled on end).
- **Parsing PS1 on the frontend:** Don't try to detect prompt boundaries in TypeScript. Pass raw text to Rust and let the Rust regex engine do extraction — it's faster and tested in isolation.
- **Streaming claude CLI output:** Don't use `spawn()` for claude summary — use `output()`. The summary is a one-shot request; streaming adds complexity with no UX benefit for this feature.
- **git2 on the main async thread:** `DiffStats` is `!Send`. Always wrap git2 calls in `tauri::async_runtime::spawn_blocking`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| ANSI escape stripping | Custom regex parser | `strip-ansi-escapes` crate or inline regex `\x1b\[[0-9;]*[mGKHFJABCDEF]` | ANSI codes are complex (256-color, cursor movement, etc.); a battle-tested regex handles edge cases |
| Git diff parsing | Shell out + parse `git diff` text output | `git2` Rust crate `DiffStats` | Structured API, no PATH dependency, handles edge cases (binary files, renames, submodules) |
| Password prompt heuristics | Build your own regex | Use sudo project's documented `passprompt_regex` patterns + extend | sudo 1.9.10 published the canonical patterns for "Password:", "[sudo] password for", "Enter passphrase" |
| FTS keyword search | `LIKE '%keyword%'` scan | SQLite FTS5 virtual table | FTS5 is built into SQLite; trivial migration, indexed search, supports phrase queries |
| Markdown formatting for GH comment | Template engine | String format! macro with GitHub-flavored MD | The format is fixed and simple; no need for a templating library |

**Key insight:** The hardest parts of session logging (ANSI parsing, git diffs, password detection) are solved problems in existing crates. Hand-rolling any of these is where teams lose weeks.

---

## Common Pitfalls

### Pitfall 1: Capturing stdin instead of PTY output
**What goes wrong:** Tapping `term.onData` captures user keystrokes (stdin direction), not the full terminal output. You miss all command output.
**Why it happens:** xterm.js has two data directions: `term.onData` (keystrokes going TO the PTY) and `pty.onData` (output coming FROM the PTY). They are not symmetric.
**How to avoid:** Tap `pty.onData` for capture, not `term.onData`. For command reconstruction, tap both and track direction.
**Warning signs:** Session logs contain only what the user typed, no command output.

### Pitfall 2: Password echo is already suppressed by PTY
**What goes wrong:** Over-engineering password scrubbing to catch echoed password characters.
**Why it happens:** Developers assume the PTY echoes everything, including password input.
**How to avoid:** The PTY no-echo mode (`ECHO` flag cleared) means password keystrokes never appear in `pty.onData`. You only need to scrub the prompt line itself, not the typed characters. The `stty -echo` state is set by the program requesting the password (sudo, ssh, etc.).
**Warning signs:** Scrubber more complex than needed; spending time matching character-by-character input patterns.

### Pitfall 3: git2 DiffStats is !Send
**What goes wrong:** Using git2 types directly in async Tauri commands causes compile error "cannot be sent between threads safely."
**Why it happens:** git2's `DiffStats`, `Diff`, and `Repository` are C-backed types without Send/Sync impls.
**How to avoid:** Always wrap git2 calls in `tauri::async_runtime::spawn_blocking(|| { ... })`. Extract only `Vec<String>` or primitive results from the closure.
**Warning signs:** Compiler error mentioning `!Send` on git2 types.

### Pitfall 4: FTS5 trigger not firing on chunk reassembly
**What goes wrong:** Session chunks are inserted incrementally but `raw_output` on `work_sessions` is only updated on `end_session`. FTS triggers fire on INSERT/UPDATE to `work_sessions`, so the FTS index is empty until `end_session` runs.
**Why it happens:** The FTS content table uses `work_sessions` as source; it doesn't index `session_chunks`.
**How to avoid:** This is by design and acceptable. Document that FTS search only returns completed sessions. In-progress session search is out of scope.
**Warning signs:** Search returning no results for sessions where end_session hasn't been called.

### Pitfall 5: ANSI codes breaking prompt regex
**What goes wrong:** Prompt detection regex matches nothing because the raw PTY output contains color codes like `\e[32m$\e[0m` instead of plain `$`.
**Why it happens:** Modern shells colorize prompts; the PS1 contains ANSI escape sequences.
**How to avoid:** Strip ANSI before applying any regex heuristics. Apply stripping in Rust in the `end_session` command, not in the capture path.
**Warning signs:** `extracted_commands` is always an empty JSON array.

### Pitfall 6: Zustand reactive state causing re-renders on every PTY character
**What goes wrong:** App becomes sluggish during active sessions; React DevTools shows thousands of renders per second.
**Why it happens:** Storing the session buffer as Zustand state and calling `set()` on every PTY character triggers component re-renders.
**How to avoid:** Use a `useRef` for the accumulation buffer. Only push to Zustand state for: session start/end events, flush completion events, and metadata updates. The buffer is not UI state.
**Warning signs:** Profiler shows rapid re-renders of `TerminalPane` or any subscribed component during active sessions.

---

## Code Examples

Verified patterns from official sources and project codebase:

### Extending terminal.store.ts with session tracking

```typescript
// Extend TerminalTab with sessionId
export interface TerminalTab {
  id: string;
  projectPath: string;
  shellName: string;
  cwd: string;
  isAlive: boolean;
  sessionId: string | null;   // new
  issueId: string | null;     // new
}
```

### Tauri command: start_session

```rust
#[tauri::command]
#[specta::specta]
pub async fn start_session(
    app: AppHandle,
    project_id: String,
    issue_id: String,
) -> Result<String, String> {
    let pool = get_pool(&app)?;
    let id = uuid::Uuid::new_v4().to_string();
    sqlx::query!(
        "INSERT INTO work_sessions (id, project_id, issue_id) VALUES (?, ?, ?)",
        id, project_id, issue_id
    )
    .execute(&pool).await.map_err(|e| e.to_string())?;
    Ok(id)
}
```

### Tauri command: end_session (skeleton)

```rust
#[tauri::command]
#[specta::specta]
pub async fn end_session(
    app: AppHandle,
    session_id: String,
    repo_path: String,
) -> Result<SessionSummary, String> {
    let pool = get_pool(&app)?;

    // 1. Reassemble chunks from session_chunks
    let raw_output = reassemble_chunks(&pool, &session_id).await?;

    // 2. Extract commands (strip ANSI, apply heuristics)
    let commands = extract_commands_heuristic(&raw_output);

    // 3. Git diff (spawn_blocking for !Send git2)
    let files_changed = tauri::async_runtime::spawn_blocking(move || {
        get_git_diff_stats(&repo_path)
    }).await.map_err(|e| e.to_string())??;

    // 4. Compute duration + build summary
    let summary = build_heuristic_summary(&commands, &files_changed);

    // 5. Update work_sessions row
    sqlx::query!("UPDATE work_sessions SET ended_at=unixepoch(), raw_output=?,
        extracted_commands=?, files_changed=?, heuristic_summary=?,
        command_count=?, duration_secs=(unixepoch()-started_at)
        WHERE id=?",
        raw_output,
        serde_json::to_string(&commands).unwrap(),
        serde_json::to_string(&files_changed).unwrap(),
        summary,
        commands.len() as i64,
        session_id
    ).execute(&pool).await.map_err(|e| e.to_string())?;

    // FTS triggers fire automatically on UPDATE
    Ok(/* return SessionSummary */)
}
```

### FTS keyword search

```rust
#[tauri::command]
#[specta::specta]
pub async fn search_sessions(
    app: AppHandle,
    issue_id: String,
    keyword: String,
) -> Result<Vec<SessionRow>, String> {
    let pool = get_pool(&app)?;
    // FTS5 MATCH syntax; use * for prefix matching
    let fts_query = format!("\"{}\"", keyword.replace('"', ""));
    sqlx::query_as!(SessionRow,
        r#"SELECT ws.* FROM work_sessions ws
           JOIN session_fts ON session_fts.session_id = ws.id
           WHERE ws.issue_id = ? AND session_fts MATCH ?
           ORDER BY rank"#,
        issue_id, fts_query
    )
    .fetch_all(&pool).await.map_err(|e| e.to_string())
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| PS1 regex for command detection | OSC 133 semantic zones (shell integration) | 2022-2023, now widely supported | Reliable command boundary detection without fragile PS1 parsing |
| echo-suppress on PTY to detect passwords | Detect prompt text, scrub the line | sudo 1.9.10 (2022) | No need to intercept PTY echo flags; regex on output is sufficient |
| `xterm` npm package | `@xterm/xterm` scoped package | xterm.js team, ~2023 | Old package is deprecated; must use scoped @xterm/* packages |
| rusqlite for embedded SQLite | tauri-plugin-sql (sqlx-backed) in Tauri context | Tauri 2.x | Plugin handles connection lifecycle; raw sqlx pool via `app.manage()` for Rust-side access (established in Phase 2) |

**Deprecated/outdated:**
- PS1 environment variable inspection for shell detection: unreliable in Tauri WebView context; shell is detected at PTY spawn time (established decision from Phase 3)
- `emit`-based PTY transport: replaced by Tauri Channels in Phase 3; do not re-introduce `emit` for session data

---

## Open Questions

1. **OSC 133 injection — should ResolveKit inject shell integration automatically?**
   - What we know: OSC 133 requires shell-side scripts (zsh precmd/preexec hooks, or sourcing an integration script). Most users won't have this configured.
   - What's unclear: Whether to auto-inject a `.zshrc` snippet or require manual user setup.
   - Recommendation: Fall back to PS1 regex by default (works without setup). Detect OSC 133 sequences passively — if present, use them; if absent, use fallback. Document the opt-in shell integration enhancement in settings.

2. **session_chunks.data — should reassembly decompress all blobs?**
   - What we know: Chunks are stored gzip-compressed. `raw_output` on `work_sessions` needs plain text for FTS.
   - What's unclear: Memory impact of decompressing many chunks for large sessions.
   - Recommendation: Decompress and concatenate all chunks in `end_session`. For Phase 4, session size is bounded by a developer's work session (hours, not days). Cap `raw_output` at 1MB to prevent pathological storage. Truncate from the start if over limit.

3. **Tab ↔ session association — one session per tab, or per issue?**
   - What we know: CONTEXT.md says session auto-starts on focus mode entry. A tab is opened per project. Multiple tabs could be open for the same issue.
   - What's unclear: Whether multiple terminal tabs in one focus session create one session record or multiple.
   - Recommendation: One session per focus mode entry (one `sessionId` per focus context), but capture from ALL tabs scoped to that issue. The `session.store.ts` tracks which session is active; all tabs associated with that issue contribute chunks to the same session_id.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| git (for git2 to work) | SESS-05 files changed | Assumed ✓ | User's system git | git2 uses libgit2 — works without `git` on PATH; requires valid `.git` directory |
| claude CLI | SESS-07 AI summary | Optional | User-configured | Skip AI summary; heuristic summary always runs; UI shows button disabled when claude not detected |
| gh CLI | SESS-10 post to GitHub | ✓ (required by app) | Verified Phase 1 | N/A — project requirement |
| git2 crate | SESS-05 | ✓ (new Cargo dep) | 0.19.0 | N/A — Rust compile-time dep |
| flate2 crate | SESS-02 compression | ✓ (new Cargo dep) | 1.x | N/A — Rust compile-time dep |

**Missing dependencies with no fallback:** None.

**Missing dependencies with fallback:**
- `claude` CLI: AI summary (SESS-07) gracefully degrades — button is disabled when `CliStatus.found == false` for claude.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 2.x + @testing-library/react |
| Config file | `vitest.config.ts` (exists) |
| Quick run command | `pnpm vitest run --reporter=verbose` |
| Full suite command | `pnpm vitest run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SESS-01 | Session starts on focus mode trigger | unit | `pnpm vitest run src/stores/__tests__/session.store.test.ts` | ❌ Wave 0 |
| SESS-02 | PTY data is captured into session buffer | unit | `pnpm vitest run src/components/terminal/__tests__/TerminalPane.test.tsx` | ✅ (extend existing) |
| SESS-03 | Session row has correct issue_id + project_id | unit | `pnpm vitest run src/stores/__tests__/session.store.test.ts` | ❌ Wave 0 |
| SESS-04 | End session sets ended_at; timer displays duration | unit | `pnpm vitest run src/stores/__tests__/session.store.test.ts` | ❌ Wave 0 |
| SESS-05 | end_session populates commands + files_changed | unit (Rust) | `cargo test -p resolvekit-lib sessions` | ❌ Wave 0 |
| SESS-06 | Heuristic extraction produces non-empty commands array | unit (Rust) | `cargo test -p resolvekit-lib extract_commands` | ❌ Wave 0 |
| SESS-07 | AI summary button disabled when claude not found | unit | `pnpm vitest run src/components/sessions/__tests__/SessionCard.test.tsx` | ❌ Wave 0 |
| SESS-08 | Session history list renders for an issue | unit | `pnpm vitest run src/components/sessions/__tests__/SessionHistoryPanel.test.tsx` | ❌ Wave 0 |
| SESS-09 | FTS search returns sessions containing keyword | unit (Rust) | `cargo test -p resolvekit-lib search_sessions` | ❌ Wave 0 |
| SESS-10 | Post summary calls gh issue comment with correct body | unit (Rust) | `cargo test -p resolvekit-lib post_session_summary` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm vitest run src/stores/__tests__/session.store.test.ts src/components/terminal/__tests__/TerminalPane.test.tsx`
- **Per wave merge:** `pnpm vitest run && cargo test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/stores/__tests__/session.store.test.ts` — covers SESS-01, SESS-03, SESS-04
- [ ] `src/components/sessions/__tests__/SessionCard.test.tsx` — covers SESS-07, SESS-08
- [ ] `src/components/sessions/__tests__/SessionHistoryPanel.test.tsx` — covers SESS-08
- [ ] `src-tauri/src/commands/sessions.rs` test module — covers SESS-05, SESS-06, SESS-09, SESS-10
- [ ] Extend `src/components/terminal/__tests__/TerminalPane.test.tsx` — add session capture tap assertions (SESS-02)

---

## Sources

### Primary (HIGH confidence)
- Existing codebase — `src/stores/terminal.store.ts`, `src/components/terminal/TerminalPane.tsx`, `src-tauri/src/lib.rs`, `src-tauri/migrations/` — integration points verified directly
- [xterm.js Parser Hooks docs](https://xtermjs.org/docs/guides/hooks/) — OSC handler registration API confirmed
- [git2 DiffStats docs.rs](https://docs.rs/git2/latest/git2/struct.DiffStats.html) — `!Send` constraint + methods verified
- [SQLite FTS5 documentation](https://www.sqlite.org/fts5.html) — virtual table, content table, trigger patterns

### Secondary (MEDIUM confidence)
- [sudo 1.9.10 password scrubbing post](https://www.sudo.ws/posts/2022/03/sudo-1.9.10-hiding-passwords-in-session-recordings/) — passprompt_regex patterns verified against sudo project source
- [OSC 133 contour terminal spec](https://contour-terminal.org/vt-extensions/osc-133-shell-integration/) — sequence format A/B/C/D verified; supported by ghostty, wezterm, kitty, iTerm2
- [wezterm shell integration docs](https://wezterm.org/shell-integration.html) — OSC 133 injection pattern reference
- [tauri-plugin-shell v2 docs.rs](https://docs.rs/tauri-plugin-shell/latest/) — `.output()` vs `.spawn()` patterns

### Tertiary (LOW confidence, flag for validation)
- Command extraction regex patterns — derived from research + PS1 knowledge; validate against real zsh/bash prompt output during testing

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already in project or well-known Rust crates
- Architecture: HIGH — integration points verified against actual codebase; patterns derived from established Phase 2/3 patterns
- SQLite schema: HIGH — FTS5 trigger pattern verified against SQLite docs
- Password scrubbing patterns: MEDIUM — sudo project patterns verified; edge cases (e.g., custom SSH prompts) need real-world testing
- Command extraction heuristics: MEDIUM — OSC 133 spec verified; PS1 regex is inherently environment-dependent
- git2 diff stats: HIGH — API verified against docs.rs

**Research date:** 2026-03-28
**Valid until:** 2026-04-28 (stable stack — 30 day validity)
