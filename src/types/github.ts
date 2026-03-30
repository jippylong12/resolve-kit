// TypeScript mirrors of src-tauri/src/models.rs types
// Keep in sync manually — tauri-specta generates these on `pnpm tauri dev`
// but this file provides IDE support before first dev launch.

export type SyncMode = "watch" | "clone" | "fork_clone";

export interface RepoInfo {
  name: string;
  owner: string;
  description: string | null;
  url: string;
  open_issue_count: number;
  pr_count: number;
  is_fork: boolean;
  upstream_url: string | null;
}

export interface ProjectRow {
  id: string;
  github_url: string;
  name: string;
  owner: string;
  description: string | null;
  mode: string;
  local_path: string | null;
  open_issue_count: number;
  pr_count: number;
  is_fork: boolean;
  upstream_url: string | null;
  last_activity: number | null;   // Unix epoch
  synced_at: number | null;       // Unix epoch
  created_at: number;             // Unix epoch
}

export interface IssueFilters {
  state?: string;       // "OPEN" | "CLOSED" | undefined (all)
  label?: string;
  assignee?: string;
  milestone?: string;
  keyword?: string;
  sort_by?: string;     // "updated_at" | "created_at" | "number"
  sort_dir?: string;    // "ASC" | "DESC"
}

/**
 * Flat issue row for list views.
 * label_names, label_colors, assignee_logins, assignee_avatars are comma-separated strings.
 * Split with .split(",").filter(Boolean) to get arrays.
 */
export interface IssueRow {
  id: string;
  project_id: string;
  number: number;
  title: string;
  state: string;
  url: string;
  author_login: string | null;
  created_at: number;
  updated_at: number;
  closed_at: number | null;
  comment_count: number;
  milestone_title: string | null;
  label_names: string | null;      // e.g. "bug,enhancement"
  label_colors: string | null;     // e.g. "#d73a4a,#0075ca"
  assignee_logins: string | null;  // e.g. "alice,bob"
  assignee_avatars: string | null; // e.g. "https://...,https://..."
  resolution: string;             // "pending" | "in_progress" | "complete" | "not_viable"
}

export interface IssueDetail {
  id: string;
  project_id: string;
  number: number;
  title: string;
  body: string | null;
  state: string;
  url: string;
  author_login: string | null;
  created_at: number;
  updated_at: number;
  closed_at: number | null;
  comment_count: number;
  milestone_title: string | null;
  milestone_due_on: number | null;
  label_names: string | null;
  label_colors: string | null;
  assignee_logins: string | null;
  assignee_avatars: string | null;
  resolution: string;             // "pending" | "in_progress" | "complete" | "not_viable"
}

export interface CommentRow {
  id: string;
  issue_id: string;
  author_login: string | null;
  body: string;
  created_at: number;
  updated_at: number;
}

export interface LabelRow {
  id: string;
  name: string;
  color: string;
}

export interface MilestoneRow {
  id: string;
  title: string;
  due_on: number | null;
}

// Utility: split a comma-joined string into a non-empty array
export function splitComma(s: string | null): string[] {
  return s ? s.split(",").filter(Boolean) : [];
}

// Utility: pair label names + colors into typed objects
export function parseLabels(row: IssueRow | IssueDetail): Array<{ name: string; color: string }> {
  const names = splitComma(row.label_names);
  const colors = splitComma(row.label_colors);
  return names.map((name, i) => ({ name, color: colors[i] ?? "#6B7280" }));
}

// Utility: pair assignee logins + avatars
export function parseAssignees(row: IssueRow | IssueDetail): Array<{ login: string; avatar: string }> {
  const logins = splitComma(row.assignee_logins);
  const avatars = splitComma(row.assignee_avatars);
  return logins.map((login, i) => ({ login, avatar: avatars[i] ?? "" }));
}

// Utility: single-unit relative time string e.g. "2h ago", "1w ago", "1y ago"
function relativeLabel(epoch: number): string {
  const diff = Date.now() / 1000 - epoch;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;   // < 7 days
  if (diff < 2592000) return `${Math.floor(diff / 604800)}w ago`; // < 30 days
  if (diff < 31536000) return `${Math.floor(diff / 2592000)}mo ago`; // < 365 days
  return `${Math.floor(diff / 31536000)}y ago`;
}

// Utility: epoch to "Mar 15, 2024 (1y ago)" format
export function relativeTime(epoch: number): string {
  const date = new Date(epoch * 1000);
  const formatted = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return `${formatted} (${relativeLabel(epoch)})`;
}
