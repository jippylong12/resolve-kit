import { useState, useEffect } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { commands } from "@/bindings";
import type { VelocityPoint, LabelStat, TimeToCloseStat, PersonalStats, ResolutionStats } from "@/bindings";
import { unwrap, unwrapOr } from "@/lib/utils-result";
import type { ProjectRow } from "@/types/github";
import { useAnalyticsStore } from "@/stores/analytics.store";
import { VelocityChart } from "@/components/analytics/VelocityChart";
import { LabelDistributionChart } from "@/components/analytics/LabelDistributionChart";
import { StatCard } from "@/components/analytics/StatCard";
import { TimeRangeSelector } from "@/components/analytics/TimeRangeSelector";

export default function AnalyticsPage() {
  const { timeRange, setTimeRange } = useAnalyticsStore();

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [velocity, setVelocity] = useState<VelocityPoint[]>([]);
  const [labelDist, setLabelDist] = useState<LabelStat[]>([]);
  const [timeToClose, setTimeToClose] = useState<TimeToCloseStat | null>(null);
  const [personalStats, setPersonalStats] = useState<PersonalStats | null>(null);
  const [resolutionStats, setResolutionStats] = useState<ResolutionStats | null>(null);
  const [globalResolution, setGlobalResolution] = useState<ResolutionStats | null>(null);

  // Load projects
  useEffect(() => {
    commands.listProjects().then((result) => {
      const rows = unwrapOr(result, []);
      setProjects(rows);
      if (rows.length > 0 && !selectedProjectId) {
        setSelectedProjectId(rows[0].id);
      }
    }).catch(() => {});
  }, []);

  // Load personal stats + global resolution stats
  useEffect(() => {
    commands.getPersonalStats().then((r) => setPersonalStats(unwrap(r))).catch(() => {});
    commands.getResolutionStats("").then((r) => setGlobalResolution(unwrap(r))).catch(() => {});
  }, []);

  // Load per-project analytics when project or time range changes
  useEffect(() => {
    if (!selectedProjectId) return;
    const days = parseInt(timeRange);
    commands.getVelocity(selectedProjectId, days).then((r) => setVelocity(unwrapOr(r, []))).catch(() => {});
    commands.getLabelDistribution(selectedProjectId).then((r) => setLabelDist(unwrapOr(r, []))).catch(() => {});
    commands.getTimeToClose(selectedProjectId).then((r) => setTimeToClose(unwrap(r))).catch(() => {});
    commands.getResolutionStats(selectedProjectId).then((r) => setResolutionStats(unwrap(r))).catch(() => {});
  }, [selectedProjectId, timeRange]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold text-foreground">Analytics</h1>

      {/* Global stats cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard
          label="Total Issues"
          value={globalResolution?.total_issues ?? "—"}
        />
        <StatCard
          label="Open"
          value={globalResolution?.open ?? "—"}
        />
        <StatCard
          label="In Progress"
          value={globalResolution?.in_progress ?? "—"}
        />
        <StatCard
          label="Completed"
          value={globalResolution?.complete ?? "—"}
        />
        <StatCard
          label="Not Viable"
          value={globalResolution?.not_viable ?? "—"}
        />
        <StatCard
          label="PRs Created"
          value={globalResolution?.prs_created ?? "—"}
        />
      </div>

      {/* Personal performance */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard
          label="Streak"
          value={personalStats ? `${personalStats.streak_days} days` : "—"}
        />
        <StatCard
          label="Issues Resolved"
          value={personalStats ? personalStats.issues_resolved : "—"}
        />
        <StatCard
          label="Sessions"
          value={personalStats ? personalStats.sessions_completed : "—"}
        />
      </div>

      {/* Tab switcher */}
      <Tabs defaultValue="per-project">
        <TabsList>
          <TabsTrigger value="per-project">Per Project</TabsTrigger>
          <TabsTrigger value="all-projects">All Projects</TabsTrigger>
        </TabsList>

        {/* Per Project tab */}
        <TabsContent value="per-project" className="mt-4 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            {projects.length > 0 ? (
              <select
                className="rounded-md border border-border bg-card px-3 py-1.5 text-sm text-foreground"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-sm text-muted-foreground">No projects added yet</span>
            )}
            <TimeRangeSelector value={timeRange} onChange={setTimeRange} />
          </div>

          {/* Per-project resolution breakdown */}
          {resolutionStats && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <StatCard label="Total" value={resolutionStats.total_issues} />
              <StatCard label="Open" value={resolutionStats.open} />
              <StatCard label="In Progress" value={resolutionStats.in_progress} />
              <StatCard label="Completed" value={resolutionStats.complete} />
              <StatCard label="Not Viable" value={resolutionStats.not_viable} />
              <StatCard label="PRs Created" value={resolutionStats.prs_created} />
            </div>
          )}

          <div className="rounded-lg border border-border bg-card p-4">
            <h2 className="text-sm font-medium text-foreground mb-3">Issue Velocity</h2>
            <VelocityChart data={velocity} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-border bg-card p-4">
              <h2 className="text-sm font-medium text-foreground mb-3">Label Distribution</h2>
              <LabelDistributionChart data={labelDist} />
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <h2 className="text-sm font-medium text-foreground mb-3">Average Time to Close</h2>
              {timeToClose ? (
                <StatCard
                  label="Avg. Time to Close"
                  value={`${timeToClose.avg_days.toFixed(1)} days`}
                />
              ) : (
                <p className="text-sm text-muted-foreground">No closed issues yet</p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* All Projects tab */}
        <TabsContent value="all-projects" data-testid="all-projects-section" className="mt-4">
          <div data-testid="all-projects-section">
            <h2 className="text-sm font-semibold text-foreground mb-4">All Projects Overview</h2>
            {projects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No projects added yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-lg border border-border bg-card p-4"
                  >
                    <p className="font-medium text-foreground">{p.name}</p>
                    <p className="text-xs text-muted-foreground mt-1">{p.owner}/{p.name}</p>
                    <p className="text-sm text-muted-foreground mt-2">
                      {p.open_issue_count} open issues
                    </p>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-6 p-4 rounded-lg border border-border bg-card">
              <p className="text-xs text-muted-foreground">
                Cross-project velocity available per project in the Per Project tab above.
                Use the personal stats cards at the top for aggregate productivity tracking.
              </p>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
