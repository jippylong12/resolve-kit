use crate::models::{CommentRow, IssueDetail, IssueFilters, IssueRow, LabelRow, MilestoneRow};
use serde_json::Value;
use sqlx::sqlite::SqlitePool;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;

// ── DB helper ──────────────────────────────────────────────────────────────

/// Get the managed SQLite pool from Tauri app state.
/// The pool is initialized in lib.rs setup() and managed via app.manage().
fn get_pool(app: &AppHandle) -> Result<SqlitePool, String> {
    app.try_state::<SqlitePool>()
        .map(|s| s.inner().clone())
        .ok_or_else(|| "SQLite pool not initialized".to_string())
}

// ── commands ───────────────────────────────────────────────────────────────

/// Return filtered + sorted issues for a project.
/// All filtering happens in SQL — no JS-side filtering.
/// label_names, label_colors, assignee_logins, assignee_avatars are comma-joined via GROUP_CONCAT.
#[tauri::command]
#[specta::specta]
pub async fn list_issues(
    app: AppHandle,
    project_id: String,
    filters: IssueFilters,
) -> Result<Vec<IssueRow>, String> {
    let pool = get_pool(&app)?;

    let sort_col = match filters.sort_by.as_deref() {
        Some("created_at") => "i.created_at",
        Some("number") => "i.number",
        _ => "i.updated_at",
    };
    let sort_dir = match filters.sort_dir.as_deref() {
        Some("ASC") => "ASC",
        _ => "DESC",
    };

    // Build WHERE clauses; collect filter string values for binding
    let mut where_clauses = vec!["i.project_id = ?".to_string()];
    let mut string_params: Vec<String> = vec![project_id];
    let keyword_param: Option<String>;

    if let Some(state) = &filters.state {
        where_clauses.push("i.state = ?".to_string());
        string_params.push(state.clone());
    }

    if let Some(keyword) = &filters.keyword {
        where_clauses.push("(i.title LIKE ? OR i.body LIKE ?)".to_string());
        keyword_param = Some(format!("%{}%", keyword));
    } else {
        keyword_param = None;
    }

    if let Some(milestone) = &filters.milestone {
        where_clauses.push("m.title = ?".to_string());
        string_params.push(milestone.clone());
    }

    if let Some(label) = &filters.label {
        where_clauses.push(
            "EXISTS (SELECT 1 FROM issue_labels il2 JOIN labels l2 ON il2.label_id = l2.id WHERE il2.issue_id = i.id AND l2.name = ?)"
                .to_string(),
        );
        string_params.push(label.clone());
    }

    if let Some(assignee) = &filters.assignee {
        where_clauses.push(
            "EXISTS (SELECT 1 FROM issue_assignees ia2 WHERE ia2.issue_id = i.id AND ia2.login = ?)"
                .to_string(),
        );
        string_params.push(assignee.clone());
    }

    let where_sql = where_clauses.join(" AND ");

    let sql = format!(
        r#"
        SELECT
            i.id, i.project_id, i.number, i.title, i.state, i.url,
            i.author_login, i.created_at, i.updated_at, i.closed_at,
            i.comment_count,
            m.title AS milestone_title,
            GROUP_CONCAT(DISTINCT l.name) AS label_names,
            GROUP_CONCAT(DISTINCT l.color) AS label_colors,
            GROUP_CONCAT(DISTINCT ia.login) AS assignee_logins,
            GROUP_CONCAT(DISTINCT ia.avatar_url) AS assignee_avatars,
            i.resolution
        FROM issues i
        LEFT JOIN milestones m ON i.milestone_id = m.id
        LEFT JOIN issue_labels il ON il.issue_id = i.id
        LEFT JOIN labels l ON il.label_id = l.id
        LEFT JOIN issue_assignees ia ON ia.issue_id = i.id
        WHERE {where_sql}
        GROUP BY i.id
        ORDER BY {sort_col} {sort_dir}
        "#
    );

    // Bind parameters in the order WHERE clauses were added.
    // We build the query manually because sqlx doesn't support runtime-variable bind counts.
    let mut param_iter = string_params.iter();

    // project_id (always first)
    let mut q = sqlx::query_as::<_, IssueRow>(&sql).bind(param_iter.next().unwrap());

    // state (if present)
    if filters.state.is_some() {
        q = q.bind(param_iter.next().unwrap());
    }
    // keyword x2 (LIKE ? OR ... LIKE ?) — same value twice
    if let Some(ref kw) = keyword_param {
        q = q.bind(kw).bind(kw);
    }
    // milestone (if present)
    if filters.milestone.is_some() {
        q = q.bind(param_iter.next().unwrap());
    }
    // label (if present)
    if filters.label.is_some() {
        q = q.bind(param_iter.next().unwrap());
    }
    // assignee (if present)
    if filters.assignee.is_some() {
        q = q.bind(param_iter.next().unwrap());
    }

    q.fetch_all(&pool).await.map_err(|e| e.to_string())
}

/// Return full issue detail by project_id + issue number.
/// Includes body (omitted from IssueRow for list performance).
#[tauri::command]
#[specta::specta]
pub async fn get_issue(
    app: AppHandle,
    project_id: String,
    issue_number: i32,
) -> Result<IssueDetail, String> {
    let pool = get_pool(&app)?;

    let row = sqlx::query_as::<_, IssueDetail>(
        r#"
        SELECT
            i.id, i.project_id, i.number, i.title, i.body, i.state, i.url,
            i.author_login, i.created_at, i.updated_at, i.closed_at, i.comment_count,
            m.title AS milestone_title, m.due_on AS milestone_due_on,
            GROUP_CONCAT(DISTINCT l.name) AS label_names,
            GROUP_CONCAT(DISTINCT l.color) AS label_colors,
            GROUP_CONCAT(DISTINCT ia.login) AS assignee_logins,
            GROUP_CONCAT(DISTINCT ia.avatar_url) AS assignee_avatars,
            i.resolution
        FROM issues i
        LEFT JOIN milestones m ON i.milestone_id = m.id
        LEFT JOIN issue_labels il ON il.issue_id = i.id
        LEFT JOIN labels l ON il.label_id = l.id
        LEFT JOIN issue_assignees ia ON ia.issue_id = i.id
        WHERE i.project_id = ? AND i.number = ?
        GROUP BY i.id
        "#,
    )
    .bind(&project_id)
    .bind(issue_number)
    .fetch_optional(&pool)
    .await
    .map_err(|e| e.to_string())?;

    row.ok_or_else(|| format!("Issue #{} not found", issue_number))
}

/// Return all labels for a project (used to populate filter dropdowns).
#[tauri::command]
#[specta::specta]
pub async fn get_labels(app: AppHandle, project_id: String) -> Result<Vec<LabelRow>, String> {
    let pool = get_pool(&app)?;

    sqlx::query_as::<_, LabelRow>(
        "SELECT id, name, color FROM labels WHERE project_id = ? ORDER BY name ASC",
    )
    .bind(&project_id)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())
}

/// Return all milestones for a project (used to populate filter dropdowns).
#[tauri::command]
#[specta::specta]
pub async fn get_milestones(
    app: AppHandle,
    project_id: String,
) -> Result<Vec<MilestoneRow>, String> {
    let pool = get_pool(&app)?;

    sqlx::query_as::<_, MilestoneRow>(
        "SELECT id, title, due_on FROM milestones WHERE project_id = ? ORDER BY title ASC",
    )
    .bind(&project_id)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())
}

/// Fetch comments for an issue from GitHub via gh CLI and cache in SQLite.
/// On subsequent calls, returns cached data. Cache is invalidated after post_comment.
#[tauri::command]
#[specta::specta]
pub async fn get_comments(
    app: AppHandle,
    project_id: String,
    issue_number: i32,
) -> Result<Vec<CommentRow>, String> {
    let pool = get_pool(&app)?;

    // Get issue id
    let issue_id: Option<String> =
        sqlx::query_scalar("SELECT id FROM issues WHERE project_id = ? AND number = ?")
            .bind(&project_id)
            .bind(issue_number)
            .fetch_optional(&pool)
            .await
            .map_err(|e| e.to_string())?;

    let issue_id = issue_id.ok_or("Issue not found")?;

    // Check if we have cached comments
    let cached = sqlx::query_as::<_, CommentRow>(
        "SELECT id, issue_id, author_login, body, created_at, updated_at FROM comments WHERE issue_id = ? ORDER BY created_at ASC",
    )
    .bind(&issue_id)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())?;

    if !cached.is_empty() {
        return Ok(cached);
    }

    // No cache — fetch from GitHub via gh CLI
    // Use upstream_url for forks (issues live on the parent repo)
    let row: Option<(String, Option<String>)> =
        sqlx::query_as("SELECT github_url, upstream_url FROM projects WHERE id = ?")
            .bind(&project_id)
            .fetch_optional(&pool)
            .await
            .map_err(|e| e.to_string())?;

    let (github_url, upstream_url) = row.unwrap_or_default();
    let effective_url = upstream_url.unwrap_or(github_url);

    // Parse owner/repo from URL like https://github.com/owner/repo
    let parts: Vec<&str> = effective_url.trim_end_matches('/').rsplitn(3, '/').collect();
    let repo_name = parts.first().copied().unwrap_or("");
    let owner = parts.get(1).copied().unwrap_or("");

    let api_path = format!(
        "/repos/{}/{}/issues/{}/comments?per_page=100",
        owner, repo_name, issue_number
    );

    let output = app
        .shell()
        .command("gh")
        .args(["api", &api_path])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        // Return empty list — don't fail issue detail view on comment fetch error
        return Ok(vec![]);
    }

    let raw_comments: Vec<Value> =
        serde_json::from_slice(&output.stdout).unwrap_or_default();

    let parse_ts = |s: &str| -> i32 {
        chrono::DateTime::parse_from_rfc3339(s)
            .map(|dt| dt.timestamp() as i32)
            .unwrap_or(0)
    };

    let mut result = Vec::new();
    for c in &raw_comments {
        let cid = c["node_id"].as_str().unwrap_or_default();
        let author = c["user"]["login"].as_str().unwrap_or_default();
        let body = c["body"].as_str().unwrap_or_default();
        let created = c["created_at"].as_str().map(parse_ts).unwrap_or(0);
        let updated = c["updated_at"].as_str().map(parse_ts).unwrap_or(0);

        let _ = sqlx::query(
            "INSERT OR IGNORE INTO comments (id, issue_id, author_login, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(cid)
        .bind(&issue_id)
        .bind(author)
        .bind(body)
        .bind(created)
        .bind(updated)
        .execute(&pool)
        .await;

        result.push(CommentRow {
            id: cid.to_string(),
            issue_id: issue_id.clone(),
            author_login: if author.is_empty() {
                None
            } else {
                Some(author.to_string())
            },
            body: body.to_string(),
            created_at: created,
            updated_at: updated,
        });
    }

    Ok(result)
}

/// Post a comment on a GitHub issue via `gh issue comment`.
/// Clears the comment cache for this issue so next fetch re-loads from GitHub.
#[tauri::command]
#[specta::specta]
pub async fn post_comment(
    app: AppHandle,
    project_id: String,
    issue_number: i32,
    body: String,
) -> Result<(), String> {
    let pool = get_pool(&app)?;

    // Get issue id and project URL — use upstream_url for forks
    let row: Option<(String, String, Option<String>)> = sqlx::query_as(
        "SELECT i.id, p.github_url, p.upstream_url FROM issues i JOIN projects p ON i.project_id = p.id WHERE i.project_id = ? AND i.number = ?",
    )
    .bind(&project_id)
    .bind(issue_number)
    .fetch_optional(&pool)
    .await
    .map_err(|e| e.to_string())?;

    let (issue_id, github_url, upstream_url) = row.ok_or("Issue not found")?;
    let effective_url = upstream_url.unwrap_or(github_url);

    // Parse owner/repo from URL
    let parts: Vec<&str> = effective_url.trim_end_matches('/').rsplitn(3, '/').collect();
    let repo_name = parts.first().copied().unwrap_or("");
    let owner = parts.get(1).copied().unwrap_or("");
    let repo_ref = format!("{}/{}", owner, repo_name);

    let output = app
        .shell()
        .command("gh")
        .args([
            "issue",
            "comment",
            &issue_number.to_string(),
            "--repo",
            &repo_ref,
            "--body",
            &body,
        ])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        return Err(format!("Could not post comment: {}", stderr.trim()));
    }

    // Invalidate comment cache so next get_comments re-fetches from GitHub
    sqlx::query("DELETE FROM comments WHERE issue_id = ?")
        .bind(&issue_id)
        .execute(&pool)
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}

/// Update the internal resolution status of an issue.
/// Valid values: "pending", "in_progress", "complete", "not_viable"
#[tauri::command]
#[specta::specta]
pub async fn set_issue_resolution(
    app: AppHandle,
    project_id: String,
    issue_number: i32,
    resolution: String,
) -> Result<(), String> {
    let pool = get_pool(&app)?;

    let valid = ["pending", "in_progress", "complete", "not_viable"];
    if !valid.contains(&resolution.as_str()) {
        return Err(format!("Invalid resolution: {}", resolution));
    }

    let rows = sqlx::query(
        "UPDATE issues SET resolution = ? WHERE project_id = ? AND number = ?",
    )
    .bind(&resolution)
    .bind(&project_id)
    .bind(issue_number)
    .execute(&pool)
    .await
    .map_err(|e| e.to_string())?;

    if rows.rows_affected() == 0 {
        return Err(format!("Issue #{} not found", issue_number));
    }

    // Update the project's active issue count
    let active_count: i32 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM issues WHERE project_id = ? AND resolution NOT IN ('complete', 'not_viable')",
    )
    .bind(&project_id)
    .fetch_one(&pool)
    .await
    .unwrap_or(0);

    let _ = sqlx::query("UPDATE projects SET open_issue_count = ? WHERE id = ?")
        .bind(active_count)
        .bind(&project_id)
        .execute(&pool)
        .await;

    Ok(())
}

/// Store the Claude session ID for an issue so it can be resumed later.
#[tauri::command]
#[specta::specta]
pub async fn set_claude_session(
    app: AppHandle,
    project_id: String,
    issue_number: i32,
    session_id: String,
) -> Result<(), String> {
    let pool = get_pool(&app)?;

    sqlx::query(
        "UPDATE issues SET claude_session_id = ? WHERE project_id = ? AND number = ?",
    )
    .bind(&session_id)
    .bind(&project_id)
    .bind(issue_number)
    .execute(&pool)
    .await
    .map(|_| ())
    .map_err(|e| e.to_string())
}

/// Get the Claude session ID for an issue (if any).
#[tauri::command]
#[specta::specta]
pub async fn get_claude_session(
    app: AppHandle,
    project_id: String,
    issue_number: i32,
) -> Result<Option<String>, String> {
    let pool = get_pool(&app)?;

    sqlx::query_scalar::<_, Option<String>>(
        "SELECT claude_session_id FROM issues WHERE project_id = ? AND number = ?",
    )
    .bind(&project_id)
    .bind(issue_number)
    .fetch_optional(&pool)
    .await
    .map(|row| row.flatten())
    .map_err(|e| e.to_string())
}
