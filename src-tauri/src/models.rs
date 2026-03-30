use serde::{Deserialize, Serialize};
use specta::Type;
use sqlx::FromRow;

/// Clone mode chosen by user when adding a project.
#[derive(Serialize, Deserialize, Type, Debug, Clone, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum SyncMode {
    Watch,
    Clone,
    ForkClone,
}

/// Returned from validate_repo and stored in projects table.
#[derive(Serialize, Deserialize, Type, Debug, Clone)]
pub struct RepoInfo {
    pub name: String,
    pub owner: String,
    pub description: Option<String>,
    pub url: String,
    pub open_issue_count: i32,
    pub pr_count: i32,
    pub is_fork: bool,
    pub upstream_url: Option<String>,
}

/// Full project row returned by list_projects.
#[derive(Serialize, Deserialize, Type, Debug, Clone, FromRow)]
pub struct ProjectRow {
    pub id: String,
    pub github_url: String,
    pub name: String,
    pub owner: String,
    pub description: Option<String>,
    pub mode: String,
    pub local_path: Option<String>,
    pub open_issue_count: i32,
    pub pr_count: i32,
    pub is_fork: bool,
    pub upstream_url: Option<String>,
    pub last_activity: Option<i32>,
    pub synced_at: Option<i32>,
    pub created_at: i32,
}

/// Filter + sort parameters for list_issues query.
/// All fields optional — omit to apply no filter on that dimension.
#[derive(Serialize, Deserialize, Type, Debug, Clone)]
pub struct IssueFilters {
    pub state: Option<String>,       // "OPEN" | "CLOSED" | None (all)
    pub label: Option<String>,       // label name exact match
    pub assignee: Option<String>,    // login exact match
    pub milestone: Option<String>,   // milestone title exact match
    pub keyword: Option<String>,     // LIKE search on title + body
    pub sort_by: Option<String>,     // "updated_at" | "created_at" | "number" — default updated_at
    pub sort_dir: Option<String>,    // "ASC" | "DESC" — default DESC
}

/// Flat issue row for the issue list — no nested Vecs (specta compatibility).
/// label_names and assignee_logins are comma-separated strings from SQL GROUP_CONCAT.
#[derive(Serialize, Deserialize, Type, Debug, Clone, FromRow)]
pub struct IssueRow {
    pub id: String,
    pub project_id: String,
    pub number: i32,
    pub title: String,
    pub state: String,
    pub url: String,
    pub author_login: Option<String>,
    pub created_at: i32,
    pub updated_at: i32,
    pub closed_at: Option<i32>,
    pub comment_count: i32,
    pub milestone_title: Option<String>,
    /// Comma-separated label names e.g. "bug,enhancement"
    pub label_names: Option<String>,
    /// Comma-separated label colors e.g. "#d73a4a,#0075ca"
    pub label_colors: Option<String>,
    /// Comma-separated assignee logins
    pub assignee_logins: Option<String>,
    /// Comma-separated assignee avatar URLs
    pub assignee_avatars: Option<String>,
    /// Internal resolution status: pending, in_progress, complete, not_viable
    pub resolution: String,
}

/// Full issue detail including body (not in IssueRow to keep list queries fast).
#[derive(Serialize, Deserialize, Type, Debug, Clone, FromRow)]
pub struct IssueDetail {
    pub id: String,
    pub project_id: String,
    pub number: i32,
    pub title: String,
    pub body: Option<String>,
    pub state: String,
    pub url: String,
    pub author_login: Option<String>,
    pub created_at: i32,
    pub updated_at: i32,
    pub closed_at: Option<i32>,
    pub comment_count: i32,
    pub milestone_title: Option<String>,
    pub milestone_due_on: Option<i32>,
    pub label_names: Option<String>,
    pub label_colors: Option<String>,
    pub assignee_logins: Option<String>,
    pub assignee_avatars: Option<String>,
    /// Internal resolution status: pending, in_progress, complete, not_viable
    pub resolution: String,
}

/// A single cached comment.
#[derive(Serialize, Deserialize, Type, Debug, Clone, FromRow)]
pub struct CommentRow {
    pub id: String,
    pub issue_id: String,
    pub author_login: Option<String>,
    pub body: String,
    pub created_at: i32,
    pub updated_at: i32,
}

/// A label (for filter dropdowns).
#[derive(Serialize, Deserialize, Type, Debug, Clone, FromRow)]
pub struct LabelRow {
    pub id: String,
    pub name: String,
    pub color: String,
}

/// A milestone (for filter dropdowns).
#[derive(Serialize, Deserialize, Type, Debug, Clone, FromRow)]
pub struct MilestoneRow {
    pub id: String,
    pub title: String,
    pub due_on: Option<i32>,
}
