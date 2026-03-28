# Phase 4: Session Logging - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Every terminal session is automatically captured, associated with an issue, summarized via heuristics, and browsable in session history. This is the core differentiator — no competitor captures per-issue terminal I/O records.

</domain>

<decisions>
## Implementation Decisions

### Session Capture & Storage
- Buffer flush: batch every 5 seconds or 4KB, whichever comes first
- Password scrubbing: regex-based scrub of common password prompts (sudo, ssh, gpg) before SQLite write
- Session auto-start: triggered when user enters focus mode for an issue (ties to Phase 5 focus workspace)
- Storage format: raw terminal output in TEXT column + extracted commands in JSON array column

### Session Summary & History UI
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

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/stores/terminal.store.ts` — tab lifecycle, can extend with session association
- `src/components/terminal/TerminalPane.tsx` — PTY I/O stream hooks, onData callback
- `src-tauri/src/commands/` — Rust command pattern
- `src-tauri/migrations/` — SQLite migration pattern
- `src/bindings.ts` — IPC wrapper pattern

### Established Patterns
- tauri-specta for type-safe IPC
- Zustand stores for client state
- TanStack Query for data fetching
- vitest + testing-library for tests

### Integration Points
- TerminalPane onData callback — tap into PTY I/O stream for capture
- terminal.store.ts — extend with session tracking state
- SQLite — new migration for work_sessions table
- Focus mode (Phase 5) — session auto-start trigger point
- `gh issue comment` — for posting session summary to GitHub

</code_context>

<specifics>
## Specific Ideas

- Session timer visible in UI during active session
- "End Session" button that triggers summary generation
- Session history as a tab or panel within issue detail view
- Keyboard shortcut to end current session

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
