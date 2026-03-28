// AUTO-GENERATED stub — run `pnpm tauri dev` to regenerate from tauri-specta
// Updated manually with Phase 2 command signatures

import type {
  RepoInfo, ProjectRow, IssueFilters, IssueRow,
  IssueDetail, CommentRow, LabelRow, MilestoneRow, SyncMode
} from "@/types/github";

// Helper for cleaner command definitions
export async function cmd<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke(name, args);
}

export const commands = {
  // Phase 1
  detectGh: (): Promise<CliStatus> => cmd("detect_gh"),
  detectClaude: (): Promise<CliStatus> => cmd("detect_claude"),

  // Phase 2 — Projects
  validateRepo: (url: string): Promise<RepoInfo> =>
    cmd("validate_repo", { url }),
  addProject: (repoInfo: RepoInfo, mode: SyncMode): Promise<string> =>
    cmd("add_project", { repoInfo, mode }),
  removeProject: (projectId: string): Promise<void> =>
    cmd("remove_project", { projectId }),
  listProjects: (): Promise<ProjectRow[]> =>
    cmd("list_projects"),
  syncIssues: (projectId: string): Promise<void> =>
    cmd("sync_issues", { projectId }),

  // Phase 2 — Issues
  listIssues: (projectId: string, filters: IssueFilters): Promise<IssueRow[]> =>
    cmd("list_issues", { projectId, filters }),
  getIssue: (projectId: string, issueNumber: number): Promise<IssueDetail> =>
    cmd("get_issue", { projectId, issueNumber }),
  getComments: (projectId: string, issueNumber: number): Promise<CommentRow[]> =>
    cmd("get_comments", { projectId, issueNumber }),
  getLabels: (projectId: string): Promise<LabelRow[]> =>
    cmd("get_labels", { projectId }),
  getMilestones: (projectId: string): Promise<MilestoneRow[]> =>
    cmd("get_milestones", { projectId }),
  postComment: (projectId: string, issueNumber: number, body: string): Promise<void> =>
    cmd("post_comment", { projectId, issueNumber, body }),

  // Phase 5 — Workspace actions
  createBranch: (issueNumber: number, repoSlug: string): Promise<string> =>
    cmd("create_branch", { issueNumber, repoSlug }),
  createPr: (repoSlug: string): Promise<string> =>
    cmd("create_pr", { repoSlug }),

  // Phase 5 — Notifications
  listNotifications: (): Promise<NotificationThread[]> =>
    cmd("list_notifications"),

  // Phase 6 — Analytics
  getVelocity: (projectId: string, days: number): Promise<VelocityPoint[]> =>
    cmd("get_velocity", { projectId, days }),
  getTimeToClose: (projectId: string): Promise<TimeToCloseStat> =>
    cmd("get_time_to_close", { projectId }),
  getLabelDistribution: (projectId: string): Promise<LabelStat[]> =>
    cmd("get_label_distribution", { projectId }),
  getPersonalStats: (): Promise<PersonalStats> =>
    cmd("get_personal_stats"),
};

export interface VelocityPoint {
  bucket: string;
  opened: number;
  closed: number;
}

export interface TimeToCloseStat {
  avg_days: number;
  sample_count: number;
}

export interface LabelStat {
  name: string;
  color: string;
  issue_count: number;
}

export interface PersonalStats {
  streak_days: number;
  issues_resolved: number;
  sessions_completed: number;
}

export interface CliStatus {
  found: boolean;
  path: string | null;
  auth_ok: boolean | null;
}

export interface NotificationThread {
  id: string;
  reason: string;
  subject_title: string;
  subject_type: string;
  repository_full_name: string;
  repository_name: string;
  updated_at: string;
  unread: boolean;
}
