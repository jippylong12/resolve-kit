# ResolveKit

## What This Is

A cross-platform desktop application that gives developers organized workspaces, embedded terminals, and full session tracking for resolving GitHub issues across multiple projects using the tools they already have (`gh`, `claude-code`). Built with Tauri 2.x (Rust backend + React/TypeScript frontend).

## Core Value

Developers can work on GitHub issues in organized, tracked workspaces with embedded terminals — every command, every Claude interaction, every file change is captured and associated with the issue it belongs to.

## Requirements

### Validated

- ✓ Detect `gh` and `claude` CLIs on system PATH; guide installation if missing — Phase 1
- ✓ SQLite local storage with versioned schema migrations — Phase 1
- ✓ Light/dark theming with persistence — Phase 1
- ✓ Keyboard shortcuts throughout the app — Phase 1

### Active
- [ ] Add projects by GitHub repo URL (watch only / clone / fork+clone)
- [ ] Project dashboard with grid/list of registered projects, open issue counts, last activity
- [ ] Fetch and cache issues from GitHub GraphQL API with pagination and rate limiting
- [ ] Issue list with filters (label, assignee, milestone, state, date range, keyword) and sort
- [ ] Issue detail view with rendered Markdown body, comment thread, linked PRs, labels
- [ ] Focus mode: split-pane workspace with issue detail + terminal + action bar
- [ ] Create branch, open in editor, create PR, comment on issues via `gh` CLI
- [ ] Embedded PTY terminals (portable-pty + xterm.js) scoped to project directory
- [ ] Multiple terminal tabs per workspace
- [ ] Session logging: capture all terminal I/O and associate with current issue
- [ ] Session lifecycle: start, end, auto-summarize (commands extracted, files changed, branches, PRs)
- [ ] Session history view: browse past sessions per issue with searchable logs
- [ ] Post session summary as GitHub comment
- [ ] Session summaries: heuristics by default (regex + git diff), opt-in claude CLI-powered summaries
- [ ] Per-project analytics: issue velocity, time-to-close, label distribution
- [ ] Cross-project aggregate dashboard with productivity trends
- [ ] Personal contribution tracking (issues resolved, PRs merged, streak)
- [ ] Notification polling for new comments, mentions, review requests with OS notifications
- [ ] SQLite local storage for issues, comments, session logs, analytics snapshots
- [ ] Installer builds for macOS (.dmg), Windows (.msi), Linux (.AppImage/.deb)

### Out of Scope

- GitLab / Bitbucket support — architecture should be modular (forge trait) but only GitHub for v1
- Real-time chat — not core to issue resolution workflow
- Video in issues — storage/bandwidth complexity, not needed
- Team/SaaS features — shared dashboards, assignment coordination deferred to post-v1
- Plugin system — community extensions deferred to post-v1
- OAuth flow / separate API keys — piggyback on existing `gh` and `claude` CLI auth
- Mobile app — desktop-first

## Context

- Developer builds this for personal use first, will open-source
- No separate API keys or OAuth — ResolveKit leverages existing CLI authentication
- `gh` CLI provides structured JSON output for reliable parsing
- `portable-pty` (Rust) + `xterm.js` (frontend) is the industry-standard approach for embedded terminals
- Session logs can grow large — will need retention/compression strategy
- GitHub GraphQL API for bulk data fetching, `gh` CLI for authenticated actions
- Tauri 2.x is stable, ships production apps on all three platforms with ~5-10MB binary size

## Constraints

- **Framework**: Tauri 2.x — lightweight, native, Rust backend with web frontend
- **Backend**: Rust — performance, safety, first-class process/CLI/PTY handling
- **Frontend**: React 18 + TypeScript + Tailwind CSS + Zustand
- **Database**: SQLite via rusqlite — embedded, zero-config, local-only
- **Terminal**: xterm.js (frontend) + portable-pty (backend)
- **Charts**: Recharts or Chart.js for analytics
- **Dependencies**: Requires `gh` CLI installed and authenticated; `claude` CLI optional but recommended

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Tauri 2.x over Electron | ~5-10MB vs ~150MB+ binary, native Rust backend for PTY/CLI handling | — Pending |
| Wrap CLIs instead of calling APIs directly | Users already have `gh` and `claude` authenticated; no extra auth flow needed | — Pending |
| SQLite for local storage | Zero-config, fast, embedded — no external database dependency | — Pending |
| Heuristics-first session summaries | No API cost by default; claude-powered summaries opt-in for important sessions | — Pending |
| GitHub-only for v1 | Focus on one forge done well; modular architecture allows adding others later | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-03-28 after Phase 1 completion*
