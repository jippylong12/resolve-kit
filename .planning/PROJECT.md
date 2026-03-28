# ResolveKit

## What This Is

A cross-platform desktop application that gives developers organized workspaces, embedded terminals, and full session tracking for resolving GitHub issues across multiple projects using the tools they already have (`gh`, `claude-code`). Built with Tauri 2.x (Rust backend + React/TypeScript frontend). Shipped v1.0 with 6 phases, 39 plans, 84+ tests.

## Core Value

Developers can work on GitHub issues in organized, tracked workspaces with embedded terminals — every command, every Claude interaction, every file change is captured and associated with the issue it belongs to.

## Requirements

### Validated

- ✓ Detect `gh` and `claude` CLIs on system PATH; guide installation if missing — v1.0
- ✓ SQLite local storage with versioned schema migrations — v1.0
- ✓ Light/dark theming with persistence — v1.0
- ✓ Keyboard shortcuts throughout the app — v1.0
- ✓ Add projects by GitHub repo URL (watch only / clone / fork+clone) — v1.0
- ✓ Project dashboard with grid/list, open issue counts, last activity, health indicator, progress bar — v1.0
- ✓ Fetch and cache issues from GitHub GraphQL API with pagination — v1.0
- ✓ Issue list with filters and sort, dual view (table + kanban) — v1.0
- ✓ Issue detail with rendered Markdown, comment thread, linked PRs, labels — v1.0
- ✓ Focus mode: split-pane workspace with issue detail + terminal + action bar — v1.0
- ✓ Create branch, open in editor, create PR, comment on issues via `gh` CLI — v1.0
- ✓ Embedded PTY terminals (tauri-plugin-pty + xterm.js) with multiple tabs — v1.0
- ✓ Session logging: capture all terminal I/O, associate with issue, heuristic summaries — v1.0
- ✓ Session history view with searchable logs, post summary as GitHub comment — v1.0
- ✓ Claude CLI-powered summaries as opt-in setting — v1.0
- ✓ Per-project and cross-project analytics with Recharts — v1.0
- ✓ Personal contribution tracking (issues resolved, PRs merged, streak) — v1.0
- ✓ Notification polling for @mentions and review requests with OS notifications — v1.0
- ✓ Installer builds for all platforms with auto-update support — v1.0

### Active

(Planning next milestone)

### Out of Scope

- GitLab / Bitbucket support — architecture should be modular (forge trait) but only GitHub for now
- Real-time chat — not core to issue resolution workflow
- Team/SaaS features — shared dashboards, assignment coordination
- Plugin system — community extensions
- Mobile app — desktop-first

## Context

- v1.0 shipped with ~45,000 LOC across 257 files (Rust + TypeScript)
- Tech stack: Tauri 2.x, React 19, TypeScript, Tailwind CSS v4, Zustand, TanStack Query, SQLite (sqlx), Recharts 3.x
- 84+ automated tests (vitest + cargo test)
- 144 git commits in a single session
- Developer uses this for personal workflow; planning to open-source

## Constraints

- **Framework**: Tauri 2.x — lightweight, native, Rust backend with web frontend
- **Backend**: Rust — performance, safety, first-class process/CLI/PTY handling
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Zustand
- **Database**: SQLite via sqlx — embedded, zero-config, local-only
- **Terminal**: xterm.js v6 (frontend) + tauri-plugin-pty (backend)
- **Charts**: Recharts 3.x for analytics
- **Dependencies**: Requires `gh` CLI installed and authenticated; `claude` CLI optional but recommended

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Tauri 2.x over Electron | ~5-10MB vs ~150MB+ binary, native Rust backend for PTY/CLI handling | ✓ Good |
| Wrap CLIs instead of calling APIs directly | Users already have `gh` and `claude` authenticated; no extra auth flow needed | ✓ Good |
| SQLite via sqlx (not tauri-plugin-sql) | Direct sqlx pool for session logging performance; tauri-plugin-sql API too limited | ✓ Good |
| Heuristics-first session summaries | No API cost by default; claude-powered summaries opt-in | ✓ Good |
| GitHub-only for v1 | Focus on one forge done well | ✓ Good |
| tauri-plugin-pty (invoke-loop, not Channels) | Plugin handles PTY streaming internally; no custom Channel scaffolding needed | ✓ Good |
| react-resizable-panels for focus mode | Lightweight, autoSaveId per-issue, well-maintained | ✓ Good |
| Amber (#F59E0B) accent color | Warm, uncommon in dev tools, distinctive identity | ✓ Good |
| Dual view (table + kanban) for issues | User requested both; switchable via settings | ✓ Good |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition:**
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone:**
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-03-28 after v1.0 milestone*
