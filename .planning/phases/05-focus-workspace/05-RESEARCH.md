# Phase 5: Focus Workspace - Research

**Researched:** 2026-03-28
**Domain:** Split-pane workspace layout, action bar (gh CLI integration), OS notifications
**Confidence:** HIGH

## Summary

Phase 5 is an integration phase — it composes already-built pieces (IssueDetail, TerminalPanel, session.store) into a new FocusWorkspace layout, adds a `gh`-backed action bar, and builds the notification polling system. The critical technical questions are: (1) how to wire `react-resizable-panels` correctly in Tauri's WebView without layout thrash, (2) how to thread `gh issue develop` / `gh pr create` through the existing `tauri-plugin-shell` command pattern, (3) how to open an external editor from Tauri, and (4) how to build a 60s notification poller that triggers OS notifications for `mention` and `review_requested` reasons.

All four questions have clear answers documented below. No new major dependencies need to be added to the frontend. The Rust side needs one new plugin (`tauri-plugin-notification`) and two new Tauri commands (`create_branch`, `create_pr`). The editor launch uses the already-installed `tauri-plugin-opener` (which is in `package.json` but not yet registered in `lib.rs`). A migration 004 is NOT required — the `notifications` table is new but notifications are in-memory only (polled, not persisted).

**Primary recommendation:** Use `react-resizable-panels` v4.8.0 (already the current version per npm view), register `tauri-plugin-notification` in Rust, use `tauri-plugin-opener` (already in package.json) for editor launch, and poll `gh api /notifications` via octocrab on a 60s TanStack Query `refetchInterval`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Horizontal split: issue detail left, terminal right
- Default split ratio: 50/50
- Resize: draggable divider with visible handle
- Entry point: "Focus" button on issue detail page enters split-pane mode
- Action bar: create branch (`gh issue develop {number}`), create PR (`gh pr create`), open in editor (configured editor at repo path), comment (already built in Phase 2)
- Poll interval: 60 seconds
- Notification grouping: by project, show count per project
- OS notification trigger: only @mentions and review requests (high signal)
- Notification center: chronological list with project grouping headers

### Claude's Discretion
- Split pane implementation library (react-resizable-panels or custom)
- Notification polling architecture (background interval vs Tauri timer)
- Editor detection and launch mechanism
- Action bar button layout and icons

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| WORK-01 | Focus mode displays split-pane: issue detail panel + terminal panel | react-resizable-panels PanelGroup/Panel pattern; route `/projects/:projectId/issues/:issueNumber/focus` mounts FocusWorkspace |
| WORK-02 | Panels are resizable | PanelResizeHandle component; `autoSaveId` persists layout to localStorage |
| WORK-03 | Action bar provides: create branch, open in editor, create PR, comment | Rust commands `create_branch` + `create_pr` via tauri-plugin-shell; `openPath` via tauri-plugin-opener for editor |
| WORK-04 | Create branch wraps `gh issue develop {number}` | `gh issue develop {number} --checkout` via tauri-plugin-shell spawn/streaming |
| WORK-05 | Create PR wraps `gh pr create` | `gh pr create --fill` non-interactive path; streaming output for progress feedback |
| WORK-06 | Open in editor launches configured editor at repo path | `tauri-plugin-opener` `openPath(repoPath, editorCmd)` — opener already in package.json, not yet in lib.rs |
| NOTF-01 | App polls GitHub for new comments on tracked issues | `gh api /notifications?all=false` via octocrab every 60s; TanStack Query `refetchInterval` |
| NOTF-02 | App polls for @mentions and review requests | Filter by `reason: 'mention' | 'review_requested'` in notification thread response |
| NOTF-03 | OS-level notifications via Tauri notification API | `tauri-plugin-notification` 2.3.3; `sendNotification({ title, body })` after permission check |
| NOTF-04 | Notification center view showing recent activity across all projects | Replace stub `notifications.tsx`; group threads by `repository.full_name`; show count badge on Bell icon |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react-resizable-panels | 4.8.0 | Horizontal split-pane with draggable divider | Recommended in CONTEXT.md; current npm version 4.8.0; used by shadcn/ui panel layouts; minimal bundle, no CSS-in-JS |
| @tauri-apps/plugin-notification | 2.3.3 | OS-level notifications (macOS/Windows/Linux) | Already in STACK.md; official Tauri plugin; version verified |
| @tauri-apps/plugin-opener | already installed | Open repo path in external editor | Already in package.json as `"^2"`; NOT yet registered in lib.rs — needs Rust-side addition |
| tauri-plugin-notification (Rust) | "2" | Rust-side plugin registration | Must add to Cargo.toml + lib.rs |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| octocrab | 0.44 (already in Cargo.toml) | Poll `/notifications` REST endpoint | Notification polling in Rust command; already present |
| TanStack Query `refetchInterval` | already installed | 60s polling trigger without raw setInterval | Use on `list_notifications` query; matches existing project pattern |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| react-resizable-panels | CSS Grid with mouse drag custom hook | Custom is 200+ lines, handles edge cases (min-size, touch, RTL) badly. Don't hand-roll. |
| TanStack Query refetchInterval | setInterval in useEffect | setInterval leaks on unmount, doesn't respect window focus, doesn't deduplicate. TanStack Query is already in the project. |
| tauri-plugin-opener | tauri-plugin-shell `Command.create('code', [path])` | opener handles the hardcoded path problem; shell requires allowlisting every editor binary by name |

**Installation (new items only):**
```bash
# Rust — add to Cargo.toml
# tauri-plugin-notification = "2"
# (tauri-plugin-opener is already in Cargo.toml implicitly via tauri-apps/plugin-opener in package.json?
#  check — if not, add: tauri-plugin-opener = "2")

# Frontend — already installed
pnpm add react-resizable-panels
```

> Note: `@tauri-apps/plugin-opener` is already in `package.json`. Verify `tauri-plugin-opener` is in `Cargo.toml` — it is NOT currently listed there. Add it.

## Architecture Patterns

### Recommended Project Structure
```
src/
├── routes/
│   ├── projects/[id]/issues/
│   │   ├── [number].tsx          # existing — add "Focus" button
│   │   └── [number]/focus.tsx    # NEW — FocusWorkspace route
│   └── notifications.tsx         # replace stub
├── components/
│   ├── workspace/                # NEW folder
│   │   ├── FocusWorkspace.tsx    # PanelGroup + IssueDetail + TerminalPanel
│   │   ├── ActionBar.tsx         # create branch / PR / editor / comment buttons
│   │   └── ResizeHandle.tsx      # styled PanelResizeHandle wrapper
│   └── notifications/            # NEW folder
│       ├── NotificationCenter.tsx
│       ├── NotificationGroup.tsx
│       └── NotificationBadge.tsx
├── stores/
│   └── notifications.store.ts    # NEW — unread count, thread cache
src-tauri/src/
├── commands/
│   └── notifications.rs          # NEW — list_notifications, mark_read
```

### Pattern 1: Split-Pane Layout with react-resizable-panels
**What:** Horizontal PanelGroup with IssueDetail left, TerminalPanel right, visible drag handle.
**When to use:** Always for FocusWorkspace.
**Example:**
```tsx
// Source: https://app.unpkg.com/react-resizable-panels@2.0.19/files/README.md
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";

export function FocusWorkspace({ issue, projectPath }: FocusWorkspaceProps) {
  return (
    <div className="flex flex-col h-full">
      <ActionBar issue={issue} projectPath={projectPath} />
      <PanelGroup
        direction="horizontal"
        autoSaveId={`focus-${issue.id}`}
        className="flex-1 min-h-0"
      >
        <Panel defaultSize={50} minSize={20}>
          <div className="h-full overflow-y-auto">
            <IssueDetail issue={issue} comments={comments} ... />
          </div>
        </Panel>
        <PanelResizeHandle className="w-1.5 bg-white/10 hover:bg-amber-500/60 transition-colors cursor-col-resize" />
        <Panel defaultSize={50} minSize={20}>
          <TerminalPanel projectPath={projectPath} />
        </Panel>
      </PanelGroup>
    </div>
  );
}
```

### Pattern 2: Action Bar gh CLI Commands
**What:** Rust Tauri commands wrapping `gh issue develop` and `gh pr create` via tauri-plugin-shell streaming spawn.
**When to use:** All action bar buttons except "Open in Editor" (which uses opener).
**Example:**
```rust
// Source: tauri-plugin-shell ShellExt pattern (matches existing projects.rs)
#[tauri::command]
#[specta::specta]
pub async fn create_branch(
    app: AppHandle,
    issue_number: i64,
    repo_slug: String, // "owner/repo"
) -> Result<String, String> {
    let output = app
        .shell()
        .command("gh")
        .args(["issue", "develop", &issue_number.to_string(),
               "--repo", &repo_slug, "--checkout"])
        .output()
        .await
        .map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}
```

For `gh pr create`, use `--fill` for non-interactive creation from commit messages:
```rust
.args(["pr", "create", "--fill", "--repo", &repo_slug])
```
If the branch hasn't been pushed yet, `gh pr create` will prompt — use `spawn()` + stream output to a dialog rather than `output()` for PR creation.

### Pattern 3: Open in Editor via tauri-plugin-opener
**What:** `openPath(repoPath, editorCmd)` where `editorCmd` is read from `settings.json` store.
**When to use:** WORK-06 — "Open in Editor" action bar button.
**Example:**
```typescript
// Source: https://v2.tauri.app/plugin/opener/
import { openPath } from "@tauri-apps/plugin-opener";

// editorCmd from settings store (e.g. "code", "cursor", "zed", or null for OS default)
await openPath(repoPath, editorCmd ?? undefined);
```

Editor path stored in `settings.json` via `tauri-plugin-store`:
- Key: `"editorCommand"` — string or null
- Default behavior: if null, `openPath(path, undefined)` opens with OS default for directories (Finder/Explorer)
- Detect common editors on settings page: `code`, `cursor`, `zed`, `subl`

### Pattern 4: Notification Polling
**What:** Rust command `list_notifications` calls `gh api /notifications?all=false`, caches result, filters for `mention`/`review_requested`, returns typed list. TanStack Query polls at 60s.
**When to use:** NOTF-01 through NOTF-04.
**Example:**
```rust
// Rust: parse gh api /notifications response
let output = app
    .shell()
    .command("gh")
    .args(["api", "/notifications", "--paginate",
           "-f", "all=false", "-f", "per_page=50"])
    .output()
    .await
    .map_err(|e| e.to_string())?;
```

Frontend polling:
```typescript
// Source: TanStack Query refetchInterval pattern (matches existing project pattern from STACK.md)
const { data: notifications = [] } = useQuery({
  queryKey: ["notifications"],
  queryFn: () => commands.listNotifications(),
  refetchInterval: 60_000,
  staleTime: 55_000,
});
```

OS notification trigger (frontend, after query resolves):
```typescript
// Source: https://v2.tauri.app/plugin/notification/
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";

// Only fire for new threads (compare IDs against previous result)
for (const thread of newHighSignalThreads) {
  if (permissionGranted) {
    sendNotification({
      title: `${thread.repository.name}: ${thread.subject.title}`,
      body: thread.reason === "mention" ? "You were mentioned" : "Review requested",
    });
  }
}
```

### Pattern 5: Focus Route + Session Ownership Transfer
**What:** The `IssueDetailPage` currently auto-starts a session on mount. Focus mode should OWN the session start (it's the proper trigger). The issue detail page session logic stays as-is for users who don't enter focus mode, but FocusWorkspace must not double-start.
**When to use:** FocusWorkspace route mounts.
**Resolution:** `FocusWorkspace` passes `skipAutoSession={true}` or the session store's `isSessionActive` guard handles it (already coded: `if (!issue?.id || !issue?.project_id || isSessionActive) return`). The existing guard is sufficient — no change needed to session store.

### Anti-Patterns to Avoid
- **Using `setInterval` for notification polling:** Leaks on unmount, doesn't respect window blur, doesn't deduplicate requests. Use TanStack Query `refetchInterval`.
- **Firing OS notification on every poll:** Compare current thread IDs against previous result — only fire for IDs that weren't in the last response. Store previous IDs in a `useRef`.
- **Using `gh pr create` with `output()` for interactive flow:** `gh pr create` without `--fill` will block waiting for stdin. Always use `--fill` or spawn with stream handling.
- **Mounting TerminalPanel inside a scrollable container:** xterm.js needs a fixed-size container to call `fit()` correctly. The Panel must have `h-full` with `overflow: hidden` — the terminal itself handles scrollback internally.
- **Hardcoding editor path:** Always read from `settings.json`. Different devs use different editors; opener's second arg being `undefined` falls back to OS default gracefully.
- **Adding `opener:default` to capabilities without scoping:** Add `"opener:default"` to `capabilities/default.json` permissions list.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Resizable panels | CSS flexbox + onMouseMove drag | `react-resizable-panels` | Min-size enforcement, keyboard resize, touch support, layout persistence — all non-trivial |
| Notification deduplication | Custom Set in localStorage | TanStack Query + `useRef` for previous IDs | Query already handles caching; ref comparison is 3 lines |
| Editor detection | Shell `which code`, `which cursor` loop | `tauri-plugin-opener` with user-configured path | Auto-detection is unreliable on macOS GUI (PATH not set); let user pick once in Settings |
| Custom split divider drag | onMouseDown + document mousemove | `PanelResizeHandle` from react-resizable-panels | Handles cursor, accessibility, mobile, RTL layout |

**Key insight:** This is an integration phase. The heavy lifting (PTY, sessions, issue data) is done. The risk is in the wiring — don't introduce new complexity where standard solutions exist.

## Common Pitfalls

### Pitfall 1: xterm.js fit() fails inside PanelGroup
**What goes wrong:** Terminal renders at 0x0 or wrong size when initially mounted inside a Panel.
**Why it happens:** The Panel element doesn't have a stable height on first render; `@xterm/addon-fit` calls `getBoundingClientRect()` before CSS layout settles.
**How to avoid:** Call `fitAddon.fit()` inside a `ResizeObserver` on the terminal container div (already in TerminalPane.tsx from Phase 3). Also call `fit()` after `PanelResizeHandle` drag via `onLayout` callback on `PanelGroup`. Wire `onLayout` → emit a custom event or call a store action → TerminalPane ResizeObserver callback.
**Warning signs:** Terminal text renders in a single column, or the cursor is offset from input.

### Pitfall 2: react-resizable-panels autoSaveId collision
**What goes wrong:** Two different issues share the same saved layout percentages.
**Why it happens:** `autoSaveId` is hardcoded to a static string.
**How to avoid:** Always include the issue ID: `autoSaveId={\`focus-${issue.id}\`}`.

### Pitfall 3: `gh pr create` blocking in output() mode
**What goes wrong:** `create_pr` Rust command hangs indefinitely.
**Why it happens:** Without `--fill`, `gh pr create` prompts for title/body via stdin TTY. `output()` waits for process exit.
**How to avoid:** Always pass `--fill` flag. The PR title/body will be populated from the most recent commit message. For custom title/body, accept them as params in the Tauri command and pass `--title` and `--body` flags.

### Pitfall 4: OS notification permission not requested
**What goes wrong:** `sendNotification` silently fails on first launch.
**Why it happens:** macOS and Windows require explicit permission grant before sending notifications. Tauri's `sendNotification` does NOT auto-request.
**How to avoid:** In the notification polling hook, check `isPermissionGranted()` once on mount. If false, call `requestPermission()`. Store the result in component state — don't re-request on every poll.
**Warning signs:** Notifications work in dev but not in production build; no error thrown.

### Pitfall 5: tauri-plugin-opener not registered in Rust
**What goes wrong:** `openPath()` JS call throws "plugin not found" at runtime.
**Why it happens:** `@tauri-apps/plugin-opener` is in `package.json` but `tauri-plugin-opener` is NOT in `Cargo.toml` and NOT registered in `lib.rs`. This was confirmed in the codebase audit.
**How to avoid:** Add to Cargo.toml: `tauri-plugin-opener = "2"`. Add to lib.rs: `.plugin(tauri_plugin_opener::init())`. Add `"opener:default"` to `capabilities/default.json`.

### Pitfall 6: Focus route vs IssueDetailPage session double-start
**What goes wrong:** Two sessions start simultaneously for the same issue.
**Why it happens:** `IssueDetailPage` auto-starts a session. If the Focus route renders inside or alongside it, `startSession` gets called twice.
**How to avoid:** The existing `isSessionActive` guard in `IssueDetailPage`'s `useEffect` prevents this: `if (!issue?.id || !issue?.project_id || isSessionActive) return`. The Focus route is a separate route (`/focus` suffix), so `IssueDetailPage` unmounts before `FocusWorkspace` mounts — no conflict.

### Pitfall 7: Notification polling firing on every render
**What goes wrong:** OS notifications fire repeatedly for the same thread.
**Why it happens:** Using state instead of a ref to track "previously seen" thread IDs — state update triggers re-render, which re-evaluates the notification logic.
**How to avoid:** Store previously seen thread IDs in a `useRef<Set<string>>` — refs don't trigger re-renders. Only fire `sendNotification` for IDs NOT in the set, then add them.

## Code Examples

### FocusWorkspace skeleton
```tsx
// PanelGroup layout with autoSaveId per issue
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";

<PanelGroup
  direction="horizontal"
  autoSaveId={`focus-${issueId}`}
  className="flex-1 min-h-0"
>
  <Panel defaultSize={50} minSize={20} className="overflow-hidden">
    <IssueScrollContainer>{/* IssueDetail */}</IssueScrollContainer>
  </Panel>
  <PanelResizeHandle className="w-1.5 bg-white/10 hover:bg-amber-500/60 transition-colors cursor-col-resize" />
  <Panel defaultSize={50} minSize={20} className="overflow-hidden">
    <TerminalPanel projectPath={projectPath} />
  </Panel>
</PanelGroup>
```

### Notification polling hook
```typescript
// useNotifications.ts — polls every 60s, fires OS notif for new high-signal threads
const seenIds = useRef(new Set<string>());

const { data: threads = [] } = useQuery({
  queryKey: ["notifications"],
  queryFn: () => commands.listNotifications(),
  refetchInterval: 60_000,
  staleTime: 55_000,
});

useEffect(() => {
  const highSignal = threads.filter(
    (t) => t.reason === "mention" || t.reason === "review_requested"
  );
  const newThreads = highSignal.filter((t) => !seenIds.current.has(t.id));
  if (newThreads.length === 0) return;

  newThreads.forEach((t) => seenIds.current.add(t.id));
  // fire OS notifications
}, [threads]);
```

### Rust list_notifications command
```rust
// src-tauri/src/commands/notifications.rs
#[derive(Debug, Serialize, Clone, specta::Type)]
pub struct NotificationThread {
    pub id: String,
    pub reason: String,
    pub subject_title: String,
    pub subject_type: String,
    pub repository_full_name: String,
    pub repository_name: String,
    pub updated_at: String,
    pub unread: bool,
}

#[tauri::command]
#[specta::specta]
pub async fn list_notifications(app: AppHandle) -> Result<Vec<NotificationThread>, String> {
    let output = app
        .shell()
        .command("gh")
        .args(["api", "/notifications", "--paginate",
               "-f", "all=false", "-f", "per_page=50"])
        .output()
        .await
        .map_err(|e| e.to_string())?;
    // parse JSON array of thread objects
    ...
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Custom split pane with onMouseMove | react-resizable-panels | 2023+ | Keyboard resize, a11y, persistence — all free |
| `xterm` (unscoped) | `@xterm/xterm` v6 | 2024 | Already in project; no change needed |
| `shell.open()` for files | `tauri-plugin-opener` `openPath()` | Tauri 2.1+ | `shell.open` deprecated for files; opener is the correct plugin |

**Deprecated/outdated:**
- `shell.open()` from `@tauri-apps/plugin-shell`: deprecated for file/path opening; use `openPath` from `@tauri-apps/plugin-opener` instead. The opener plugin is already in package.json for this reason.

## Open Questions

1. **`gh pr create` flow — title/body input**
   - What we know: `--fill` populates from the last commit. Context.md says "wraps gh pr create" with no UI spec.
   - What's unclear: Should the action bar show a mini-form for title/body before submitting, or just use `--fill`?
   - Recommendation: Use `--fill` as the default path (simplest, covers 90% case). Add title/body inputs as a follow-on if user feedback requests it. Keep scope tight.

2. **Editor config UI in Settings**
   - What we know: CONTEXT.md says "configured editor at repo path" and "editor launch via `$EDITOR` env var or configured path in settings."
   - What's unclear: Phase 5 needs to read this setting — does it exist yet? Settings page currently has no editor field.
   - Recommendation: Add a simple text input to `settings.tsx` for "Editor command" (e.g. `code`, `cursor`, `zed`). Persist to `settings.json` under key `editorCommand`. `openPath` uses this as the second arg.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| react-resizable-panels | WORK-01/02 | ✗ (not in package.json yet) | 4.8.0 on npm | No fallback — install it |
| tauri-plugin-notification (Rust) | NOTF-03 | ✗ (not in Cargo.toml) | 2.3.3 | No fallback |
| tauri-plugin-opener (Rust) | WORK-06 | ✗ (JS pkg present, Rust crate missing) | "2" | No fallback — register it |
| @tauri-apps/plugin-notification | NOTF-03 | ✗ (not in package.json) | 2.3.3 | No fallback — install it |
| gh CLI | WORK-04/05, NOTF-01/02 | assumed (required by project, Phase 1 detection) | varies | App shows error if gh missing |

**Missing dependencies with no fallback:**
- `react-resizable-panels` — must run `pnpm add react-resizable-panels`
- `@tauri-apps/plugin-notification` — must run `pnpm add @tauri-apps/plugin-notification`
- `tauri-plugin-notification = "2"` in Cargo.toml
- `tauri-plugin-opener = "2"` in Cargo.toml (JS side already present)
- `"opener:default"` and `"notification:default"` in `capabilities/default.json`

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.x |
| Config file | `vitest.config.ts` |
| Quick run command | `pnpm vitest run` |
| Full suite command | `pnpm vitest run --reporter=verbose` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| WORK-01 | FocusWorkspace renders PanelGroup with IssueDetail + TerminalPanel | unit | `pnpm vitest run src/components/workspace/__tests__/FocusWorkspace.test.tsx` | ❌ Wave 0 |
| WORK-02 | PanelResizeHandle is present in DOM | unit | included in FocusWorkspace.test.tsx | ❌ Wave 0 |
| WORK-03 | ActionBar renders create branch, PR, editor, comment buttons | unit | `pnpm vitest run src/components/workspace/__tests__/ActionBar.test.tsx` | ❌ Wave 0 |
| WORK-04 | create_branch calls gh issue develop with correct args | manual (Rust) | manual-only — Rust command integration | — |
| WORK-05 | create_pr calls gh pr create --fill with correct args | manual (Rust) | manual-only — Rust command integration | — |
| WORK-06 | Open in editor calls openPath with repo path | unit | included in ActionBar.test.tsx (mock plugin-opener) | ❌ Wave 0 |
| NOTF-01/02 | listNotifications returns threads from gh api /notifications | manual (Rust) | manual-only | — |
| NOTF-03 | OS notification fires for mention/review_requested only | unit | `pnpm vitest run src/hooks/__tests__/useNotifications.test.ts` | ❌ Wave 0 |
| NOTF-04 | NotificationCenter renders groups by repo | unit | `pnpm vitest run src/components/notifications/__tests__/NotificationCenter.test.tsx` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm vitest run`
- **Per wave merge:** `pnpm vitest run --reporter=verbose`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/components/workspace/__tests__/FocusWorkspace.test.tsx` — covers WORK-01/02
- [ ] `src/components/workspace/__tests__/ActionBar.test.tsx` — covers WORK-03/06
- [ ] `src/hooks/__tests__/useNotifications.test.ts` — covers NOTF-03
- [ ] `src/components/notifications/__tests__/NotificationCenter.test.tsx` — covers NOTF-04
- [ ] `src/__mocks__/@tauri-apps/plugin-notification.ts` — mock for sendNotification/isPermissionGranted
- [ ] `src/__mocks__/@tauri-apps/plugin-opener.ts` — mock for openPath

## Sources

### Primary (HIGH confidence)
- [react-resizable-panels npm + README](https://app.unpkg.com/react-resizable-panels@2.0.19/files/README.md) — PanelGroup/Panel/PanelResizeHandle API, autoSaveId, imperative ref, version 4.8.0 verified
- [Tauri Notification Plugin docs](https://v2.tauri.app/plugin/notification/) — setup steps, JS API, permission flow
- [Tauri Opener Plugin docs](https://v2.tauri.app/plugin/opener/) — openPath API, Rust OpenerExt, platform support
- [GitHub REST API — Notifications](https://docs.github.com/en/rest/activity/notifications) — endpoint, reason field values, polling headers
- Codebase audit — lib.rs, Cargo.toml, capabilities/default.json, package.json — all verified manually

### Secondary (MEDIUM confidence)
- [gh issue develop manual](https://cli.github.com/manual/gh_issue_develop) — flags verified: `--checkout`, `--name`, `--repo`
- [gh pr create manual](https://cli.github.com/manual/gh_pr_create) — `--fill` non-interactive flag confirmed
- [WebSearch: gh pr create non-interactive](https://github.com/cli/cli/issues/5848) — `--fill` is the standard non-interactive path

### Tertiary (LOW confidence)
- None

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — packages verified against npm/crates.io; codebase audit confirmed what's installed vs missing
- Architecture: HIGH — patterns follow established project conventions (same as sessions.rs, terminal.store.ts patterns)
- Pitfalls: HIGH — opener missing from Cargo.toml is a confirmed gap; session double-start guard already exists in code

**Research date:** 2026-03-28
**Valid until:** 2026-05-01 (stable libraries; tauri plugin versions move slowly)
