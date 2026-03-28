# Requirements: ResolveKit

**Defined:** 2026-03-28
**Core Value:** Developers can work on GitHub issues in organized, tracked workspaces with embedded terminals — every command, every Claude interaction, every file change is captured and associated with the issue.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Foundation

- [x] **FOUND-01**: App detects `gh` CLI on system PATH and reports auth status on launch
- [x] **FOUND-02**: App detects `claude` CLI on system PATH (optional, not blocking)
- [x] **FOUND-03**: App guides user through installation if `gh` or `claude` is missing
- [x] **FOUND-04**: SQLite database initialized with versioned schema migrations on first launch
- [x] **FOUND-05**: App shell renders with sidebar navigation, routing between views

### Projects

- [x] **PROJ-01**: User can add a project by pasting a GitHub repo URL
- [x] **PROJ-02**: User can choose watch-only, clone, or fork+clone when adding a project
- [x] **PROJ-03**: User can remove a registered project
- [x] **PROJ-04**: Project dashboard displays grid/list of all projects with name, owner, description
- [x] **PROJ-05**: Project cards show open issue count, PR count, and last activity timestamp
- [x] **PROJ-06**: Background sync fetches all open issues via GitHub GraphQL API on project add
- [x] **PROJ-07**: Issues are cached in SQLite for offline browsing and instant search

### Issues

- [x] **ISSU-01**: User can view a filterable, sortable list of issues per project
- [x] **ISSU-02**: Filters include: label, assignee, milestone, state, date range, keyword search
- [x] **ISSU-03**: User can view full issue detail with rendered GitHub-Flavored Markdown body
- [x] **ISSU-04**: Issue detail shows comment thread, linked PRs, labels, assignees, milestone
- [x] **ISSU-05**: User can comment on an issue directly from the app via `gh issue comment`

### Terminal

- [x] **TERM-01**: User can open an embedded PTY terminal scoped to a project's local directory
- [x] **TERM-02**: Terminal renders correctly via xterm.js with proper TERM env var and shell integration
- [x] **TERM-03**: User can open multiple terminal tabs per workspace
- [x] **TERM-04**: Terminal supports resize, copy/paste, scrollback buffer
- [x] **TERM-05**: PTY streaming uses Tauri Channels (not emit) for stability
- [x] **TERM-06**: PATH is inherited correctly on macOS/Windows GUI launch (fix-path-env-rs)

### Sessions

- [x] **SESS-01**: Work session starts automatically when user enters focus mode for an issue
- [x] **SESS-02**: All terminal I/O (stdin/stdout/stderr) is captured and stored per session
- [x] **SESS-03**: Session is associated with the active issue in focus mode
- [x] **SESS-04**: User can end a session manually; session timer tracks duration
- [x] **SESS-05**: Session auto-summarizes on end: commands extracted, files changed (git diff), branches created, PRs opened
- [x] **SESS-06**: Session summary uses heuristics by default (regex + git diff)
- [x] **SESS-07**: User can opt-in to claude CLI-powered summaries via settings
- [x] **SESS-08**: User can browse session history for any issue with timestamps and summaries
- [x] **SESS-09**: Session logs are searchable by keyword
- [x] **SESS-10**: User can post a session summary as a GitHub comment with one click

### Workspace

- [x] **WORK-01**: Focus mode displays split-pane: issue detail panel + terminal panel
- [x] **WORK-02**: Panels are resizable
- [x] **WORK-03**: Action bar provides: create branch, open in editor, create PR, comment
- [x] **WORK-04**: Create branch wraps `gh issue develop {number}`
- [x] **WORK-05**: Create PR wraps `gh pr create`
- [x] **WORK-06**: Open in editor launches configured editor at repo path

### Analytics

- [x] **ANAL-01**: Per-project analytics: issue velocity (opened vs closed over time)
- [x] **ANAL-02**: Per-project analytics: average time-to-close
- [x] **ANAL-03**: Per-project analytics: label distribution chart
- [x] **ANAL-04**: Cross-project aggregate dashboard showing all projects with productivity trends
- [x] **ANAL-05**: Personal contribution tracking: issues resolved, PRs merged, contribution streak

### Notifications

- [x] **NOTF-01**: App polls GitHub for new comments on tracked issues
- [x] **NOTF-02**: App polls for @mentions and review requests
- [x] **NOTF-03**: OS-level notifications via Tauri notification API
- [x] **NOTF-04**: Notification center view showing recent activity across all projects

### Polish

- [x] **POLI-01**: Light and dark theme with persisted preference
- [x] **POLI-02**: Keyboard shortcuts throughout the app with discoverable help overlay (`?` key)
- [x] **POLI-03**: Installer builds for macOS (.dmg), Windows (.msi), Linux (.AppImage/.deb)
- [x] **POLI-04**: Auto-update support via Tauri updater plugin

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Multi-Forge

- **FORGE-01**: Abstract GitHub-specific code behind a forge trait for future GitLab/Bitbucket support
- **FORGE-02**: GitLab issue integration via forge trait

### Team

- **TEAM-01**: Shared project lists across team members
- **TEAM-02**: Team dashboards with assignment coordination

### Extensions

- **EXT-01**: Plugin system for community extensions
- **EXT-02**: Custom terminal profiles

### Storage

- **STOR-01**: Session log retention policies (auto-prune after configurable period)
- **STOR-02**: Session log compression for old sessions

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Real-time WebSocket issue sync | Massive infrastructure complexity for local-first app; polling covers 99% of use case |
| Built-in code editor | Reinventing VS Code is months of work and always worse; developers have editors they love |
| OAuth flow / separate API keys | Piggyback on `gh` CLI auth — zero friction, zero credential management |
| Mobile companion app | Desktop-first, done right; mobile multiplies scope for minimal v1 value |
| AI auto-triage / auto-assign | Without org context, AI triage is noise; claude CLI only for session summaries |
| Video/image attachment handling | Storage complexity not core to issue resolution; link to GitHub web for rich media |
| GitLab / Bitbucket in v1 | GitHub focus must be rock solid first; modular architecture allows adding later |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| FOUND-01 | Phase 1 | Complete |
| FOUND-02 | Phase 1 | Complete |
| FOUND-03 | Phase 1 | Complete |
| FOUND-04 | Phase 1 | Complete |
| FOUND-05 | Phase 1 | Complete |
| POLI-01 | Phase 1 | Complete |
| POLI-02 | Phase 1 | Complete |
| PROJ-01 | Phase 2 | Complete |
| PROJ-02 | Phase 2 | Complete |
| PROJ-03 | Phase 2 | Complete |
| PROJ-04 | Phase 2 | Complete |
| PROJ-05 | Phase 2 | Complete |
| PROJ-06 | Phase 2 | Complete |
| PROJ-07 | Phase 2 | Complete |
| ISSU-01 | Phase 2 | Complete |
| ISSU-02 | Phase 2 | Complete |
| ISSU-03 | Phase 2 | Complete |
| ISSU-04 | Phase 2 | Complete |
| ISSU-05 | Phase 2 | Complete |
| TERM-01 | Phase 3 | Complete |
| TERM-02 | Phase 3 | Complete |
| TERM-03 | Phase 3 | Complete |
| TERM-04 | Phase 3 | Complete |
| TERM-05 | Phase 3 | Complete |
| TERM-06 | Phase 3 | Complete |
| SESS-01 | Phase 4 | Complete |
| SESS-02 | Phase 4 | Complete |
| SESS-03 | Phase 4 | Complete |
| SESS-04 | Phase 4 | Complete |
| SESS-05 | Phase 4 | Complete |
| SESS-06 | Phase 4 | Complete |
| SESS-07 | Phase 4 | Complete |
| SESS-08 | Phase 4 | Complete |
| SESS-09 | Phase 4 | Complete |
| SESS-10 | Phase 4 | Complete |
| WORK-01 | Phase 5 | Complete |
| WORK-02 | Phase 5 | Complete |
| WORK-03 | Phase 5 | Complete |
| WORK-04 | Phase 5 | Complete |
| WORK-05 | Phase 5 | Complete |
| WORK-06 | Phase 5 | Complete |
| NOTF-01 | Phase 5 | Complete |
| NOTF-02 | Phase 5 | Complete |
| NOTF-03 | Phase 5 | Complete |
| NOTF-04 | Phase 5 | Complete |
| ANAL-01 | Phase 6 | Complete |
| ANAL-02 | Phase 6 | Complete |
| ANAL-03 | Phase 6 | Complete |
| ANAL-04 | Phase 6 | Complete |
| ANAL-05 | Phase 6 | Complete |
| POLI-03 | Phase 6 | Complete |
| POLI-04 | Phase 6 | Complete |

**Coverage:**
- v1 requirements: 52 total
- Mapped to phases: 52
- Unmapped: 0

---
*Requirements defined: 2026-03-28*
*Last updated: 2026-03-28 after roadmap creation — all 52 requirements mapped*
