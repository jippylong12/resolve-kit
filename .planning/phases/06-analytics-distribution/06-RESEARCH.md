# Phase 6: Analytics & Distribution - Research

**Researched:** 2026-03-28
**Domain:** Recharts v3 analytics dashboards + Tauri 2 bundler/updater distribution
**Confidence:** HIGH

## Summary

Phase 6 has two independent workstreams: (1) replacing the analytics stub with a full dashboard using Recharts v3, and (2) configuring the Tauri bundler and updater plugin for distribution. Both are well-supported by the existing stack and require no new architectural decisions.

The analytics side is SQLite-query-heavy — all data exists in `issues`, `work_sessions`, and `labels` tables. Four new Rust commands need to be added to `src-tauri/src/commands/analytics.rs`. The frontend stub at `src/routes/analytics.tsx` gets replaced with a full Recharts dashboard. The critical gotcha is Recharts v3 (latest: 3.8.1, not yet installed) has breaking changes vs v2 — notably `activeIndex` removed, `CartesianGrid` requires explicit `xAxisId`/`yAxisId` matching, and `CategoricalChartState` is gone.

The distribution side requires: adding `tauri-plugin-updater` to Cargo.toml, generating an Ed25519 key pair, adding `createUpdaterArtifacts: true` to `tauri.conf.json`, hosting a `latest.json` manifest on GitHub Releases, and wiring a dialog-prompt update check in the frontend. The existing `bundle.targets = "all"` in `tauri.conf.json` already covers all platforms.

**Primary recommendation:** Build analytics commands first (pure Rust/SQL work), then wire the Recharts dashboard, then handle distribution last (it requires environment variables and is independent of the analytics UI).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Chart library: Recharts — lightweight, React-native
- Velocity chart: area chart (filled) with dual lines (opened vs closed over time)
- Time range: dropdown selector (7d / 30d / 90d / All time)
- Personal stats: cards row at top of analytics page (streak, issues resolved, PRs merged)
- Auto-update: Tauri updater plugin with dialog prompt
- Signing: self-signed for dev builds, proper signing for release
- Release channel: GitHub Releases with update manifest

### Claude's Discretion
- Exact Recharts configuration and color scheme
- Analytics query optimization
- Installer build configuration details
- Update manifest format

### Deferred Ideas (OUT OF SCOPE)
None — final phase.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ANAL-01 | Per-project analytics: issue velocity (opened vs closed over time) | SQLite query groups issues by day/week bucket; Recharts AreaChart with dual Area components (opened/closed dataKeys) |
| ANAL-02 | Per-project analytics: average time-to-close | SQL: `AVG(closed_at - created_at)` WHERE state = 'CLOSED' and closed_at IS NOT NULL; result in seconds, convert to days in Rust or frontend |
| ANAL-03 | Per-project analytics: label distribution chart | SQL: JOIN issue_labels + labels, GROUP BY label name; Recharts BarChart (horizontal) or PieChart |
| ANAL-04 | Cross-project aggregate dashboard showing all projects with productivity trends | Same queries run per-project and aggregated; dedicated cross-project Recharts chart or stat cards |
| ANAL-05 | Personal contribution tracking: issues resolved, PRs merged, contribution streak | work_sessions table; streak computed via consecutive-day CTE in SQLite; count sessions with ended_at IS NOT NULL |
| POLI-03 | Installer builds for macOS (.dmg), Windows (.msi), Linux (.AppImage/.deb) | `bundle.targets = "all"` already set; `pnpm tauri build` produces all formats; platform-specific config optional |
| POLI-04 | Auto-update support via Tauri updater plugin | tauri-plugin-updater 2.10.0; add to Cargo.toml, generate key pair, configure endpoints in tauri.conf.json, wire frontend dialog |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| recharts | 3.8.1 | Analytics charts (AreaChart, BarChart, PieChart, ResponsiveContainer) | Project-mandated; React-native SVG API; current stable as of March 2026 |
| tauri-plugin-updater | 2.10.0 | Auto-update check, download, install | Official Tauri plugin; matches existing 2.x plugin suite |
| @tauri-apps/plugin-updater | 2.10.0 | Frontend JS bindings for updater | Paired JS package; same version as Rust crate |
| @tauri-apps/plugin-process | 2.x | `relaunch()` after update installs | Required companion to updater for restart |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @tauri-apps/plugin-dialog | 2.x | Native OS confirm dialog for update prompt | Already available via capabilities; used for "Update available, install now?" prompt |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Recharts AreaChart (SVG) | Chart.js canvas | Canvas handles 10K+ points better; for this project dataset (hundreds of issues), SVG Recharts is simpler and React-native |
| Static latest.json on GitHub Releases | CrabNebula Cloud | Fully managed update server; overkill for indie app; adds cost and vendor dependency |

**Installation:**
```bash
pnpm add recharts
pnpm add @tauri-apps/plugin-updater @tauri-apps/plugin-process
```

Cargo.toml additions:
```toml
tauri-plugin-updater = { version = "2", target = "cfg(any(target_os = \"macos\", windows, target_os = \"linux\"))" }
```

**Version verification:**
- `recharts`: 3.8.1 confirmed via `npm view recharts version` (2026-03-28)
- `@tauri-apps/plugin-updater`: 2.10.0 confirmed via `npm view @tauri-apps/plugin-updater version` (2026-03-28)

## Architecture Patterns

### Recommended Project Structure
```
src-tauri/src/commands/
├── analytics.rs          # NEW — 4 new Tauri commands
├── mod.rs                # add pub mod analytics;
src/
├── routes/analytics.tsx  # Replace stub — full dashboard
├── components/analytics/ # NEW folder
│   ├── VelocityChart.tsx         # AreaChart opened vs closed
│   ├── LabelDistributionChart.tsx # BarChart or PieChart
│   ├── StatCard.tsx              # Streak / resolved / PRs cards
│   └── TimeRangeSelector.tsx     # 7d/30d/90d/All dropdown
├── stores/analytics.store.ts     # NEW — Zustand store for time range state
src-tauri/migrations/
└── 004_analytics_indexes.sql     # Optional: add indexes if query optimization needed
```

### Pattern 1: Analytics Rust Commands
**What:** Four new `#[tauri::command] #[specta::specta]` functions in `analytics.rs`, following the exact same pool-get + sqlx dynamic query pattern from `sessions.rs` and `projects.rs`.
**When to use:** All analytics data is computed server-side in Rust to keep frontend lightweight.
**Example:**
```rust
// Source: mirrors sessions.rs get_pool pattern
use sqlx::SqlitePool;
use tauri::{AppHandle, Manager};
use serde::Serialize;

fn get_pool(app: &AppHandle) -> Result<SqlitePool, String> {
    app.try_state::<SqlitePool>()
        .map(|s| s.inner().clone())
        .ok_or_else(|| "DB pool not initialized".to_string())
}

#[derive(Debug, Serialize, Clone, specta::Type)]
pub struct VelocityPoint {
    pub bucket: String,   // e.g. "2026-03-01"
    pub opened: i64,
    pub closed: i64,
}

#[tauri::command]
#[specta::specta]
pub async fn get_velocity(
    app: AppHandle,
    project_id: String,
    days: i64,          // 7, 30, 90, or -1 for all time
) -> Result<Vec<VelocityPoint>, String> {
    // ...
}
```

### Pattern 2: Recharts AreaChart with Dual Series
**What:** Single `AreaChart` with two `Area` components sharing the same `data` array. Each data point has `bucket` (x-axis), `opened` and `closed` (y-axis keys).
**When to use:** ANAL-01 velocity chart.
**Example:**
```tsx
// Source: recharts.github.io examples + v3 migration guide
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from "recharts";

// Data shape produced by get_velocity Rust command:
// [{ bucket: "2026-03-01", opened: 3, closed: 5 }, ...]

<ResponsiveContainer width="100%" height={300}>
  <AreaChart data={velocityData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
    <CartesianGrid strokeDasharray="3 3" />
    <XAxis dataKey="bucket" />
    <YAxis />
    <Tooltip />
    <Legend />
    <Area
      type="monotone"
      dataKey="opened"
      stroke="#6366f1"
      fill="#6366f133"
      strokeWidth={2}
    />
    <Area
      type="monotone"
      dataKey="closed"
      stroke="#22c55e"
      fill="#22c55e33"
      strokeWidth={2}
    />
  </AreaChart>
</ResponsiveContainer>
```

### Pattern 3: Contribution Streak SQL
**What:** CTE-based consecutive-day streak calculation against `work_sessions`.
**When to use:** ANAL-05 personal contribution tracking.
**Example:**
```sql
-- Consecutive day streak ending today
WITH daily AS (
  SELECT DISTINCT date(started_at, 'unixepoch') AS day
  FROM work_sessions
  WHERE ended_at IS NOT NULL
),
numbered AS (
  SELECT day,
         ROW_NUMBER() OVER (ORDER BY day DESC) AS rn
  FROM daily
),
grouped AS (
  SELECT day,
         date(day, '+' || rn || ' days') AS grp
  FROM numbered
),
streaks AS (
  SELECT grp, COUNT(*) AS streak_len, MIN(day) AS start_day
  FROM grouped
  GROUP BY grp
)
SELECT streak_len
FROM streaks
WHERE start_day <= date('now')
  AND date(start_day, '+' || streak_len || ' days') >= date('now')
ORDER BY streak_len DESC
LIMIT 1;
```

### Pattern 4: Tauri Updater Dialog
**What:** On app launch (or settings page), check for updates and prompt user with OS-native confirm dialog.
**When to use:** POLI-04.
**Example:**
```tsx
// Source: https://thatgurjot.com/til/tauri-auto-updater/
import { check } from "@tauri-apps/plugin-updater";
import { ask } from "@tauri-apps/plugin-dialog";
import { relaunch } from "@tauri-apps/plugin-process";

export async function checkForUpdates() {
  try {
    const update = await check();
    if (!update?.available) return;
    const yes = await ask(
      `Version ${update.version} is available. Install now?`,
      { title: "ResolveKit Update", kind: "info" }
    );
    if (yes) {
      await update.downloadAndInstall();
      await relaunch();
    }
  } catch (e) {
    console.error("Update check failed:", e);
  }
}
```

### Anti-Patterns to Avoid
- **Recharts v2 `activeIndex` prop:** Removed in v3 — use Tooltip state instead.
- **CartesianGrid without matching axisId:** In v3, CartesianGrid silently fails to render if `xAxisId`/`yAxisId` don't match axis components. Use defaults (omit axisId) unless using multiple axes.
- **CategoricalChartState in Customized:** Removed in v3 — use exported hooks (`useActiveTooltipLabel`) instead.
- **Computing analytics in the frontend:** All aggregation/grouping belongs in Rust SQL queries, not in React — avoids loading all issue rows to the frontend.
- **Polling for updates with setInterval:** Use TanStack Query or one-shot `useEffect` on mount — not raw interval.
- **Hardcoding `bundle.targets` to specific formats:** Leave as `"all"` to let Tauri pick native formats per OS.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Responsive chart container | Custom ResizeObserver wrapper | `ResponsiveContainer` from recharts | Built-in, handles all edge cases |
| Update manifest hosting | Custom API server | Static `latest.json` on GitHub Releases | Zero infrastructure; Tauri updater directly parses GitHub raw URL |
| Binary signing | Custom signing script | `TAURI_SIGNING_PRIVATE_KEY` env var + `pnpm tauri build` | Tauri bundler handles signing automatically when env var is set |
| Streak calculation in JS | Manual date loop | SQLite CTE with ROW_NUMBER() | Server-side is more efficient; avoids loading all session rows to frontend |
| Cross-platform installer naming | Manual filename logic | Tauri bundler output naming | Tauri produces `app-name_version_arch.dmg/.msi/.AppImage/.deb` automatically |

**Key insight:** Both Recharts and the Tauri updater are designed so you configure them declaratively — avoid imperative wrappers.

## Common Pitfalls

### Pitfall 1: Recharts v3 Not Installed Yet
**What goes wrong:** `pnpm add recharts` installs v3.8.1 (current), but CLAUDE.md and STACK.md reference v2.x patterns (`recharts 2.x`). Some v2 examples in docs use removed API.
**Why it happens:** Project was planned when v2 was current; v3 shipped November 2024.
**How to avoid:** Use v3 API exclusively. Never use `activeIndex` prop, `Customized` with state props, or `recharts-scale` imports.
**Warning signs:** TypeScript errors on `activeIndex` prop, empty CartesianGrid, invisible chart areas.

### Pitfall 2: CartesianGrid Silent Render Failure (v3)
**What goes wrong:** `<CartesianGrid />` renders nothing on charts with explicit `xAxisId`/`yAxisId` attributes.
**Why it happens:** v3 changed CartesianGrid to require matching axis IDs — previously it just used the first axis found.
**How to avoid:** For single-axis charts (the standard case here), omit `xAxisId`/`yAxisId` from both CartesianGrid and Axis components entirely.
**Warning signs:** Grid renders in Storybook/isolation but not in composed chart.

### Pitfall 3: Updater Requires Signing — Cannot Be Disabled
**What goes wrong:** Tauri updater throws a hard error if no public key is configured. `"This cannot be disabled."` (official docs).
**Why it happens:** Security requirement baked into the plugin — unsigned updates are rejected.
**How to avoid:** Generate key pair before wiring updater. For dev/testing, either set real keys or skip calling `check()` in dev mode (`import.meta.env.DEV` guard).
**Warning signs:** `"No public key found"` error at runtime when calling `check()`.

### Pitfall 4: tauri.conf.json `createUpdaterArtifacts` Required
**What goes wrong:** `pnpm tauri build` doesn't produce `.sig` files needed for the update manifest.
**Why it happens:** Updater artifacts are opt-in — `bundle.createUpdaterArtifacts` must be `true`.
**How to avoid:** Add `"createUpdaterArtifacts": true` to `bundle` section before the first build.
**Warning signs:** No `.sig` files in `src-tauri/target/release/bundle/`.

### Pitfall 5: `closed_at` Is NULL for Open Issues
**What goes wrong:** Time-to-close (ANAL-02) returns inflated or wrong averages.
**Why it happens:** The issues table stores `closed_at` as NULL for open issues; query must filter `WHERE closed_at IS NOT NULL`.
**How to avoid:** Always add `WHERE closed_at IS NOT NULL AND state = 'CLOSED'` to ANAL-02 queries. The data sync only fetches OPEN issues (see `do_sync_issues` query filter) — so CLOSED issues may not be in the local cache.
**Warning signs:** AVG time-to-close returns 0 or wildly high numbers.

### Pitfall 6: No Closed Issues in Local Cache
**What goes wrong:** ANAL-01 (velocity closed line) and ANAL-02 (time-to-close) have no data because `do_sync_issues` only fetches `states: OPEN` from GitHub GraphQL.
**Why it happens:** Phase 2 sync was scoped to open issues only (`issues(first: 100, states: OPEN...)`).
**How to avoid:** Either (a) add a separate sync for recently-closed issues (recommended), or (b) scope ANAL-01 "closed" metric to issues that transition from the local cache (session work that closed an issue). Document this limitation clearly in the UI.
**Warning signs:** "Closed" line on velocity chart is always flat at zero.

### Pitfall 7: specta rc.21 Cannot Export Nested Vec Types
**What goes wrong:** Analytics return types with nested structs fail specta TypeScript generation.
**Why it happens:** Established in Phase 2 decisions — specta rc.21 limitation.
**How to avoid:** Flatten all analytics output structs (e.g., `VelocityPoint { bucket: String, opened: i64, closed: i64 }` not `{ bucket: String, counts: Counts }`).
**Warning signs:** specta panics or generates `unknown` TypeScript types.

## Code Examples

### ANAL-01: Velocity Query (SQLite)
```sql
-- Bucket by week; adjust strftime format for day/month granularity
SELECT
  strftime('%Y-%W', datetime(created_at, 'unixepoch')) AS bucket,
  COUNT(*) AS opened,
  0 AS closed
FROM issues
WHERE project_id = ?1
  AND created_at >= ?2
GROUP BY bucket

UNION ALL

SELECT
  strftime('%Y-%W', datetime(closed_at, 'unixepoch')) AS bucket,
  0 AS opened,
  COUNT(*) AS closed
FROM issues
WHERE project_id = ?1
  AND closed_at IS NOT NULL
  AND closed_at >= ?2
GROUP BY bucket
ORDER BY bucket ASC;
```
Note: Merge opened+closed by bucket in Rust after fetching, or use a CTE.

### ANAL-03: Label Distribution Query
```sql
SELECT l.name, l.color, COUNT(il.issue_id) AS issue_count
FROM labels l
JOIN issue_labels il ON l.id = il.label_id
JOIN issues i ON il.issue_id = i.id
WHERE l.project_id = ?1
GROUP BY l.id, l.name, l.color
ORDER BY issue_count DESC
LIMIT 20;
```

### ANAL-05: Personal Stats Query
```sql
-- Issues resolved (ended sessions with ended_at set)
SELECT COUNT(DISTINCT issue_id) AS issues_resolved
FROM work_sessions
WHERE ended_at IS NOT NULL;

-- PRs merged: not tracked in local DB (Phase 2 only syncs issues)
-- Show command_count sum as proxy, or show "N/A" and document

-- Streak: see Pattern 3 above
```

### tauri.conf.json updater additions
```json
{
  "bundle": {
    "active": true,
    "targets": "all",
    "createUpdaterArtifacts": true,
    "icon": [...]
  },
  "plugins": {
    "sql": { "preload": ["sqlite:resolvekit.db"] },
    "updater": {
      "pubkey": "REPLACE_WITH_GENERATED_PUBKEY",
      "endpoints": [
        "https://github.com/marcussalinas/resolvekit/releases/latest/download/latest.json"
      ]
    }
  }
}
```

### lib.rs updater registration
```rust
// In setup() — desktop-only, after existing plugins
#[cfg(desktop)]
app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
```

### capabilities/default.json additions
```json
"updater:default"
```

### latest.json update manifest format
```json
{
  "version": "0.2.0",
  "notes": "Release notes",
  "pub_date": "2026-03-28T00:00:00Z",
  "platforms": {
    "darwin-x86_64": {
      "signature": "<content of .app.tar.gz.sig>",
      "url": "https://github.com/user/repo/releases/download/v0.2.0/ResolveKit_0.2.0_x64.app.tar.gz"
    },
    "darwin-aarch64": {
      "signature": "<content of .app.tar.gz.sig>",
      "url": "https://github.com/user/repo/releases/download/v0.2.0/ResolveKit_0.2.0_aarch64.app.tar.gz"
    },
    "linux-x86_64": {
      "signature": "<content of .AppImage.tar.gz.sig>",
      "url": "https://github.com/user/repo/releases/download/v0.2.0/resolve-kit_0.2.0_amd64.AppImage.tar.gz"
    },
    "windows-x86_64": {
      "signature": "<content of .msi.zip.sig>",
      "url": "https://github.com/user/repo/releases/download/v0.2.0/ResolveKit_0.2.0_x64-setup.msi.zip"
    }
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Recharts v2 (project STACK.md reference) | Recharts v3.8.1 | v3.0.0 Nov 2024 | `activeIndex` removed; `recharts-scale` dependency gone; `CategoricalChartState` gone; must use v3 API |
| Tauri updater v1 (different plugin API) | tauri-plugin-updater 2.x | Tauri v2.0 stable Oct 2024 | New plugin-based API; `Builder::new().build()` pattern; `createUpdaterArtifacts` key replaces v1 `updater` config |

**Deprecated/outdated:**
- `recharts 2.x` patterns: `activeIndex` prop on charts, `CategoricalChartState` in Customized, recharts-scale import — all removed in v3
- `react-smooth` dependency: removed in recharts v3, animations now internal
- Tauri v1 updater config format: completely different from v2 plugin approach

## Open Questions

1. **Closed issue data availability**
   - What we know: `do_sync_issues` only fetches `states: OPEN` from GitHub GraphQL
   - What's unclear: Whether ANAL-01 "closed" line and ANAL-02 time-to-close are meaningful with only open issues in cache
   - Recommendation: Add a secondary sync for recently-closed issues in the analytics commands, or show a "Closed issues not synced" notice in the UI for those metrics

2. **PRs merged metric (ANAL-05)**
   - What we know: `work_sessions` has no PR data; projects table has `pr_count` (open only)
   - What's unclear: Whether "PRs merged" should pull from GitHub API or be omitted from v1
   - Recommendation: Use `session command_count` as a proxy or call `gh pr list --state merged --json number --limit 50` at analytics page load — document the tradeoff

3. **Cross-project aggregate (ANAL-04)**
   - What we know: Same SQL queries can run across all project_ids
   - What's unclear: Whether this is a separate page/tab or a section on the same analytics page
   - Recommendation: Make it a tab selector ("Per-Project" vs "All Projects") in the analytics route — consistent with the existing UI tab patterns in the app

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| pnpm | Building/installing | ✓ | project uses pnpm | — |
| recharts | ANAL-01 through 05 | ✗ (not installed) | 3.8.1 to install | — (required) |
| @tauri-apps/plugin-updater | POLI-04 | ✗ (not installed) | 2.10.0 to install | — (required) |
| tauri-plugin-updater (Rust) | POLI-04 | ✗ (not in Cargo.toml) | 2.x to add | — (required) |
| TAURI_SIGNING_PRIVATE_KEY env var | POLI-03/04 signed builds | ✗ (dev env) | — | Skip signing for dev builds; use env var guard |

**Missing dependencies with no fallback:**
- `recharts` must be installed before any analytics component can be written
- `tauri-plugin-updater` (both npm and Cargo) must be added before POLI-04

**Missing dependencies with fallback:**
- Signing keys: dev builds can skip signing (`import.meta.env.DEV` guard on `check()`); only needed for actual release

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.2 |
| Config file | `vitest.config.ts` |
| Quick run command | `pnpm test:run` |
| Full suite command | `pnpm test:run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ANAL-01 | VelocityChart renders area chart with dual series | unit | `pnpm test:run -- src/components/analytics` | ❌ Wave 0 |
| ANAL-02 | TimeToClose stat card renders correctly | unit | `pnpm test:run -- src/components/analytics` | ❌ Wave 0 |
| ANAL-03 | LabelDistributionChart renders with data | unit | `pnpm test:run -- src/components/analytics` | ❌ Wave 0 |
| ANAL-04 | AnalyticsPage renders cross-project aggregate section | unit | `pnpm test:run -- src/routes` | ❌ Wave 0 |
| ANAL-05 | StatCard streak/resolved renders correctly | unit | `pnpm test:run -- src/components/analytics` | ❌ Wave 0 |
| POLI-03 | Tauri bundle config has createUpdaterArtifacts | manual | Inspect tauri.conf.json | — manual |
| POLI-04 | Update check fires on mount; shows dialog when update available | unit (mock) | `pnpm test:run -- src/components/analytics` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm test:run`
- **Per wave merge:** `pnpm test:run`
- **Phase gate:** Full suite green (currently 79 tests) before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/components/analytics/__tests__/VelocityChart.test.tsx` — covers ANAL-01
- [ ] `src/components/analytics/__tests__/LabelDistributionChart.test.tsx` — covers ANAL-03
- [ ] `src/components/analytics/__tests__/StatCard.test.tsx` — covers ANAL-05
- [ ] `src/routes/__tests__/AnalyticsPage.test.tsx` — covers ANAL-02, ANAL-04
- [ ] `src/__mocks__/recharts.ts` — required; recharts uses SVG/canvas not available in jsdom
- [ ] `src/__mocks__/@tauri-apps/plugin-updater.ts` — required; same scoped mock pattern as plugin-store, plugin-opener

## Project Constraints (from CLAUDE.md)

- **Framework**: Tauri 2.x — no Electron
- **Backend**: Rust — all analytics queries in Rust commands
- **Frontend**: React 18 + TypeScript + Tailwind CSS + Zustand
- **Database**: SQLite via sqlx SqlitePool (managed state, not tauri-plugin-sql frontend bindings)
- **Charts**: Recharts (project constraint) — NOT Chart.js
- **Pattern**: `get_pool()` via `app.try_state::<SqlitePool>()` — same as all other commands
- **Pattern**: Dynamic sqlx queries (not compile-time macros) — established in Phase 4
- **Pattern**: Flatten all specta output structs (no nested Vec<CustomStruct>) — established in Phase 2
- **Pattern**: `#[tauri::command] #[specta::specta]` on every new Rust command
- **Pattern**: Register commands in `lib.rs` invoke handler and update `bindings.ts`
- **Pattern**: Scoped mocks at `src/__mocks__/@tauri-apps/plugin-name.ts` for vitest
- **Pattern**: `createHashRouter` for Tauri WebView routing

## Sources

### Primary (HIGH confidence)
- `npm view recharts version` — 3.8.1 verified 2026-03-28
- `npm view @tauri-apps/plugin-updater version` — 2.10.0 verified 2026-03-28
- [Tauri Updater Plugin official docs](https://v2.tauri.app/plugin/updater/) — signing requirement, manifest format, frontend API verified
- [Tauri Distribute overview](https://v2.tauri.app/distribute/) — bundle targets, platform formats verified
- [Recharts 3.0 migration guide](https://github.com/recharts/recharts/wiki/3.0-migration-guide) — breaking changes verified

### Secondary (MEDIUM confidence)
- [Recharts AreaChart API](https://recharts.github.io/en-US/api/AreaChart) — dual series pattern confirmed
- [Tauri v2 Auto-updater guide](https://thatgurjot.com/til/tauri-auto-updater/) — env vars, latest.json format, dialog pattern confirmed against official docs
- [Tauri Windows Installer docs](https://v2.tauri.app/distribute/windows-installer/) — NSIS/MSI config

### Tertiary (LOW confidence)
- [recharts/recharts v3 discussion #5984](https://github.com/recharts/recharts/discussions/5984) — community migration notes; verified against migration guide

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions verified via npm registry and official Tauri docs
- Architecture patterns: HIGH — follows established Phase 2-5 patterns directly observable in codebase
- Pitfalls: HIGH — Recharts v3 breaking changes from official migration guide; updater signing from official docs
- SQL queries: MEDIUM — SQLite CTE streak pattern widely documented; closed_at gap is a confirmed code observation

**Research date:** 2026-03-28
**Valid until:** 2026-04-28 (30 days; recharts and Tauri plugins stable release cadence)
