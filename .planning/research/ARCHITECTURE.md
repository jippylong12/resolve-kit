# Architecture Research

**Domain:** Tauri 2.x desktop app — embedded PTY terminals, GitHub CLI integration, SQLite session storage
**Researched:** 2026-03-28
**Confidence:** HIGH (Tauri 2.x official docs + community patterns verified)

## Standard Architecture

### System Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                        WebView Layer (React)                      │
├──────────────────┬──────────────────┬───────────────────────────-┤
│   Pages/Views    │  Feature Stores  │     UI Components           │
│  ProjectList     │  useProjectStore │  IssueCard, TerminalPane    │
│  IssueFocus      │  useIssueStore   │  SessionLog, Analytics      │
│  Analytics       │  useSessionStore │  MarkdownRenderer           │
├──────────────────┴──────────────────┴────────────────────────────┤
│                     IPC Bridge (invoke / events)                  │
├────────────────┬───────────────────┬──────────────────────────────┤
│  Command Layer │   Service Layer   │    Plugin Layer               │
│  (Tauri cmds)  │  (business logic) │                               │
│  projects.rs   │  github_svc.rs    │  tauri-plugin-pty            │
│  issues.rs     │  session_svc.rs   │  tauri-plugin-shell (gh)     │
│  sessions.rs   │  analytics_svc.rs │  tauri-plugin-sql / rusqlite │
│  analytics.rs  │  forge_trait.rs   │  tauri-plugin-shell (claude) │
├────────────────┴───────────────────┴──────────────────────────────┤
│                        State Layer (Rust)                          │
│  AppState { db: Mutex<Connection>, active_sessions: Arc<Mutex<..>>}│
├────────────────────────────────────────────────────────────────────┤
│                      External Integrations                         │
│  gh CLI (shell plugin)   GitHub GraphQL API   claude CLI (shell)  │
│  PTY shell processes     SQLite (local file)  OS Notifications    │
└────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Implementation |
|-----------|---------------|----------------|
| React Pages | Route-level views (project list, issue focus, analytics) | React Router + lazy loading |
| Feature Stores | Frontend state per domain, cached API responses | Zustand slices |
| IPC Bridge | Serialize/deserialize command calls and event subscriptions | `@tauri-apps/api/core` invoke |
| Command Layer | Thin handlers — validate input, delegate to services, serialize errors | `#[tauri::command]` in `commands/` module |
| Service Layer | Business logic: GitHub fetching, session lifecycle, analytics aggregation | Plain Rust structs, injected via `tauri::State` |
| Plugin: PTY | Spawn and manage PTY shell processes, pipe I/O to/from frontend | `tauri-plugin-pty` + `tauri-pty` npm package |
| Plugin: Shell | Spawn `gh` and `claude` CLI processes, stream stdout/stderr | `@tauri-apps/plugin-shell` |
| Plugin: SQL | SQLite connection management, migrations, query execution | `rusqlite` direct or `tauri-plugin-sql` |
| State Layer | App-lifetime Rust state: DB connection, active PTY sessions, config | `tauri::Manager::manage()` |
| Forge Trait | Abstraction over GitHub API — enables future GitLab without rewrites | Rust `trait Forge` + `GitHubForge` impl |

## Recommended Project Structure

```
resolve-kit/
├── src/                          # React frontend
│   ├── pages/
│   │   ├── Projects/             # Project grid/list dashboard
│   │   ├── Issues/               # Issue list + detail
│   │   ├── Focus/                # Split-pane workspace (issue + terminal)
│   │   ├── Sessions/             # Session history browser
│   │   └── Analytics/            # Velocity charts, trends
│   ├── components/
│   │   ├── terminal/             # xterm.js wrapper, tab bar
│   │   ├── issue/                # IssueCard, IssueDetail, CommentThread
│   │   ├── session/              # SessionLog, SummaryCard
│   │   └── ui/                   # Shared: Button, Badge, Modal, etc.
│   ├── stores/                   # Zustand stores (one per domain)
│   │   ├── projectStore.ts
│   │   ├── issueStore.ts
│   │   ├── sessionStore.ts
│   │   └── analyticsStore.ts
│   ├── lib/
│   │   ├── tauri.ts              # Typed invoke() wrappers
│   │   ├── events.ts             # Typed event listener helpers
│   │   └── github.ts             # Frontend-side GitHub type definitions
│   └── main.tsx
│
└── src-tauri/
    ├── src/
    │   ├── lib.rs                # App setup, state registration, plugin init
    │   ├── commands/
    │   │   ├── mod.rs            # Re-exports all command modules
    │   │   ├── projects.rs       # CRUD + GitHub URL parsing
    │   │   ├── issues.rs         # Fetch, cache, filter issues
    │   │   ├── sessions.rs       # Start/end/log session I/O
    │   │   └── analytics.rs      # Aggregate queries
    │   ├── services/
    │   │   ├── mod.rs
    │   │   ├── github.rs         # gh CLI invocation + GraphQL via reqwest
    │   │   ├── session.rs        # Session lifecycle, log buffering
    │   │   ├── analytics.rs      # Heuristic extraction, stats rollup
    │   │   └── notifications.rs  # OS notification polling
    │   ├── forge/
    │   │   ├── mod.rs            # Forge trait definition
    │   │   └── github.rs         # GitHub implementation
    │   ├── db/
    │   │   ├── mod.rs
    │   │   ├── migrations.rs     # Schema migrations array
    │   │   └── queries/          # Domain-specific query modules
    │   └── state.rs              # AppState struct definition
    └── tauri.conf.json
```

### Structure Rationale

- **commands/ vs services/:** Commands are Tauri-aware (use `tauri::State`, return serializable types). Services are plain Rust — testable without a running app. Commands delegate immediately to services.
- **forge/:** Isolates GitHub specifics behind a trait. When adding GitLab, create `forge/gitlab.rs` implementing the same trait — zero changes to commands or services.
- **db/queries/:** Keeps SQL out of services. Each query module owns its schema knowledge; services call typed query functions.
- **stores/ (frontend):** One Zustand store per domain with typed slices. Avoids a single monolithic store that becomes difficult to trace.
- **lib/tauri.ts:** All `invoke()` calls go through a single typed wrapper module. If a command signature changes, it breaks in one place.

## Architectural Patterns

### Pattern 1: Thin Commands, Fat Services

**What:** Command handlers validate input and serialize errors only. All logic lives in injected services.
**When to use:** Always in Tauri — keeps business logic testable in pure Rust, prevents bloated lib.rs.
**Trade-offs:** Slight indirection; worth it for testability.

**Example:**
```rust
// commands/issues.rs
#[tauri::command]
pub async fn fetch_issues(
    project_id: i64,
    state: tauri::State<'_, AppState>,
) -> Result<Vec<Issue>, AppError> {
    state.github_svc.fetch_issues(project_id).await
}

// services/github.rs — pure Rust, no Tauri deps, unit-testable
impl GitHubService {
    pub async fn fetch_issues(&self, project_id: i64) -> Result<Vec<Issue>, AppError> {
        // gh CLI invocation or GraphQL — business logic here
    }
}
```

### Pattern 2: Event-Driven Terminal I/O

**What:** PTY output streams from Rust to frontend via Tauri events (not command returns). Input flows from xterm.js user input back to PTY via commands.
**When to use:** Any streaming/real-time data — PTY output, session log lines, notification polling.
**Trade-offs:** One-way push avoids polling. Events must carry a session ID to multiplex multiple terminals.

**Example:**
```typescript
// frontend: terminal/TerminalPane.tsx
import { listen } from '@tauri-apps/api/event';

useEffect(() => {
  const unlisten = listen<string>(`pty-output:${sessionId}`, (event) => {
    term.write(event.payload);
  });
  return () => { unlisten.then(fn => fn()); };
}, [sessionId]);
```

### Pattern 3: Buffered Session Log with Async Flush

**What:** Session I/O is buffered in an in-memory `Vec<String>` (per session in AppState), flushed to SQLite every N lines or on session end. Never write every keystroke to DB.
**When to use:** Any high-frequency write (terminal I/O, file watch events).
**Trade-offs:** Small data loss risk on crash (last unflushed buffer); acceptable for session logs vs. massive write amplification.

### Pattern 4: Capability-Scoped Shell Permissions

**What:** Each CLI tool (`gh`, `claude`) gets its own named capability entry with explicit allowed arguments pattern. Never use an open shell permission.
**When to use:** Any `tauri-plugin-shell` usage.
**Trade-offs:** More verbose config; required for security and App Store compliance on macOS.

## Data Flow

### Issue Fetch Flow

```
User opens project
    ↓
IssueStore.fetchIssues(projectId)
    ↓
invoke("fetch_issues", { projectId, filters })
    ↓
issues::fetch_issues command
    ↓
GitHubService::fetch_issues()
    ↓
  [cache hit?] → return cached rows from SQLite
  [cache miss] → invoke gh CLI: `gh issue list --json ...`
                 ↓
              parse JSON output
                 ↓
              upsert to SQLite issues table
                 ↓
              return Vec<Issue>
    ↓
IssueStore updates, components re-render
```

### Terminal Session Flow

```
User opens Focus workspace (issue selected)
    ↓
invoke("start_session", { issueId, projectPath })
    ↓
SessionService::start() → create session row in SQLite, return sessionId
    ↓
tauri-plugin-pty spawns shell in projectPath
    ↓
PTY output → Tauri event `pty-output:{sessionId}` → xterm.js renders
User input → xterm.js onData → invoke("pty_write", { sessionId, data })
    ↓
SessionService buffers I/O lines → flush to SQLite every 50 lines
    ↓
User ends session → invoke("end_session", { sessionId })
    ↓
SessionService::end():
  - flush remaining buffer to SQLite
  - run heuristic summary (regex parse commands, extract git diff)
  - optionally invoke claude CLI for AI summary
  - write summary to sessions table
  - optionally post as GitHub comment via gh CLI
```

### State Synchronization

```
Rust AppState (source of truth for mutable app state)
    ↓ (Tauri events on change)
Zustand stores (frontend cache of server state)
    ↓ (subscribe)
React components (derive UI from store)

Rule: Zustand stores are read-only mirrors — mutations always go
      through invoke() to Rust, never directly mutate store state.
```

### Key Data Flows Summary

1. **GitHub data:** gh CLI or GraphQL → Rust service → SQLite cache → invoke response → Zustand store → UI
2. **Terminal I/O:** xterm.js input → invoke(pty_write) → PTY process; PTY stdout → Tauri event → xterm.js render
3. **Session logs:** PTY I/O → in-memory buffer → periodic SQLite flush → queryable history
4. **Analytics:** SQLite aggregate queries on demand → Recharts data format → rendered on Analytics page
5. **Notifications:** Background Rust task polls GitHub API → emits Tauri event → OS notification + UI badge

## Scaling Considerations

This is a local-only desktop app. "Scaling" means handling large datasets gracefully — not distributed systems.

| Concern | At 1 project / 50 issues | At 10 projects / 1000 issues | At 50 projects / 10k issues |
|---------|--------------------------|-----------------------------|-----------------------------|
| Session logs | No issue — small rows | Enable log retention limits (90-day default) | Compress old logs with ZSTD, keep metadata only |
| Issue cache | Full in-memory OK | Paginate UI, lazy-load comments | Add FTS5 index on issue body for search |
| Analytics queries | Simple counts fast | Add covering indexes on created_at, project_id | Pre-aggregate daily snapshots |
| Startup time | Instant | Load active project only, lazy-load rest | Background refresh on startup |

### Scaling Priorities

1. **First bottleneck:** Session log table size. Mitigation: buffer writes (Pattern 3), add configurable retention, never store raw bytes — store UTF-8 text lines.
2. **Second bottleneck:** Issue fetch latency on large repos. Mitigation: GraphQL pagination with cursor-based fetching, incremental cache updates (only fetch `updatedAt > lastFetch`).

## Anti-Patterns

### Anti-Pattern 1: Calling gh CLI from the Frontend

**What people do:** Use `@tauri-apps/plugin-shell` directly from React components or Zustand stores.
**Why it's wrong:** Bypasses service layer, impossible to test, spreads shell permissions across frontend code, no buffering or error normalization.
**Do this instead:** All CLI invocations live in Rust services. Frontend calls typed commands only.

### Anti-Pattern 2: Writing Session I/O to SQLite on Every Keypress

**What people do:** Call a Tauri command on every PTY data event (which fires per character or small chunk).
**Why it's wrong:** SQLite write throughput becomes the bottleneck. At ~50 WPM, that's thousands of tiny writes per minute with overhead per transaction.
**Do this instead:** Buffer in-memory in the Rust service (Pattern 3). Flush on chunk size threshold or session end.

### Anti-Pattern 3: Monolithic AppState Struct

**What people do:** Put all mutable state (db connection, PTY handles, GitHub cache, config) in one giant `AppState` with one `Mutex`.
**Why it's wrong:** Locks entire state tree for any read/write. PTY I/O (high frequency) blocks issue fetches (expensive but rare).
**Do this instead:** Separate `Arc<Mutex<T>>` per independent resource. `AppState` holds multiple fine-grained locks. DB gets its own, PTY sessions get their own map.

### Anti-Pattern 4: Fetching GitHub Data on Every Page Mount

**What people do:** Issue list calls `fetch_issues` command every time the component mounts.
**Why it's wrong:** Hammers GitHub API rate limits, slow UX, burns battery on polling loops.
**Do this instead:** Zustand store tracks `lastFetched` timestamp. Fetch only if stale (>5 min). Manual refresh button for explicit refresh.

### Anti-Pattern 5: Single-Window SPA for Focus Mode

**What people do:** Build focus mode as a React route in the same window as the project dashboard.
**Why it's wrong:** No clean separation of PTY state from navigation state. Navigating away risks losing terminal sessions.
**Do this instead:** Focus workspace either uses Tauri's `WebviewWindow` as a dedicated window, or mounts in-place but uses a global session registry in Rust state (not React state) so PTY processes survive React unmounting.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| GitHub Issues / PRs | `gh` CLI (`gh issue list --json`) via `tauri-plugin-shell` | JSON output, rate limited by gh CLI's built-in token management |
| GitHub GraphQL API | `reqwest` in Rust service, token from `gh auth token` | Use for bulk paginated fetches; CLI for mutations (comment, PR) |
| `claude` CLI | `tauri-plugin-shell` spawn + stream stdout | Optional; invoked only for opt-in session summarization |
| PTY shell | `tauri-plugin-pty` + `tauri-pty` npm | Spawns user's default shell in project directory |
| OS Notifications | `tauri-plugin-notification` | Fires on new comments, mentions, review requests |
| SQLite | `rusqlite` direct in Rust (preferred over `tauri-plugin-sql` for full control) | WAL mode for concurrent reads during PTY writes |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| React → Rust commands | `invoke()` via IPC | Synchronous from TS perspective; async Rust underneath |
| Rust → React push | `app_handle.emit()` events | Used for PTY output, notification badges, background fetch completion |
| Command → Service | Direct function call (Rust) | Services injected via `tauri::State` |
| Service → DB | `rusqlite` query functions in `db/queries/` | Services never write raw SQL; go through query module |
| Service → gh CLI | `tauri-plugin-shell` or `std::process::Command` in Rust | Shell plugin preferred (handles permissions + capability system) |
| Forge trait → Implementation | Rust trait dispatch | Commands call `forge.fetch_issues()` — works with any forge impl |

## Build Order Implications

This architecture has hard dependencies that dictate phase sequencing:

```
1. Shell (Tauri scaffold + SQLite + db migrations)
        ↓
2. GitHub layer (gh CLI service + issue fetch + cache)
        ↓ (parallel)
3a. PTY terminal (plugin-pty + xterm.js + session start/end)
3b. Issue UI (list, filters, detail, markdown render)
        ↓
4. Session logging (I/O capture, buffered write, heuristic summary)
        ↓
5. Focus workspace (split-pane composing issue detail + terminal + session)
        ↓
6. Analytics (queries on accumulated session + issue data)
```

PTY and Issue UI can build in parallel once the foundation (scaffold + DB + GitHub service) is solid. Analytics is last because it requires real data to validate.

## Sources

- [Tauri 2.x Architecture](https://v2.tauri.app/concept/architecture/) — official, HIGH confidence
- [Tauri State Management](https://v2.tauri.app/develop/state-management/) — official, HIGH confidence
- [Tauri Calling Rust (Commands)](https://v2.tauri.app/develop/calling-rust/) — official, HIGH confidence
- [Tauri Shell Plugin](https://v2.tauri.app/plugin/shell/) — official, HIGH confidence
- [tauri-plugin-pty on GitHub](https://github.com/Tnze/tauri-plugin-pty) — community, MEDIUM confidence (active 2025)
- [Zustand Multi-Window State Sync](https://www.gethopp.app/blog/tauri-window-state-sync) — community blog, MEDIUM confidence
- [Global State Management Pattern](https://github.com/robosushie/tauri-global-state-management) — community reference impl, MEDIUM confidence
- [SQLite in Tauri (rusqlite)](https://github.com/RandomEngy/tauri-sqlite) — community reference, MEDIUM confidence

---
*Architecture research for: Tauri 2.x desktop app with embedded PTY terminals and GitHub integration*
*Researched: 2026-03-28*
