# Phase 6: Analytics & Distribution - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Users gain insight into productivity trends and contribution patterns via analytics dashboards. The app ships as native installers for macOS, Windows, and Linux with auto-update support. This is the final phase — polish and distribution.

</domain>

<decisions>
## Implementation Decisions

### Analytics Charts
- Chart library: Recharts — lightweight, React-native
- Velocity chart: area chart (filled) with dual lines (opened vs closed over time)
- Time range: dropdown selector (7d / 30d / 90d / All time)
- Personal stats: cards row at top of analytics page (streak, issues resolved, PRs merged)

### Distribution
- Auto-update: Tauri updater plugin with dialog prompt
- Signing: self-signed for dev builds, proper signing for release
- Release channel: GitHub Releases with update manifest

### Claude's Discretion
- Exact Recharts configuration and color scheme
- Analytics query optimization
- Installer build configuration details
- Update manifest format

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/routes/analytics.tsx` — stub to replace with full dashboard
- `src-tauri/src/commands/` — Rust command pattern for analytics queries
- SQLite tables: issues, work_sessions — data sources for analytics
- All shadcn components, Zustand stores, TanStack Query patterns

### Integration Points
- Analytics route stub — replace with full dashboard
- SQLite queries for velocity, time-to-close, label distribution
- work_sessions table for personal contribution tracking
- Tauri bundler config in tauri.conf.json for installers

</code_context>

<specifics>
## Specific Ideas

- Label distribution as horizontal bar chart or pie chart
- Contribution streak calculated from work_sessions dates
- Time-to-close computed from issue created_at to closed_at
- Cross-project view aggregates per-project stats

</specifics>

<deferred>
## Deferred Ideas

None — final phase.

</deferred>
