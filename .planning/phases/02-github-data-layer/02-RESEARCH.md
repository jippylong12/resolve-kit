# Phase 2: GitHub Data Layer - Research

**Researched:** 2026-03-28
**Domain:** GitHub GraphQL API + SQLite caching + React issue list/detail UI
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **Project Dashboard Layout:** Card grid (responsive 3-4 columns). Card content: name, owner, description (truncated), open issues count, PR count, last activity, health indicator (stale issues), completion progress bar. Add project via modal with URL input + clone mode selection. Empty state: centered "No projects yet" + "Add Project" button.
- **Issue List & Filtering:** Dual view — table rows AND kanban board, switchable via settings (persisted). Table: title, labels, assignee, updated columns. Kanban: by state or label grouping. Filter bar with dropdowns/chips (Linear-style). Default sort: updated desc. Virtualized list (TanStack Virtual) for table view.
- **Issue Detail & Comments:** react-markdown + remark-gfm for rendering. Comment compose with Write/Preview tabs (GitHub-style). Linked PRs as badge list below metadata. Detail layout: full-width content + metadata sidebar (labels, assignees, milestone).

### Claude's Discretion
- GraphQL query structure and pagination strategy
- SQLite schema for issues, comments, labels, milestones
- Cache invalidation strategy (polling interval, stale data handling)
- Kanban board grouping logic (by state vs label)
- Exact filter chip UI implementation details

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PROJ-01 | User can add a project by pasting a GitHub repo URL | `gh repo view {url} --json` for validation; modal + URL parsing |
| PROJ-02 | User can choose watch-only, clone, or fork+clone when adding a project | Mode enum in SQLite; `gh repo clone` / `gh repo fork` via tauri-plugin-shell |
| PROJ-03 | User can remove a registered project | DELETE cascade in SQLite; Zustand store remove action |
| PROJ-04 | Project dashboard displays grid/list of all projects with name, owner, description | Card grid UI; data from SQLite via TanStack Query |
| PROJ-05 | Project cards show open issue count, PR count, and last activity timestamp | Aggregated from cached issues table; denormalized counts on project row |
| PROJ-06 | Background sync fetches all open issues via GitHub GraphQL API on project add | octocrab graphql cursor pagination loop; spawned as Tauri async command |
| PROJ-07 | Issues are cached in SQLite for offline browsing and instant search | LIKE-based keyword search; FTS5 virtual table optional enhancement |
| ISSU-01 | User can view a filterable, sortable list of issues per project | TanStack Virtual + TanStack Query; SQL WHERE clause filters |
| ISSU-02 | Filters include: label, assignee, milestone, state, date range, keyword search | SQL parameterized WHERE; many-to-many label/assignee join tables |
| ISSU-03 | User can view full issue detail with rendered GitHub-Flavored Markdown body | react-markdown 10.1.0 + remark-gfm 4.0.1 |
| ISSU-04 | Issue detail shows comment thread, linked PRs, labels, assignees, milestone | Comments cached in SQLite; linked PRs fetched via GraphQL timelineItems |
| ISSU-05 | User can comment on an issue via `gh issue comment` | tauri-plugin-shell Command.create('gh', [...]).execute() |
</phase_requirements>

---

## Summary

Phase 2 adds the GitHub data layer on top of the Phase 1 foundation. The core pattern is: Rust async command fetches data from GitHub via `octocrab.graphql()` using a token obtained from `gh auth token`, stores everything in SQLite (new migration 002), and exposes typed Tauri commands consumed by TanStack Query on the frontend. The frontend renders a project grid, a virtualized/kanban issue list, and a full issue detail view.

The tech choices are already locked by CONTEXT.md and CLAUDE.md. The key design decisions left to Claude's discretion are the GraphQL query shape, the SQLite schema (especially many-to-many for labels/assignees), and the cache invalidation approach. Research confirms all locked libraries are current and compatible with the existing stack.

Two things need attention during planning: (1) octocrab must be added to Cargo.toml — it is NOT in the project yet; (2) the kanban view requires `@dnd-kit/core` + `@dnd-kit/sortable` for drag-and-drop, which are also not yet installed.

**Primary recommendation:** Use octocrab's `graphql()` method with cursor pagination to bulk-fetch issues; store them in SQLite with a normalized schema (issues + issue_labels + issue_assignees join tables); expose Rust commands for list/detail queries that accept filter parameters; render with TanStack Virtual (table) + dnd-kit (kanban).

---

## Standard Stack

### Core (all verified against npm registry / crates.io on 2026-03-28)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| octocrab | 0.44.1 | GitHub GraphQL + REST Rust client | Already in STACK.md; handles auth, pagination, rate limits |
| @tanstack/react-virtual | 3.13.23 | Virtualize 1000+ issue rows | Locked in CONTEXT.md; headless, works with any markup |
| react-markdown | 10.1.0 | Render issue body + comments as GFM | Locked in CONTEXT.md; uses unified AST, no dangerouslySetInnerHTML |
| remark-gfm | 4.0.1 | GitHub Flavored Markdown (tables, task lists, strikethrough) | Companion plugin to react-markdown; mandatory for GitHub issue bodies |
| @dnd-kit/core | 6.3.1 | Drag-and-drop engine for kanban | Industry standard; accessibility-first; used by shadcn kanban blocks |
| @dnd-kit/sortable | 10.0.0 | Sortable list/column abstraction over dnd-kit/core | Provides `useSortable` hook — the right abstraction for kanban columns |
| @dnd-kit/utilities | 3.2.2 | CSS transform helpers for drag items | Required companion for dnd-kit/sortable |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| react-syntax-highlighter | 16.1.1 | Code block syntax highlighting in Markdown | Issue bodies with code fences; use Prism theme matching app dark/light mode |
| rehype-raw | 7.0.0 | Allow raw HTML in Markdown (GitHub renders some HTML in issues) | Only needed if GitHub issue bodies contain raw HTML — include by default |

### Not Adding (already in project)
- `@tanstack/react-query` 5.95.2 — installed, use for all Tauri command data fetching
- `zustand` 5.0.12 — installed, use for project/issue/UI stores
- `tauri-plugin-shell` — installed, use for `gh issue comment` and `gh auth token`
- `tauri-plugin-sql` — installed, use for SQLite migrations and queries

### Installation

```bash
# Frontend — new packages
pnpm add @tanstack/react-virtual react-markdown remark-gfm react-syntax-highlighter rehype-raw @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
pnpm add -D @types/react-syntax-highlighter
```

```toml
# src-tauri/Cargo.toml — add octocrab
[dependencies]
octocrab = "0.44"
tokio = { version = "1", features = ["full"] }   # likely already pulled in by tauri, but declare explicitly
```

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── routes/
│   ├── projects.tsx           # Full dashboard (replaces stub)
│   └── projects/
│       ├── [id].tsx           # Project detail + issue list
│       └── [id]/
│           └── issues/
│               └── [number].tsx  # Issue detail
├── stores/
│   ├── projects.store.ts      # Project list, active project
│   └── issues.store.ts        # Issue filters, view mode (table/kanban), sort
├── components/
│   ├── projects/
│   │   ├── ProjectCard.tsx
│   │   ├── AddProjectModal.tsx
│   │   └── ProjectGrid.tsx
│   ├── issues/
│   │   ├── IssueTable.tsx          # TanStack Virtual table
│   │   ├── IssueKanban.tsx         # dnd-kit kanban
│   │   ├── IssueFilterBar.tsx      # Linear-style filter chips
│   │   ├── IssueDetail.tsx         # Full detail view
│   │   ├── IssueMarkdown.tsx       # Wrapper around react-markdown
│   │   └── CommentComposer.tsx     # Write/Preview tabs
│   └── ui/                         # Existing shadcn components
src-tauri/
├── src/
│   └── commands/
│       ├── projects.rs        # add_project, remove_project, list_projects
│       └── issues.rs          # sync_issues, list_issues, get_issue, get_comments
└── migrations/
    ├── 001_initial.sql        # Existing
    └── 002_github_data.sql    # New: issues, comments, labels, milestones, join tables
```

### Pattern 1: Auth Token Handoff — gh CLI to octocrab

The project must never implement OAuth. Instead, retrieve the gh token at runtime and pass it to octocrab.

```rust
// src-tauri/src/commands/issues.rs
use tauri_plugin_shell::ShellExt;

async fn get_gh_token(app: &tauri::AppHandle) -> crate::Result<String> {
    let output = app
        .shell()
        .command("gh")
        .args(["auth", "token"])
        .output()
        .await?;
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

async fn make_octocrab(token: String) -> octocrab::Result<octocrab::Octocrab> {
    octocrab::OctocrabBuilder::new()
        .personal_token(token)
        .build()
}
```

**Why:** `gh auth token` outputs the current token — no keychain parsing, no config file reading. Verified via GitHub CLI docs.

### Pattern 2: GraphQL Cursor Pagination for Issues

```rust
// Fetch all open issues with pagination
async fn fetch_all_issues(
    octo: &octocrab::Octocrab,
    owner: &str,
    repo: &str,
) -> octocrab::Result<Vec<serde_json::Value>> {
    let mut all_issues = Vec::new();
    let mut cursor: Option<String> = None;

    loop {
        let after_arg = cursor
            .as_deref()
            .map(|c| format!(", after: \"{}\"", c))
            .unwrap_or_default();

        let query = format!(r#"
          query($owner: String!, $repo: String!) {{
            repository(owner: $owner, name: $repo) {{
              issues(first: 100, states: OPEN{after_arg}) {{
                nodes {{
                  number
                  title
                  body
                  state
                  url
                  createdAt
                  updatedAt
                  closedAt
                  labels(first: 20) {{
                    nodes {{ id name color }}
                  }}
                  assignees(first: 10) {{
                    nodes {{ login avatarUrl }}
                  }}
                  milestone {{ id title dueOn }}
                  comments {{ totalCount }}
                  timelineItems(first: 0, itemTypes: [CROSS_REFERENCED_EVENT]) {{
                    totalCount
                  }}
                }}
                pageInfo {{
                  hasNextPage
                  endCursor
                }}
              }}
            }}
          }}
        "#);

        let response: serde_json::Value = octo
            .graphql(&serde_json::json!({
                "query": query,
                "variables": { "owner": owner, "repo": repo }
            }))
            .await?;

        let issues_data = &response["data"]["repository"]["issues"];
        let nodes = issues_data["nodes"].as_array().cloned().unwrap_or_default();
        all_issues.extend(nodes);

        let has_next = issues_data["pageInfo"]["hasNextPage"].as_bool().unwrap_or(false);
        if !has_next {
            break;
        }
        cursor = issues_data["pageInfo"]["endCursor"].as_str().map(String::from);
    }

    Ok(all_issues)
}
```

**Rate limit:** GitHub allows up to 100 items per page on `issues` connection. At 100/page, a repo with 2000 issues needs 20 requests — well within the 5000 req/hr rate limit.

### Pattern 3: SQLite Schema (Migration 002)

```sql
-- .../migrations/002_github_data.sql

-- Extended projects metadata (add columns to existing table)
ALTER TABLE projects ADD COLUMN open_issue_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN pr_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN last_activity INTEGER;
ALTER TABLE projects ADD COLUMN sync_at INTEGER;

-- Labels (global, deduplicated by repo)
CREATE TABLE IF NOT EXISTS labels (
    id TEXT PRIMARY KEY,          -- GitHub node ID
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    UNIQUE(project_id, name)
);

-- Milestones
CREATE TABLE IF NOT EXISTS milestones (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    due_on INTEGER,
    state TEXT NOT NULL DEFAULT 'open'
);

-- Issues
CREATE TABLE IF NOT EXISTS issues (
    id TEXT PRIMARY KEY,          -- GitHub node ID
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    number INTEGER NOT NULL,
    title TEXT NOT NULL,
    body TEXT,
    state TEXT NOT NULL DEFAULT 'OPEN',
    url TEXT NOT NULL,
    author_login TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    closed_at INTEGER,
    comment_count INTEGER NOT NULL DEFAULT 0,
    milestone_id TEXT REFERENCES milestones(id),
    UNIQUE(project_id, number)
);

-- Many-to-many: issues <-> labels
CREATE TABLE IF NOT EXISTS issue_labels (
    issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    label_id TEXT NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
    PRIMARY KEY (issue_id, label_id)
);

-- Many-to-many: issues <-> assignees
CREATE TABLE IF NOT EXISTS issue_assignees (
    issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    login TEXT NOT NULL,
    avatar_url TEXT,
    PRIMARY KEY (issue_id, login)
);

-- Comments
CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    author_login TEXT,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

-- Indexes for common filter queries
CREATE INDEX IF NOT EXISTS idx_issues_project_state ON issues(project_id, state);
CREATE INDEX IF NOT EXISTS idx_issues_project_updated ON issues(project_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_issue_labels_label ON issue_labels(label_id);
CREATE INDEX IF NOT EXISTS idx_issue_assignees_login ON issue_assignees(login);
CREATE INDEX IF NOT EXISTS idx_comments_issue ON comments(issue_id, created_at ASC);
```

**Keyword search strategy:** Use `issues.title LIKE '%?%' OR issues.body LIKE '%?%'` for v1. FTS5 virtual table is a v2 enhancement — SQLite's LIKE on indexed columns is fast enough for repos with < 5K issues. The `tauri-plugin-sql` passes raw SQL, so a FTS5 `CREATE VIRTUAL TABLE` in a migration SQL string would work if needed, but it's out of scope for this phase.

### Pattern 4: Tauri Command → TanStack Query bridge

```typescript
// src/routes/projects/[id].tsx — example TanStack Query usage
import { useQuery } from "@tanstack/react-query";
import { commands } from "@/bindings";

export function useIssues(projectId: string, filters: IssueFilters) {
  return useQuery({
    queryKey: ["issues", projectId, filters],
    queryFn: () => commands.listIssues(projectId, filters),
    staleTime: 60_000,      // 60s — issues don't change second-to-second
    refetchOnWindowFocus: false,
  });
}
```

### Pattern 5: TanStack Virtual table row

```typescript
// Source: https://tanstack.com/virtual/latest/docs/framework/react/examples/fixed
import { useVirtualizer } from "@tanstack/react-virtual";

export function IssueTable({ issues }: { issues: Issue[] }) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: issues.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 52,   // fixed row height in px
    overscan: 10,
  });

  return (
    <div ref={parentRef} className="overflow-auto h-full">
      <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
        {virtualizer.getVirtualItems().map((virtualRow) => (
          <div
            key={virtualRow.key}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: `${virtualRow.size}px`,
              transform: `translateY(${virtualRow.start}px)`,
            }}
          >
            <IssueRow issue={issues[virtualRow.index]} />
          </div>
        ))}
      </div>
    </div>
  );
}
```

### Pattern 6: react-markdown with GFM + syntax highlighting

```typescript
// src/components/issues/IssueMarkdown.tsx
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark, oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { useUiStore } from "@/stores/ui.store";

export function IssueMarkdown({ body }: { body: string }) {
  const { theme } = useUiStore();

  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeRaw]}
      components={{
        code({ className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || "");
          const isBlock = !!match;
          return isBlock ? (
            <SyntaxHighlighter
              style={theme === "dark" ? oneDark : oneLight}
              language={match[1]}
              PreTag="div"
            >
              {String(children).replace(/\n$/, "")}
            </SyntaxHighlighter>
          ) : (
            <code className={className} {...props}>
              {children}
            </code>
          );
        },
      }}
    >
      {body}
    </Markdown>
  );
}
```

### Anti-Patterns to Avoid

- **Fetching issue detail on-demand from GitHub:** Always serve from SQLite cache. Only hit GitHub for initial sync and explicit refresh. Avoids rate limit exhaustion on large repos.
- **Storing all GraphQL response fields as JSON blob:** Normalize into relational tables. JSON blobs cannot be filtered with SQL WHERE clauses.
- **Running issue sync on the main thread:** Use `tauri::async_runtime::spawn` or an async Tauri command so the UI doesn't freeze during bulk import.
- **Re-fetching full issue list on every filter change:** Apply filters in SQL (parameterized WHERE) and return only matching rows. Do not fetch all issues and filter in JavaScript.
- **Mixing `@dnd-kit/core` 6.x with `@dnd-kit/react` 0.3.x:** These are separate major version lines. Use `@dnd-kit/core` 6.3.1 + `@dnd-kit/sortable` 10.0.0 + `@dnd-kit/utilities` 3.2.2 as a coherent set.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Virtualizing 1000+ issue rows | Manual window/scroll math | `@tanstack/react-virtual` useVirtualizer | Position calculation, overscan, resize, dynamic sizes — subtle bugs in custom implementations |
| GitHub Markdown rendering | Custom Markdown parser | react-markdown + remark-gfm | Handles GFM edge cases (task lists, autolink, footnotes), XSS-safe by default |
| GraphQL pagination loop | Custom fetch + cursor tracking | octocrab.graphql() in a loop | Auth headers, retry, deserialization — octocrab handles all |
| Drag-and-drop kanban | CSS drag events or HTML5 drag API | @dnd-kit/core + @dnd-kit/sortable | Accessibility (keyboard nav, screen reader announcements), touch support, collision detection |
| Syntax highlighting in Markdown | Manual regex / CSS-only | react-syntax-highlighter (Prism) | 200+ languages, theme system, tree-sitter quality tokenization |

**Key insight:** Every item in this list has subtle edge cases that surface at demo time — GFM tables with alignment, scroll position restoration after filter, touch drag on trackpad. Libraries absorb those edge cases.

---

## Common Pitfalls

### Pitfall 1: Migration ALTER TABLE on existing columns
**What goes wrong:** `ALTER TABLE projects ADD COLUMN` fails if the column already exists (SQLite returns an error, not a no-op).
**Why it happens:** SQLite does not support `ADD COLUMN IF NOT EXISTS` until version 3.37.0 (2021). Tauri ships with the system SQLite on some platforms; bundled SQLite via rusqlite's `bundled` feature guarantees a known version.
**How to avoid:** Use a single new migration file `002_github_data.sql`. Add all columns in one migration — never re-run it. Use `CREATE TABLE IF NOT EXISTS` for new tables. If a column must be conditional, check SQLite version or use a try/catch pattern in Rust before the migration.
**Warning signs:** App crashes on second launch with "duplicate column name" error.

### Pitfall 2: tauri-specta rc version does not support all serde types
**What goes wrong:** Complex Rust types (nested Vecs of structs, HashMap) may not generate correct TypeScript bindings with specta rc.21.
**Why it happens:** specta rc is not feature-complete. Known gap from Phase 1 decisions.
**How to avoid:** Keep Tauri command return types flat. Use `Vec<IssueRow>` where `IssueRow` is a simple named struct — not `Vec<HashMap<String, Value>>`. If a type can't be derived, serialize to `String` (JSON) and parse on the frontend.
**Warning signs:** `pnpm tauri dev` generates `unknown` types in bindings.ts.

### Pitfall 3: GitHub GraphQL rate limit — node limit vs request limit
**What goes wrong:** Even within 5000 req/hr, a deeply nested query can hit GitHub's node limit (500,000 nodes per hour).
**Why it happens:** Each nested connection item counts as a node. A query fetching 100 issues × 20 labels × comments is expensive.
**How to avoid:** Fetch issues list with minimal fields (no comments body). Fetch comments only when user opens issue detail. This is the correct pattern anyway — lazy load detail data.
**Warning signs:** GitHub returns `{ errors: [{ type: "MAX_NODE_LIMIT_EXCEEDED" }] }` in GraphQL response.

### Pitfall 4: gh CLI not on PATH in Tauri GUI launch context
**What goes wrong:** `gh auth token` returns empty string or "command not found" in production build even though `gh` works in terminal.
**Why it happens:** macOS/Windows GUI apps inherit a minimal PATH that doesn't include Homebrew/scoop paths. This was the motivation for `fix-path-env` in Phase 1.
**How to avoid:** Phase 1 already calls `fix_path_env::fix()` as the first line of `run()`. This is the existing mitigation. No additional action needed — but verify `gh` detection passes before attempting `gh auth token`.
**Warning signs:** `detect_gh()` returns `found: true` in dev but `found: false` in production build.

### Pitfall 5: react-markdown v10 breaking change — named export
**What goes wrong:** `import ReactMarkdown from 'react-markdown'` throws a compile error or renders nothing.
**Why it happens:** react-markdown v10 changed to a named export `Markdown` (not default).
**How to avoid:** Use `import Markdown from 'react-markdown'` — v10 restored the default export. But the component name is `Markdown`, not `ReactMarkdown`. Double-check import matches the actual export.
**Warning signs:** TypeScript error "Module has no default export" or blank render.

### Pitfall 6: SQLite INTEGER for timestamps vs ISO strings
**What goes wrong:** GitHub returns ISO 8601 strings (`"2025-03-15T12:00:00Z"`). Storing as TEXT makes range queries verbose; storing as INTEGER (Unix epoch) enables simple `WHERE updated_at > ?` comparisons.
**Why it happens:** Type mismatch between GraphQL response and SQLite schema.
**How to avoid:** In Rust, parse ISO string to `DateTime<Utc>` (using `chrono` crate), then `.timestamp()` to i64 before INSERT. Return to frontend as epoch integer; convert to `Date` in TypeScript on display.
**Warning signs:** Date range filters not working, or "incorrect date comparison" bugs.

---

## Code Examples

### Add project validation via gh CLI

```rust
// src-tauri/src/commands/projects.rs
use tauri_plugin_shell::ShellExt;
use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Serialize, Deserialize, Type, Debug)]
pub struct RepoInfo {
    pub name: String,
    pub owner: String,   // owner.login from gh JSON
    pub description: Option<String>,
    pub url: String,
}

#[tauri::command]
#[specta::specta]
pub async fn validate_repo(app: tauri::AppHandle, url: String) -> Result<RepoInfo, String> {
    let output = app
        .shell()
        .command("gh")
        .args(["repo", "view", &url, "--json", "name,owner,description,url"])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    // gh returns owner as { "login": "...", "id": "..." }
    let raw: serde_json::Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| e.to_string())?;

    Ok(RepoInfo {
        name: raw["name"].as_str().unwrap_or_default().to_string(),
        owner: raw["owner"]["login"].as_str().unwrap_or_default().to_string(),
        description: raw["description"].as_str().map(String::from),
        url: raw["url"].as_str().unwrap_or_default().to_string(),
    })
}
```

### Issue list query with filters

```rust
// Parameterized SQL — filters applied server-side
pub async fn list_issues(
    db: &tauri_plugin_sql::DbPool,  // or pass connection via app state
    project_id: &str,
    state: Option<&str>,
    label: Option<&str>,
    assignee: Option<&str>,
    keyword: Option<&str>,
    sort_by: &str,   // "updated_at" | "created_at" | "number"
    sort_dir: &str,  // "ASC" | "DESC"
) -> sqlx::Result<Vec<IssueRow>> {
    // Build WHERE clauses dynamically
    // Use JOIN to filter by label/assignee when provided
    // LIKE '%keyword%' for keyword search
    // Return flat IssueRow structs for specta compatibility
}
```

### Comment post via gh CLI

```typescript
// src/components/issues/CommentComposer.tsx
import { commands } from "@/bindings";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function usePostComment(projectId: string, issueNumber: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      commands.postComment(projectId, issueNumber, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comments", projectId, issueNumber] });
    },
  });
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `react-virtualized` | `@tanstack/react-virtual` | 2021 (v3 stable) | Smaller, headless, no CSS dep, works with any layout |
| `remark` v12 + plugins | unified ecosystem v11 (remark-gfm 4.x + react-markdown 10.x) | 2024 | All plugins require remark 15+ (remark-gfm ≥ 4.0) |
| `xterm` (unscoped) | `@xterm/xterm` (scoped) | 2024 | Old package deprecated — documented in STACK.md |
| GitHub REST API for issues | GitHub GraphQL API v4 | 2017 (production maturity ~2020) | Single request for nested data; cursor pagination; typed schema |

**Deprecated/outdated:**
- `react-virtualized` / `react-window`: Both superseded by TanStack Virtual for new projects
- `react-markdown` < v9: Default export was `ReactMarkdown`; v10 aligns with unified ecosystem — always use v10+
- `remark-gfm` < v4: Required remark v14 which is incompatible with react-markdown v10

---

## Open Questions

1. **Sync trigger on existing projects**
   - What we know: PROJ-06 says "on project add" — but the user may want to refresh stale data
   - What's unclear: Is a manual "Sync" button needed in Phase 2, or deferred?
   - Recommendation: Add a manual sync button to the project card at no extra cost — wire it to the same `sync_issues` command; no new patterns needed.

2. **Pull request count on project card (PROJ-05)**
   - What we know: PR count is shown on cards but PRs are not part of ISSU-* requirements
   - What's unclear: Should PRs be fetched separately from issues?
   - Recommendation: Fetch PR count as part of the `gh repo view --json` call during project add — `gh repo view` returns `openPullRequests` count in JSON. Store as `pr_count` on the projects row. No separate sync needed for Phase 2.

3. **Offline behavior when gh auth token fails**
   - What we know: If `gh` is not authenticated, `gh auth token` returns empty string
   - What's unclear: Should the app show cached data or block access?
   - Recommendation: Show cached data with a banner "Unable to sync — run `gh auth login`". Never block browse of cached issues.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| gh CLI | PROJ-01, PROJ-06, ISSU-05 | Verified in Phase 1 | System-dependent | None — blocked without gh |
| Rust 1.77.2+ | octocrab (tokio async) | Verified in Phase 1 | System-dependent | None |
| Node 20+ | pnpm build | ✓ | 24.6.0 | — |
| SQLite | tauri-plugin-sql | Bundled by tauri-plugin-sql | system or bundled | — |

**Missing dependencies with no fallback:**
- None that aren't already handled by Phase 1 (`gh` detection + guidance flow).

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 4.1.2 + @testing-library/react 16.3.2 |
| Config file | vitest.config.ts (root) |
| Quick run command | `pnpm vitest run --reporter=verbose` |
| Full suite command | `pnpm vitest run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PROJ-01 | AddProjectModal validates URL input, shows error for invalid URL | unit | `pnpm vitest run src/components/projects/AddProjectModal.test.tsx` | ❌ Wave 0 |
| PROJ-02 | Mode selection radio shows watch/clone/fork+clone options | unit | `pnpm vitest run src/components/projects/AddProjectModal.test.tsx` | ❌ Wave 0 |
| PROJ-03 | Remove project button triggers delete and updates list | unit | `pnpm vitest run src/components/projects/ProjectCard.test.tsx` | ❌ Wave 0 |
| PROJ-04 | ProjectGrid renders card for each project in store | unit | `pnpm vitest run src/components/projects/ProjectGrid.test.tsx` | ❌ Wave 0 |
| PROJ-05 | ProjectCard displays open issue count and PR count from project data | unit | `pnpm vitest run src/components/projects/ProjectCard.test.tsx` | ❌ Wave 0 |
| PROJ-06 | sync_issues command — manual-only (Rust async, requires live gh) | manual | n/a | — |
| PROJ-07 | Cached issues load from mocked TanStack Query response | unit | `pnpm vitest run src/routes/projects/*.test.tsx` | ❌ Wave 0 |
| ISSU-01 | IssueTable renders correct number of rows from mock data | unit | `pnpm vitest run src/components/issues/IssueTable.test.tsx` | ❌ Wave 0 |
| ISSU-02 | IssueFilterBar filter change updates query key / calls listIssues with params | unit | `pnpm vitest run src/components/issues/IssueFilterBar.test.tsx` | ❌ Wave 0 |
| ISSU-03 | IssueMarkdown renders heading, bold, table, task list from GFM sample | unit | `pnpm vitest run src/components/issues/IssueMarkdown.test.tsx` | ❌ Wave 0 |
| ISSU-04 | IssueDetail shows comment list and linked PR badges | unit | `pnpm vitest run src/components/issues/IssueDetail.test.tsx` | ❌ Wave 0 |
| ISSU-05 | CommentComposer submit calls postComment command with body | unit | `pnpm vitest run src/components/issues/CommentComposer.test.tsx` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm vitest run --reporter=verbose` (all frontend tests, ~10s)
- **Per wave merge:** `pnpm vitest run` (full suite)
- **Phase gate:** Full suite green + manual smoke test of sync + issue detail before `/gsd:verify-work`

### Wave 0 Gaps
All test files listed above are new. Wave 0 must create:
- [ ] `src/components/projects/AddProjectModal.test.tsx`
- [ ] `src/components/projects/ProjectCard.test.tsx`
- [ ] `src/components/projects/ProjectGrid.test.tsx`
- [ ] `src/components/issues/IssueTable.test.tsx`
- [ ] `src/components/issues/IssueFilterBar.test.tsx`
- [ ] `src/components/issues/IssueMarkdown.test.tsx`
- [ ] `src/components/issues/IssueDetail.test.tsx`
- [ ] `src/components/issues/CommentComposer.test.tsx`
- [ ] `src/test/mocks/bindings.ts` — mock for `commands.*` used in all tests above (follow `vi.mock` pattern from cli.store tests)

Existing test infrastructure (vitest config, jsdom, @testing-library, setup.ts) already covers all needs — no new framework installs required.

---

## Project Constraints (from CLAUDE.md)

All of the following are required and override any recommendation in this document:

| Constraint | Directive |
|-----------|-----------|
| Framework | Tauri 2.x — no Electron |
| Backend | Rust only — no Node.js backend |
| Frontend | React 18 + TypeScript + Tailwind CSS v4 + Zustand |
| Database | SQLite via tauri-plugin-sql (not raw rusqlite unless FTS5 extensions required) |
| Auth | Piggyback on `gh` CLI auth — no OAuth, no API keys |
| Forbidden patterns | Diesel ORM, Redux Toolkit, Tailwind v3, unscoped `xterm` packages, SeaORM |
| GSD workflow | All file changes must go through `/gsd:execute-phase` — no direct edits outside GSD |
| Coding conventions | Not yet established — follow patterns from Phase 1 code |

---

## Sources

### Primary (HIGH confidence)
- [octocrab docs.rs](https://docs.rs/octocrab/latest/octocrab/struct.Octocrab.html) — graphql() method signature, OctocrabBuilder.personal_token() verified
- [GitHub GraphQL pagination docs](https://docs.github.com/en/graphql/guides/using-pagination-in-the-graphql-api) — pageInfo, hasNextPage, endCursor, after argument verified
- [gh auth token CLI manual](https://cli.github.com/manual/gh_auth_token) — `gh auth token` output format verified
- [TanStack Virtual npm](https://www.npmjs.com/package/@tanstack/react-virtual) — version 3.13.23 verified
- [react-markdown npm](https://www.npmjs.com/package/react-markdown) — version 10.1.0 verified
- [remark-gfm npm](https://www.npmjs.com/package/remark-gfm) — version 4.0.1 verified
- [TanStack Virtual docs — fixed example](https://tanstack.com/virtual/latest/docs/framework/react/examples/fixed) — useVirtualizer API verified

### Secondary (MEDIUM confidence)
- [@dnd-kit/core npm](https://www.npmjs.com/package/@dnd-kit/core) — version 6.3.1 verified; @dnd-kit/sortable 10.0.0, @dnd-kit/utilities 3.2.2
- [react-syntax-highlighter npm](https://www.npmjs.com/package/react-syntax-highlighter) — version 16.1.1 verified
- [rehype-raw npm](https://www.npmjs.com/package/rehype-raw) — version 7.0.0 verified
- [shadcn kanban board — marmelab blog Jan 2026](https://marmelab.com/blog/2026/01/15/building-a-kanban-board-with-shadcn.html) — dnd-kit + shadcn kanban pattern verified
- [GitHub GraphQL API cheatsheet](https://medium.com/@tharshita13/github-graphql-api-cheatsheet-38e916fe76a3) — issues query fields (labels, assignees, milestone, body) verified

### Tertiary (LOW confidence — needs validation at implementation)
- FTS5 via raw SQL in tauri-plugin-sql migration: not confirmed to work in tauri-plugin-sql; LIKE-based search used as primary strategy with FTS5 deferred
- `gh repo view` JSON field `openPullRequests` for PR count: needs manual verification against live `gh repo view` output

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all versions npm/crates.io verified on research date
- Architecture: HIGH — GraphQL cursor pagination and SQLite schema follow well-established patterns; Tauri command pattern confirmed from Phase 1 code
- Pitfalls: HIGH (SQLite ALTER TABLE, specta type limits, GFM render) — MEDIUM (rate limit node counting, precise FTS5 behavior in tauri-plugin-sql)

**Research date:** 2026-03-28
**Valid until:** 2026-04-27 (30 days — stack is stable)
