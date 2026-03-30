import { useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent,
  DropdownMenuTrigger, DropdownMenuItem
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
  Table2, LayoutDashboard, RefreshCw, ChevronDown, X
} from "lucide-react";
import { useIssuesStore } from "@/stores/issues.store";
import type { LabelRow, MilestoneRow } from "@/types/github";

interface IssueFilterBarProps {
  projectId: string;
  labels: LabelRow[];
  milestones: MilestoneRow[];
  assignees: string[];      // unique logins from current issue list
  isSyncing: boolean;
  onSync: () => void;
  onKeywordChange: (keyword: string) => void;
  focusRef?: React.RefObject<HTMLInputElement | null>;
}

type SortOption = {
  label: string;
  sort_by: string;
  sort_dir: string;
};

const SORT_OPTIONS: SortOption[] = [
  { label: "Updated (newest)", sort_by: "updated_at", sort_dir: "DESC" },
  { label: "Updated (oldest)", sort_by: "updated_at", sort_dir: "ASC" },
  { label: "Created (newest)", sort_by: "created_at", sort_dir: "DESC" },
  { label: "Created (oldest)", sort_by: "created_at", sort_dir: "ASC" },
  { label: "Issue # (desc)", sort_by: "number", sort_dir: "DESC" },
];

export function IssueFilterBar({
  projectId: _projectId, labels, milestones, assignees,
  isSyncing, onSync, onKeywordChange, focusRef
}: IssueFilterBarProps) {
  const { filters, setFilters, clearFilters, viewMode, setViewMode } = useIssuesStore();
  const searchRef = useRef<HTMLInputElement>(null);

  // Expose search ref externally for F key shortcut
  useEffect(() => {
    if (focusRef) {
      (focusRef as React.MutableRefObject<HTMLInputElement | null>).current = searchRef.current;
    }
  }, [focusRef]);

  const activeSort = SORT_OPTIONS.find(
    (o) => o.sort_by === (filters.sort_by ?? "updated_at") && o.sort_dir === (filters.sort_dir ?? "DESC")
  ) ?? SORT_OPTIONS[0];

  const hasActiveFilters = filters.label || filters.assignee || filters.milestone || filters.state !== "OPEN";

  return (
    <div className="flex items-center gap-2 h-12 px-1">
      {/* View toggle */}
      <div className="flex items-center gap-1 mr-2">
        <Button
          variant="ghost"
          size="icon"
          className={`h-8 w-8 ${viewMode === "table" ? "bg-amber-500/20 text-amber-500" : ""}`}
          onClick={() => setViewMode("table")}
          title="Table view"
        >
          <Table2 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={`h-8 w-8 ${viewMode === "kanban" ? "bg-amber-500/20 text-amber-500" : ""}`}
          onClick={() => setViewMode("kanban")}
          title="Kanban view"
        >
          <LayoutDashboard className="h-4 w-4" />
        </Button>
      </div>

      {/* Keyword search */}
      <Input
        ref={searchRef}
        placeholder="Search issues..."
        className="h-8 w-48"
        defaultValue={filters.keyword ?? ""}
        onChange={(e) => onKeywordChange(e.target.value)}
      />

      {/* State filter */}
      <Select
        value={filters.state ?? "OPEN"}
        onValueChange={(v) => setFilters({ state: v === "ALL" ? undefined : v })}
      >
        <SelectTrigger className="h-8 w-28">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="OPEN">Open</SelectItem>
          <SelectItem value="CLOSED">Closed</SelectItem>
          <SelectItem value="ALL">All</SelectItem>
        </SelectContent>
      </Select>

      {/* Label filter */}
      {labels.length > 0 && (
        <Select
          value={filters.label ?? "__all__"}
          onValueChange={(v) => setFilters({ label: v === "__all__" ? undefined : v })}
        >
          <SelectTrigger className="h-8 w-32">
            <SelectValue placeholder="Label" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All labels</SelectItem>
            {labels.map((l) => (
              <SelectItem key={l.id} value={l.name}>
                <span
                  className="inline-block w-2 h-2 rounded-full mr-2"
                  style={{ backgroundColor: l.color }}
                />
                {l.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {/* Assignee filter */}
      {assignees.length > 0 && (
        <Select
          value={filters.assignee ?? "__all__"}
          onValueChange={(v) => setFilters({ assignee: v === "__all__" ? undefined : v })}
        >
          <SelectTrigger className="h-8 w-36">
            <SelectValue placeholder="Assignee" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All assignees</SelectItem>
            {assignees.map((login) => (
              <SelectItem key={login} value={login}>@{login}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {/* Milestone filter */}
      {milestones.length > 0 && (
        <Select
          value={filters.milestone ?? "__all__"}
          onValueChange={(v) => setFilters({ milestone: v === "__all__" ? undefined : v })}
        >
          <SelectTrigger className="h-8 w-36">
            <SelectValue placeholder="Milestone" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All milestones</SelectItem>
            {milestones.map((m) => (
              <SelectItem key={m.id} value={m.title}>{m.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {/* Sort */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs">
            {activeSort.label}
            <ChevronDown className="h-3 w-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {SORT_OPTIONS.map((opt) => (
            <DropdownMenuItem
              key={`${opt.sort_by}-${opt.sort_dir}`}
              className={activeSort.label === opt.label ? "text-amber-500" : ""}
              onClick={() => setFilters({ sort_by: opt.sort_by, sort_dir: opt.sort_dir })}
            >
              {opt.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Clear filters */}
      {hasActiveFilters && (
        <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs text-muted-foreground" onClick={clearFilters}>
          <X className="h-3 w-3" /> Clear
        </Button>
      )}

      {/* Sync button */}
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 ml-auto"
        onClick={onSync}
        disabled={isSyncing}
        title={isSyncing ? "Syncing..." : "Sync issues"}
      >
        <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin text-amber-500" : ""}`} />
      </Button>
    </div>
  );
}
