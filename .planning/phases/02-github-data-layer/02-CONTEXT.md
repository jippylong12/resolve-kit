# Phase 2: GitHub Data Layer - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can add GitHub projects by URL, browse them on a dashboard with issue/PR counts, and drill into individual projects to view, filter, and interact with issues. All data is fetched via GitHub GraphQL API and cached in SQLite for offline access. This phase delivers the full GitHub data layer and the UI to consume it.

</domain>

<decisions>
## Implementation Decisions

### Project Dashboard Layout
- Card grid layout (responsive, 3-4 columns) — standard for project overviews
- Project card content: name, owner, description (truncated), open issues count, PR count, last activity, health indicator (stale issues), completion progress bar (closed/total issues)
- Add project flow: modal dialog with URL input + clone mode selection (watch/clone/fork+clone)
- Empty dashboard state: centered prompt "No projects yet" + "Add Project" button

### Issue List & Filtering
- Dual view: table rows AND kanban board, switchable via settings (persisted preference)
- Table view: columns for title, labels, assignee, updated — scannable at scale
- Kanban view: columns by state or label grouping
- Filter bar above list with dropdowns/chips — Linear-style
- Default sort: updated desc (most recent first) with ability to change sort field and direction
- Virtualized list (TanStack Virtual) for table view — handles 1000+ issues smoothly

### Issue Detail & Comments
- Markdown renderer: react-markdown + remark-gfm — lightweight, well-maintained
- Comment compose: GitHub-style Markdown textarea with Write/Preview tabs at bottom of comment thread
- Linked PRs: badge list below issue metadata (PR #number + status)
- Issue detail layout: full-width content area with metadata sidebar (labels, assignees, milestone)

### Claude's Discretion
- GraphQL query structure and pagination strategy
- SQLite schema for issues, comments, labels, milestones
- Cache invalidation strategy (polling interval, stale data handling)
- Kanban board grouping logic (by state vs label)
- Exact filter chip UI implementation details

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/stores/cli.store.ts` — Zustand store pattern to follow for project/issue stores
- `src/components/Sidebar.tsx` + `NavItem.tsx` — established component patterns
- `src/bindings.ts` — tauri-specta IPC pattern for new commands
- `src-tauri/src/commands/cli_detect.rs` — Rust command pattern for new GitHub commands
- `src-tauri/migrations/001_initial.sql` — has `projects` table already; needs `issues`, `comments`, `labels` tables
- shadcn components: button, dialog, badge, tooltip, separator, sonner, sheet
- Tailwind v4 with amber accent, dark/light themes established

### Established Patterns
- Zustand for client state
- TanStack Query for server state (installed in Phase 1)
- tauri-specta for type-safe IPC
- createHashRouter for routing
- vitest + testing-library for tests

### Integration Points
- Projects route stub at `src/routes/projects.tsx` — replace with full dashboard
- Settings route at `src/routes/settings.tsx` — add view preference toggle (table/kanban)
- SQLite via tauri-plugin-sql — add new tables via migration
- `gh` CLI via tauri-plugin-shell — for `gh repo view`, `gh issue list`, `gh issue comment`

</code_context>

<specifics>
## Specific Ideas

- Use `gh repo view {url} --json name,owner,description` for project validation on add
- Use GitHub GraphQL API (via octocrab or gh CLI) for bulk issue fetching with pagination
- Comment compose should match GitHub's exact pattern: Write tab + Preview tab
- Health indicator: flag issues with no activity in 30+ days as stale
- Completion progress: simple bar showing closed/total issues ratio

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
