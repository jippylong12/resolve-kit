use crate::models::{CommentRow, IssueDetail, IssueFilters, IssueRow, LabelRow, MilestoneRow};
use serde_json::Value;
use sqlx::sqlite::SqlitePool;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;

// ── DB helpers ─────────────────────────────────────────────────────────────

/// Open a SQLite pool to the app's resolvekit.db in app_config_dir.
/// The file is created and migrated by tauri-plugin-sql at startup — we just
/// open a second connection to the same file for direct sqlx queries.
async fn open_pool(app: &AppHandle) -> Result<SqlitePool, String> {
    let mut db_path = app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?;
    db_path.push("resolvekit.db");
    let url = format!("sqlite:{}", db_path.to_string_lossy());
    SqlitePool::connect(&url).await.map_err(|e| e.to_string())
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
    let pool = open_pool(&app).await?;

    let sort_col = match filters.sort_by.as_deref() {
        Some("created_at") => "i.created_at",
        Some("number") => "i.number",
        _ => "i.updated_at",
    };
    let sort_dir = match filters.sort_dir.as_deref() {
        Some("ASC") => "ASC",
        _ => "DESC",
    };

    // Build WHERE clauses; collect filter values as strings for binding
    let mut where_clauses = vec!["i.project_id = ?".to_string()];
    let mut string_params: Vec<String> = vec![project_id];
    let mut keyword_param: Option<String> = None;

    if let Some(state) = &filters.state {
        where_clauses.push("i.state = ?".to_string());
        string_params.push(state.clone());
    }

    if let Some(keyword) = &filters.keyword {
        where_clauses.push("(i.title LIKE ? OR i.body LIKE ?)".to_string());
        keyword_param = Some(format!("%{}%", keyword));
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
            GROUP_CONCAT(DISTINCT ia.avatar_url) AS assignee_avatars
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

    // Build query manually — sqlx doesn't support dynamic bind count at compile time
    let mut q = sqlx::query_as::<_, IssueRow>(&sql);
    // Bind positional params in the order clauses were added
    let mut param_iter = string_params.iter();
    // project_id (always first)
    q = q.bind(param_iter.next().unwrap());
    // state (if present)
    if filters.state.is_some() {
        q = q.bind(param_iter.next().unwrap());
    }
    // keyword x2 (if present)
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

    let rows = q.fetch_all(&pool).await.map_err(|e| e.to_string())?;
    Ok(rows)
}

/// Return full issue detail by project_id + issue number.
/// Includes body (omitted from IssueRow for list performance).
#[tauri::command]
#[specta::specta]
pub async fn get_issue(
    app: AppHandle,
    project_id: String,
    issue_number: i64,
) -> Result<IssueDetail, String> {
    let pool = open_pool(&app).await?;

    let row = sqlx::query_as::<_, IssueDetail>(
        r#"
        SELECT
            i.id, i.project_id, i.number, i.title, i.body, i.state, i.url,
            i.author_login, i.created_at, i.updated_at, i.closed_at, i.comment_count,
            m.title AS milestone_title, m.due_on AS milestone_due_on,
            GROUP_CONCAT(DISTINCT l.name) AS label_names,
            GROUP_CONCAT(DISTINCT l.color) AS label_colors,
            GROUP_CONCAT(DISTINCT ia.login) AS assignee_logins,
            GROUP_CONCAT(DISTINCT ia.avatar_url) AS assignee_avatars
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
    let pool = open_pool(&app).await?;

    let rows = sqlx::query_as::<_, LabelRow>(
        "SELECT id, name, color FROM labels WHERE project_id = ? ORDER BY name ASC",
    )
    .bind(&project_id)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())?;

    Ok(rows)
}

/// Return all milestones for a project (used to populate filter dropdowns).
#[tauri::command]
#[specta::specta]
pub async fn get_milestones(
    app: AppHandle,
    project_id: String,
) -> Result<Vec<MilestoneRow>, String> {
    let pool = open_pool(&app).await?;

    let rows = sqlx::query_as::<_, MilestoneRow>(
        "SELECT id, title, due_on FROM milestones WHERE project_id = ? ORDER BY title ASC",
    )
    .bind(&project_id)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())?;

    Ok(rows)
}

/// Fetch comments for an issue from GitHub via gh CLI and cache in SQLite.
/// On subsequent calls, returns cached data. Cache is invalidated after post_comment.
#[tauri::command]
#[specta::specta]
pub async fn get_comments(
    app: AppHandle,
    project_id: String,
    issue_number: i64,
) -> Result<Vec<CommentRow>, String> {
    let pool = open_pool(&app).await?;

    // Get issue id
    let issue_id: Option<String> = sqlx::query_scalar(
        "SELECT id FROM issues WHERE project_id = ? AND number = ?",
    )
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
    let github_url: Option<String> =
        sqlx::query_scalar("SELECT github_url FROM projects WHERE id = ?")
            .bind(&project_id)
            .fetch_optional(&pool)
            .await
            .map_err(|e| e.to_string())?;

    let github_url = github_url.unwrap_or_default();

    // Parse owner/repo from URL like https://github.com/owner/repo
    let parts: Vec<&str> = github_url.trim_end_matches('/').rsplitn(3, '/').collect();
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

    let parse_ts = |s: &str| -> i64 {
        chrono::DateTime::parse_from_rfc3339(s)
            .map(|dt| dt.timestamp())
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
    issue_number: i64,
    body: String,
) -> Result<(), String> {
    let pool = open_pool(&app).await?;

    // Get issue id and project URL in one query
    let row: Option<(String, String)> = sqlx::query_as(
        "SELECT i.id, p.github_url FROM issues i JOIN projects p ON i.project_id = p.id WHERE i.project_id = ? AND i.number = ?",
    )
    .bind(&project_id)
    .bind(issue_number)
    .fetch_optional(&pool)
    .await
    .map_err(|e| e.to_string())?;

    let (issue_id, github_url) = row.ok_or("Issue not found")?;

    // Parse owner/repo from URL
    let parts: Vec<&str> = github_url.trim_end_matches('/').rsplitn(3, '/').collect();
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
