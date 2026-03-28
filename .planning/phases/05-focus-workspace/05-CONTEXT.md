# Phase 5: Focus Workspace - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Users work on issues in a split-pane workspace combining issue detail, embedded terminal, and gh-backed actions. OS notifications keep them informed of new activity. This is the integration surface that brings together everything from Phases 1-4.

</domain>

<decisions>
## Implementation Decisions

### Focus Mode Layout
- Horizontal split: issue detail left, terminal right
- Default split ratio: 50/50
- Resize: draggable divider with visible handle
- Entry point: "Focus" button on issue detail page enters split-pane mode

### Action Bar
- Create branch: wraps `gh issue develop {number}`
- Create PR: wraps `gh pr create`
- Open in editor: launches configured editor at repo path
- Comment: inline in issue detail (already built in Phase 2)

### Notifications
- Poll interval: 60 seconds
- Grouping: by project, show count per project
- OS notification trigger: only @mentions and review requests (high signal)
- Notification center: chronological list with project grouping headers

### Claude's Discretion
- Split pane implementation library (react-resizable-panels or custom)
- Notification polling architecture (background interval vs Tauri timer)
- Editor detection and launch mechanism
- Action bar button layout and icons

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/components/issues/IssueDetail.tsx` — full issue detail with metadata sidebar
- `src/components/terminal/TerminalPanel.tsx` — tab strip + terminal panes
- `src/stores/session.store.ts` — session auto-start on focus mode entry
- `src-tauri/src/commands/issues.rs` — post_comment already implemented
- `src-tauri/src/commands/projects.rs` — project metadata for notification context
- All shadcn components from Phases 1-2

### Established Patterns
- Zustand stores, TanStack Query, tauri-specta IPC
- `gh` CLI via tauri-plugin-shell for authenticated actions

### Integration Points
- Issue detail route — add "Focus" button that enters split-pane mode
- TerminalPanel — mount in right pane of focus workspace
- Session store — auto-starts on focus mode entry (already wired in Phase 4)
- Sidebar — Notifications nav item already exists
- `src/routes/notifications.tsx` — replace stub with notification center

</code_context>

<specifics>
## Specific Ideas

- Use react-resizable-panels for the split pane (lightweight, well-maintained)
- Notification badge on sidebar Bell icon showing unread count
- `gh issue develop` for branch creation (creates branch linked to issue)
- Editor launch via `$EDITOR` env var or configured path in settings

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
