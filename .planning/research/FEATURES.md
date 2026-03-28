# Feature Research

**Domain:** Cross-platform desktop developer tool — GitHub issue management + embedded terminal workspaces
**Researched:** 2026-03-28
**Confidence:** MEDIUM-HIGH (GitHub/Linear ecosystem well-documented; session tracking niche has fewer public references)

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist in any GitHub-first issue tool. Missing these = product feels incomplete or broken.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Fetch and display GitHub issues | Core product surface — without this, there is nothing | LOW | GitHub GraphQL API; pagination + rate limiting required |
| Issue list with filters & sort | Every issue tracker from GitHub itself to Linear does this; no filter = unusable at scale | MEDIUM | Label, assignee, milestone, state, date range, keyword — all expected |
| Rendered Markdown body | GitHub issues use GFM extensively; raw text is unacceptable | LOW | Use a GFM renderer (e.g., `react-markdown` + `remark-gfm`) |
| Comment thread view | Issues live and die in comments; must be readable inline | LOW-MEDIUM | Read-only is acceptable for v1; add inline compose later |
| Linked PRs on issue | Developers expect issue-to-PR traceability as table stakes after years of GitHub | LOW | Available in GitHub GraphQL; surface in issue detail |
| Create branch / open PR via `gh` | Every GitHub-centric workflow expects branch→PR as one action | MEDIUM | Wrap `gh issue develop`, `gh pr create` |
| Embedded terminal scoped to project | The core workspace feature; without it, context switches remain | HIGH | portable-pty (Rust) + xterm.js (frontend); full PTY support required |
| Multiple terminal tabs | Power users always have 2+ terminals; one tab = unusable | MEDIUM | Tab strip UI over PTY backend |
| OS notifications for mentions / review requests | Developers treat notifications as the interrupt signal; missing = product is silent | MEDIUM | GitHub notification polling + native OS notification bridge via Tauri |
| Light/dark theme | Expected by every desktop app in 2026 — lacking it signals neglect | LOW | Tailwind CSS dark mode; persist preference |
| Keyboard shortcuts throughout | Developer tool users are keyboard-first; Linear built a brand on this | MEDIUM | Consistent shortcut map; discoverable via help overlay (e.g., `?` key) |
| SQLite local cache | Offline browsability, instant search, no round-trip on every action | MEDIUM | rusqlite; schema versioning via migration files |
| Cross-platform installer | macOS, Windows, Linux are all expected for a serious developer tool | MEDIUM | Tauri's built-in bundler handles .dmg / .msi / .AppImage |
| Project dashboard | Starting point; shows all registered repos at a glance | LOW-MEDIUM | Grid/list toggle; open issues, last activity |
| CLI detection + install guidance | `gh` and `claude` are required deps; app is broken without them | LOW | PATH check on launch; guide to install if missing |

---

### Differentiators (Competitive Advantage)

Features that set ResolveKit apart from GitHub web UI, Gitify, DevHub, or Copilot Workspace.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Session logging: all terminal I/O associated with an issue | Developers lose context constantly (23 min avg recovery after interruption); a full, searchable record is irreplaceable | HIGH | Stream PTY output to SQLite log; associate session→issue via active focus state |
| Session lifecycle (start / end / auto-summarize) | Makes "what did I do on this issue?" answerable in 5 seconds | HIGH | Heuristics-first: regex extract commands, git diff for file changes, branch/PR names; `claude` CLI opt-in for richer summaries |
| Post session summary as GitHub comment | Closes the loop: the issue gets a structured update without manual writing | MEDIUM | Calls `gh issue comment` with formatted summary output |
| Session history view per issue | Audit trail of every work session — who, when, what happened | MEDIUM | Browse + search past sessions; link to log lines |
| Focus mode: split-pane issue detail + terminal + action bar | Puts everything for one issue on one screen — eliminates app-switching | HIGH | Resizable split layout; issue detail left, terminal(s) right, action bar top |
| Heuristics-first, AI opt-in summaries | No API cost or latency by default; developers control when to spend tokens | MEDIUM | Regex + git diff for free; `claude` CLI subprocess for opt-in |
| Personal contribution tracking (streak, issues resolved, PRs merged) | Motivational signal unique to single-developer tools; not offered by team-centric tools | MEDIUM | Computed from session logs + GitHub data already fetched |
| Per-project analytics (velocity, time-to-close, label distribution) | Issue-resolution patterns are invisible without this; helps prioritize future work | MEDIUM | Aggregate from cached GitHub data + session logs |
| Cross-project aggregate dashboard | Multi-repo developers (OSS maintainers, consultants) have no unified view elsewhere | MEDIUM | Roll up per-project analytics; productivity trend lines |
| CLI-auth piggyback (no OAuth / no API keys) | Zero setup friction — if `gh` works, ResolveKit works | LOW | `gh` handles all auth; pass its token/session to GraphQL calls |
| Comment on issues directly from focus mode | Avoid leaving the tool to respond to a question mid-session | MEDIUM | Inline compose in issue detail; `gh issue comment` as submit mechanism |

---

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Real-time WebSocket issue sync | "I want live updates" feels like table stakes | WebSocket infrastructure, connection management, reconnect logic — massive backend complexity for a local-first tool that can just poll | Poll on a timer (30s-2min); show last-synced timestamp; manual refresh shortcut |
| Full in-app editor (replace the terminal) | Users want "all in one place" | Reinventing VS Code / Neovim inside a Tauri window is months of work and will always be worse; developers already have editors they love | Embed terminal only; launch configured editor from action bar via `$EDITOR` or `code .` |
| Team / shared dashboards | Power users ask for this as soon as they find the solo dashboards useful | Requires auth model, data sync, access control, server infra — v1 is local-only | Defer explicitly to post-v1; keep architecture modular (forge trait) so it can be added |
| Plugin system / extensions | "Community could build integrations" sounds great | Plugin APIs are notoriously hard to version, sandbox, and support; they become a maintenance burden before PMF | Build the features users actually need first; open-source the whole thing instead |
| GitLab / Bitbucket support | Broader market appeal | Different APIs, different auth, different workflow semantics — doubles testing surface immediately | Modular forge trait in architecture so it can be added cleanly, but GitHub-only for v1 |
| Video / image attachments in issues | GitHub supports them | Storage complexity, streaming, compression — none of it is core to issue resolution | Link out to the GitHub web view for attachment-heavy issues |
| AI "auto-assign" or "AI triage" of issues | Feels modern and powerful | Without org-level context and training data, AI triage is noise; produces false urgency | Let developers filter/sort manually; use `claude` CLI only for session summary where the context window is already full of real data |
| OAuth flow / separate token management | "I want granular scopes" | Extra credential surface, token rotation, user-facing complexity — ResolveKit's entire auth story is "it works if `gh` works" | Piggyback on `gh` auth exclusively for v1 |
| Mobile companion app | "Access my sessions on the go" | Separate build target, platform-specific UX, push notification infra, sync conflicts — multiplies scope | Desktop-first and done right is the right v1 |

---

## Feature Dependencies

```
CLI Detection (gh + claude)
    └──required-by──> All gh-backed actions (branch, PR, comment, post summary)
    └──required-by──> Session Summary with claude CLI

GitHub GraphQL Cache (SQLite)
    └──required-by──> Issue List + Filters
    └──required-by──> Issue Detail View
    └──required-by──> Per-project Analytics
    └──required-by──> Cross-project Dashboard

Issue Detail View
    └──required-by──> Focus Mode (split pane)

Embedded PTY Terminal
    └──required-by──> Focus Mode (split pane)
    └──required-by──> Session Logging

Session Logging (PTY I/O capture)
    └──required-by──> Session Lifecycle (start / end)
    └──required-by──> Session History View
    └──required-by──> Session Summary (heuristics)

Session Summary (heuristics)
    └──enhanced-by──> Session Summary (claude CLI opt-in)
    └──required-by──> Post Summary as GitHub Comment

Personal Contribution Tracking
    └──requires──> Session Lifecycle data
    └──requires──> GitHub GraphQL Cache (PR/issue close events)

Per-project Analytics
    └──requires──> GitHub GraphQL Cache
    └──enhanced-by──> Session Lifecycle data (actual time-per-issue)

Cross-project Dashboard
    └──requires──> Per-project Analytics (one per repo)

Focus Mode
    └──requires──> Issue Detail View
    └──requires──> Embedded PTY Terminal
    └──enhanced-by──> Session Logging
```

### Dependency Notes

- **CLI Detection must be Phase 1:** Every gh-backed action fails silently or badly without it. Surface it on first launch.
- **SQLite cache before features:** Issue list, detail, analytics all read from local cache. The cache layer (schema + sync) must land before those features are built.
- **PTY before session logging:** Session logging is a stream-to-SQLite wrapper around the PTY; PTY must be stable first.
- **Session lifecycle requires session logging:** Start/end/summarize are lifecycle events on the log stream.
- **Focus mode is the integration surface:** It pulls issue detail + PTY + action bar together. Build components independently, assemble in Focus Mode phase.
- **Analytics depend on data, not vice versa:** Don't build analytics queries until the data model is stable. Defer to late phases.

---

## MVP Definition

### Launch With (v1)

Minimum viable product — enough to validate the core workflow loop: pick an issue, work on it in a terminal, capture what happened.

- [ ] CLI detection (`gh` required, `claude` optional) with install guidance
- [ ] Add GitHub repos; fetch and cache issues via GraphQL
- [ ] Issue list with core filters (state, label, assignee) and sort
- [ ] Issue detail with rendered Markdown body, comment thread, linked PRs
- [ ] Focus mode: split-pane issue detail + terminal
- [ ] Embedded PTY terminal with multiple tabs, scoped to project directory
- [ ] Session logging: capture terminal I/O, associate with active issue
- [ ] Session lifecycle: manual start/end, heuristic auto-summary
- [ ] Session history view per issue
- [ ] Create branch / open PR / comment on issue via `gh` CLI from action bar
- [ ] OS notification polling for mentions and review requests
- [ ] Light/dark theme, keyboard shortcuts, help overlay
- [ ] Installer builds for macOS, Windows, Linux

### Add After Validation (v1.x)

Add once core session workflow is validated.

- [ ] Post session summary as GitHub comment — trigger: users report manually copying summaries
- [ ] Session summaries via `claude` CLI opt-in — trigger: demand from users who have `claude` installed
- [ ] Personal contribution tracking (streak, resolved issues, PRs merged) — trigger: engagement signal from analytics
- [ ] Per-project analytics (velocity, time-to-close, label distribution) — trigger: users asking "how am I doing?"
- [ ] Notification inbox view with filter/dismiss — trigger: notification overload reported

### Future Consideration (v2+)

Defer until product-market fit is established.

- [ ] Cross-project aggregate dashboard — defer: requires multiple active projects and historical data to be useful
- [ ] GitLab / Bitbucket via forge trait — defer: GitHub focus must be rock solid first
- [ ] Team / shared dashboards — defer: requires auth model and server infra
- [ ] Plugin system — defer: only after known extension points are proven stable
- [ ] Session retention / compression strategy — defer: will surface naturally once users accumulate months of logs

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| CLI detection + guidance | HIGH | LOW | P1 |
| GitHub issue fetch + cache | HIGH | MEDIUM | P1 |
| Issue list with filters | HIGH | MEDIUM | P1 |
| Issue detail (Markdown + comments) | HIGH | LOW | P1 |
| Embedded PTY terminal | HIGH | HIGH | P1 |
| Multiple terminal tabs | HIGH | MEDIUM | P1 |
| Focus mode (split pane) | HIGH | HIGH | P1 |
| Session logging (PTY → SQLite) | HIGH | HIGH | P1 |
| Session lifecycle + heuristic summary | HIGH | MEDIUM | P1 |
| gh-backed actions (branch, PR, comment) | HIGH | MEDIUM | P1 |
| OS notifications | MEDIUM | MEDIUM | P1 |
| Keyboard shortcuts | HIGH | MEDIUM | P1 |
| Light/dark theme | MEDIUM | LOW | P1 |
| Cross-platform installers | HIGH | LOW (Tauri built-in) | P1 |
| Session history view | HIGH | MEDIUM | P2 |
| Post summary as GitHub comment | MEDIUM | LOW | P2 |
| claude CLI opt-in summaries | MEDIUM | MEDIUM | P2 |
| Personal contribution tracking | MEDIUM | MEDIUM | P2 |
| Per-project analytics | MEDIUM | MEDIUM | P2 |
| Cross-project aggregate dashboard | MEDIUM | MEDIUM | P3 |
| Advanced notification inbox | LOW | MEDIUM | P3 |
| Session log retention/compression | LOW | MEDIUM | P3 |

**Priority key:**
- P1: Must have for launch
- P2: Should have, add when possible
- P3: Nice to have, future consideration

---

## Competitor Feature Analysis

| Feature | GitHub Web UI | Linear | Gitify / DevHub | Copilot Workspace | ResolveKit Approach |
|---------|--------------|--------|-----------------|-------------------|---------------------|
| Issue list + filters | Full (web only) | Excellent, keyboard-first | Notification-only | Task-based (not browse) | Native desktop, keyboard-first |
| Embedded terminal | None | None | None | Browser-based (limited) | Full PTY via portable-pty |
| Session / activity log | None | None | None | Versioned context (AI-focused) | Full PTY log → SQLite, per-issue |
| Session summaries | None | None | None | AI-generated plan (not retrospective) | Heuristics default, claude CLI opt-in |
| Post summary to GitHub | Manual (copy/paste) | Manual | None | Auto PR description only | One-click from session end |
| CLI auth piggyback | N/A | N/A | PAT required | GitHub auth | Re-uses `gh` auth — zero extra setup |
| Analytics | Insights (org-level) | Full (team) | None | None | Personal, local, per-project |
| Cross-platform desktop | Web | Desktop + mobile | Desktop | Web | macOS + Windows + Linux (Tauri) |
| Keyboard-first | Partial | Strong brand identity | Minimal | N/A | Keyboard shortcuts throughout |
| AI integration | Copilot inline | None native | None | Core product | opt-in, claude CLI only |

---

## Sources

- [GitHub Issues Features](https://github.com/features/issues) — official feature listing
- [Linear vs GitHub Issues comparison](https://aiproductivity.ai/vs/github-vs-linear/) — positioning analysis
- [We Outgrew GitHub Issues at 500 Tickets](https://cotera.co/articles/linear-vs-github-issues-comparison) — real-world pain points at scale
- [Warp Terminal All Features](https://www.warp.dev/all-features) — modern terminal feature reference
- [Warp Session Management docs](https://docs.warp.dev/terminal/sessions) — session save/restore patterns
- [Gitify](https://gitify.io/) — desktop GitHub notification client reference
- [DevHub](https://devhubapp.com/) — cross-platform GitHub activity client
- [GitHub Copilot Workspace](https://githubnext.com/projects/copilot-workspace) — issue-to-code session context competitor
- [Context Switching Cost for Developers](https://super-productivity.com/blog/context-switching-costs-for-developers/) — 23-min recovery time datum
- [Context Switching Statistics 2026](https://speakwiseapp.com/blog/context-switching-statistics) — 347 app switches/day datum
- [xterm.js](https://xtermjs.org/) — embedded terminal library used by VS Code, Tabby, Hyper
- [Everhour GitHub Time Tracking](https://everhour.com/blog/github-time-tracking-best-tools-top-features/) — GitHub issue time tracking landscape
- [6 things developer tools must have in 2026](https://evilmartians.com/chronicles/six-things-developer-tools-must-have-to-earn-trust-and-adoption) — trust/adoption requirements

---
*Feature research for: ResolveKit — GitHub issue management + terminal workspace desktop app*
*Researched: 2026-03-28*
