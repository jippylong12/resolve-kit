use crate::models::{ProjectRow, RepoInfo, SyncMode};
use serde_json::Value;
use sqlx::sqlite::SqlitePool;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;
use uuid::Uuid;

/// Get the managed SQLite pool from Tauri app state.
/// The pool is initialized in lib.rs setup() and managed via app.manage().
fn get_pool(app: &AppHandle) -> Result<SqlitePool, String> {
    app.try_state::<SqlitePool>()
        .map(|s| s.inner().clone())
        .ok_or_else(|| "SQLite pool not initialized".to_string())
}

/// Validate a GitHub repo URL using `gh repo view --json`.
/// Returns RepoInfo with name, owner, description, open issue count, PR count.
#[tauri::command]
#[specta::specta]
pub async fn validate_repo(app: AppHandle, url: String) -> Result<RepoInfo, String> {
    let output = app
        .shell()
        .command("gh")
        .args([
            "repo",
            "view",
            &url,
            "--json",
            "name,owner,description,url,openPullRequests,openIssues",
        ])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        return Err(format!("Could not validate repo: {}", stderr.trim()));
    }

    let raw: Value =
        serde_json::from_slice(&output.stdout).map_err(|e| e.to_string())?;

    Ok(RepoInfo {
        name: raw["name"].as_str().unwrap_or_default().to_string(),
        owner: raw["owner"]["login"]
            .as_str()
            .unwrap_or_default()
            .to_string(),
        description: raw["description"]
            .as_str()
            .filter(|s| !s.is_empty())
            .map(String::from),
        url: raw["url"].as_str().unwrap_or_default().to_string(),
        open_issue_count: raw["openIssues"]["totalCount"].as_i64().unwrap_or(0) as i32,
        pr_count: raw["openPullRequests"]["totalCount"]
            .as_i64()
            .unwrap_or(0) as i32,
    })
}

/// Add a project to the database and return its new ID.
/// Mode is stored as string: "watch" | "clone" | "fork_clone".
/// After insert, triggers background sync (non-blocking via tauri::async_runtime::spawn).
#[tauri::command]
#[specta::specta]
pub async fn add_project(
    app: AppHandle,
    repo_info: RepoInfo,
    mode: SyncMode,
) -> Result<String, String> {
    let pool = get_pool(&app)?;
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().timestamp() as i32;

    let mode_str = match mode {
        SyncMode::Watch => "watch",
        SyncMode::Clone => "clone",
        SyncMode::ForkClone => "fork_clone",
    };

    sqlx::query(
        "INSERT INTO projects (id, github_url, name, owner, description, mode, open_issue_count, pr_count, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)",
    )
    .bind(&id)
    .bind(&repo_info.url)
    .bind(&repo_info.name)
    .bind(&repo_info.owner)
    .bind(repo_info.description.as_deref().unwrap_or(""))
    .bind(mode_str)
    .bind(repo_info.open_issue_count)
    .bind(repo_info.pr_count)
    .bind(now)
    .execute(&pool)
    .await
    .map_err(|e| e.to_string())?;

    // Trigger background sync — non-blocking
    let app_handle = app.clone();
    let project_id = id.clone();
    let project_url = repo_info.url.clone();
    tauri::async_runtime::spawn(async move {
        let _ = do_sync_issues(&app_handle, &project_id, &project_url).await;
    });

    Ok(id)
}

/// Add a project from a local folder path.
/// Reads git remote to find the GitHub URL, validates via gh, then registers.
#[tauri::command]
#[specta::specta]
pub async fn add_project_from_folder(
    app: AppHandle,
    folder_path: String,
) -> Result<String, String> {
    // Read git remote origin URL from the folder
    let output = app
        .shell()
        .command("git")
        .args(["-C", &folder_path, "remote", "get-url", "origin"])
        .output()
        .await
        .map_err(|e| format!("Failed to read git remote: {}", e))?;

    if !output.status.success() {
        return Err("Not a git repository or no remote 'origin' configured".to_string());
    }

    let remote_url = String::from_utf8_lossy(&output.stdout).trim().to_string();

    // Extract owner/repo from the remote URL (handles HTTPS and SSH)
    let github_slug = remote_url
        .trim_end_matches(".git")
        .replace("git@github.com:", "")
        .replace("https://github.com/", "");

    if !github_slug.contains('/') {
        return Err(format!("Remote URL '{}' doesn't look like a GitHub repo", remote_url));
    }

    // Validate via gh CLI
    let gh_url = format!("https://github.com/{}", github_slug);
    let repo_info = validate_repo(app.clone(), gh_url).await?;

    // Add with clone mode (already cloned locally) and set local_path
    let pool = get_pool(&app)?;
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().timestamp() as i32;

    sqlx::query(
        "INSERT INTO projects (id, github_url, name, owner, description, mode, local_path, open_issue_count, pr_count, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 'clone', ?6, ?7, ?8, ?9, ?9)",
    )
    .bind(&id)
    .bind(&repo_info.url)
    .bind(&repo_info.name)
    .bind(&repo_info.owner)
    .bind(repo_info.description.as_deref().unwrap_or(""))
    .bind(&folder_path)
    .bind(repo_info.open_issue_count)
    .bind(repo_info.pr_count)
    .bind(now)
    .execute(&pool)
    .await
    .map_err(|e| e.to_string())?;

    // Trigger background sync
    let app_handle = app.clone();
    let project_id = id.clone();
    let project_url = repo_info.url.clone();
    tauri::async_runtime::spawn(async move {
        let _ = do_sync_issues(&app_handle, &project_id, &project_url).await;
    });

    Ok(id)
}

/// Remove a project and all cascade-deleted data (issues, labels, comments).
#[tauri::command]
#[specta::specta]
pub async fn remove_project(app: AppHandle, project_id: String) -> Result<(), String> {
    let pool = get_pool(&app)?;
    sqlx::query("DELETE FROM projects WHERE id = ?1")
        .bind(&project_id)
        .execute(&pool)
        .await
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Return all projects ordered by created_at DESC.
#[tauri::command]
#[specta::specta]
pub async fn list_projects(app: AppHandle) -> Result<Vec<ProjectRow>, String> {
    let pool = get_pool(&app)?;
    sqlx::query_as::<_, ProjectRow>(
        "SELECT id, github_url, name, owner, description, mode, local_path,
                open_issue_count, pr_count, last_activity, synced_at, created_at
         FROM projects ORDER BY created_at DESC",
    )
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())
}

/// Manually trigger issue sync for an existing project.
#[tauri::command]
#[specta::specta]
pub async fn sync_issues(app: AppHandle, project_id: String) -> Result<(), String> {
    let pool = get_pool(&app)?;

    let url: Option<String> = sqlx::query_scalar(
        "SELECT github_url FROM projects WHERE id = ?1",
    )
    .bind(&project_id)
    .fetch_optional(&pool)
    .await
    .map_err(|e| e.to_string())?;

    let url = url.ok_or("Project not found")?;
    do_sync_issues(&app, &project_id, &url).await
}

/// Internal: fetch all open issues via octocrab GraphQL and upsert to SQLite.
/// Runs in background — errors are logged, not surfaced to user.
async fn do_sync_issues(
    app: &AppHandle,
    project_id: &str,
    repo_url: &str,
) -> Result<(), String> {
    // Parse owner/repo from URL
    // Expected format: https://github.com/owner/repo
    let parts: Vec<&str> = repo_url
        .trim_end_matches('/')
        .rsplitn(3, '/')
        .collect();
    if parts.len() < 2 {
        return Err(format!(
            "Cannot parse owner/repo from URL: {}",
            repo_url
        ));
    }
    let repo_name = parts[0];
    let owner = parts[1];

    // Get auth token via gh CLI
    let token_output = app
        .shell()
        .command("gh")
        .args(["auth", "token"])
        .output()
        .await
        .map_err(|e| e.to_string())?;
    let token = String::from_utf8_lossy(&token_output.stdout)
        .trim()
        .to_string();
    if token.is_empty() {
        return Err(
            "gh auth token returned empty — run `gh auth login`".to_string(),
        );
    }

    // Build octocrab client
    let octo = octocrab::OctocrabBuilder::new()
        .personal_token(token)
        .build()
        .map_err(|e| e.to_string())?;

    // Paginate all open issues via GraphQL
    let mut all_issues: Vec<Value> = Vec::new();
    let mut cursor: Option<String> = None;

    loop {
        let after_clause = cursor
            .as_deref()
            .map(|c| format!(r#", after: "{}""#, c))
            .unwrap_or_default();

        let query = format!(
            r#"
          query {{
            repository(owner: "{owner}", name: "{repo_name}") {{
              issues(first: 100, states: OPEN{after_clause}) {{
                nodes {{
                  id
                  number
                  title
                  state
                  url
                  author {{ login }}
                  createdAt
                  updatedAt
                  closedAt
                  comments {{ totalCount }}
                  labels(first: 20) {{
                    nodes {{ id name color }}
                  }}
                  assignees(first: 10) {{
                    nodes {{ login avatarUrl }}
                  }}
                  milestone {{ id title dueOn }}
                }}
                pageInfo {{ hasNextPage endCursor }}
              }}
            }}
          }}
        "#
        );

        let response: Value = octo
            .graphql(&serde_json::json!({ "query": query }))
            .await
            .map_err(|e| e.to_string())?;

        let issues_conn = &response["data"]["repository"]["issues"];
        if let Some(nodes) = issues_conn["nodes"].as_array() {
            all_issues.extend(nodes.clone());
        }

        let has_next = issues_conn["pageInfo"]["hasNextPage"]
            .as_bool()
            .unwrap_or(false);
        if !has_next {
            break;
        }
        cursor = issues_conn["pageInfo"]["endCursor"]
            .as_str()
            .map(String::from);
    }

    let pool = get_pool(app)?;

    // Parse ISO timestamp helper
    let parse_ts = |s: &str| -> i32 {
        chrono::DateTime::parse_from_rfc3339(s)
            .map(|dt| dt.timestamp() as i32)
            .unwrap_or(0)
    };

    // Upsert each issue to SQLite
    for issue in &all_issues {
        let issue_id = issue["id"].as_str().unwrap_or_default();
        let number = issue["number"].as_i64().unwrap_or_default() as i32;
        let title = issue["title"].as_str().unwrap_or_default();
        let state = issue["state"].as_str().unwrap_or("OPEN");
        let url = issue["url"].as_str().unwrap_or_default();
        let author = issue["author"]["login"].as_str().unwrap_or_default();
        let created_at = issue["createdAt"].as_str().map(parse_ts).unwrap_or(0);
        let updated_at = issue["updatedAt"].as_str().map(parse_ts).unwrap_or(0);
        let closed_at: Option<i32> = issue["closedAt"]
            .as_str()
            .filter(|s| !s.is_empty())
            .map(parse_ts);
        let comment_count = issue["comments"]["totalCount"].as_i64().unwrap_or(0);

        // Milestone: upsert if present, get ID
        let milestone_id: Option<String> = if issue["milestone"].is_null() {
            None
        } else {
            let mid = issue["milestone"]["id"].as_str().unwrap_or_default();
            let mtitle = issue["milestone"]["title"].as_str().unwrap_or_default();
            let mdue: Option<i32> = issue["milestone"]["dueOn"]
                .as_str()
                .filter(|s| !s.is_empty())
                .map(parse_ts);
            let _ = sqlx::query(
                "INSERT OR IGNORE INTO milestones (id, project_id, title, due_on) VALUES (?1, ?2, ?3, ?4)",
            )
            .bind(mid)
            .bind(project_id)
            .bind(mtitle)
            .bind(mdue)
            .execute(&pool)
            .await;
            Some(mid.to_string())
        };

        // Upsert issue
        let _ = sqlx::query(
            "INSERT INTO issues (id, project_id, number, title, state, url, author_login, created_at, updated_at, closed_at, comment_count, milestone_id)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
             ON CONFLICT(project_id, number) DO UPDATE SET
               title=excluded.title, state=excluded.state, updated_at=excluded.updated_at,
               closed_at=excluded.closed_at, comment_count=excluded.comment_count, milestone_id=excluded.milestone_id",
        )
        .bind(issue_id)
        .bind(project_id)
        .bind(number)
        .bind(title)
        .bind(state)
        .bind(url)
        .bind(author)
        .bind(created_at)
        .bind(updated_at)
        .bind(closed_at)
        .bind(comment_count)
        .bind(milestone_id.as_deref())
        .execute(&pool)
        .await;

        // Labels
        if let Some(label_nodes) = issue["labels"]["nodes"].as_array() {
            for label in label_nodes {
                let lid = label["id"].as_str().unwrap_or_default();
                let lname = label["name"].as_str().unwrap_or_default();
                let lcolor = label["color"].as_str().unwrap_or("000000");
                let _ = sqlx::query(
                    "INSERT OR IGNORE INTO labels (id, project_id, name, color) VALUES (?1, ?2, ?3, ?4)",
                )
                .bind(lid)
                .bind(project_id)
                .bind(lname)
                .bind(format!("#{}", lcolor))
                .execute(&pool)
                .await;

                let _ = sqlx::query(
                    "INSERT OR IGNORE INTO issue_labels (issue_id, label_id) VALUES (?1, ?2)",
                )
                .bind(issue_id)
                .bind(lid)
                .execute(&pool)
                .await;
            }
        }

        // Assignees
        if let Some(assignee_nodes) = issue["assignees"]["nodes"].as_array() {
            for assignee in assignee_nodes {
                let login = assignee["login"].as_str().unwrap_or_default();
                let avatar = assignee["avatarUrl"].as_str().unwrap_or_default();
                let _ = sqlx::query(
                    "INSERT OR IGNORE INTO issue_assignees (issue_id, login, avatar_url) VALUES (?1, ?2, ?3)",
                )
                .bind(issue_id)
                .bind(login)
                .bind(avatar)
                .execute(&pool)
                .await;
            }
        }
    }

    // Update project sync metadata
    let now = chrono::Utc::now().timestamp() as i32;
    let last_activity: i32 = all_issues
        .iter()
        .filter_map(|i| {
            i["updatedAt"].as_str().map(|s| {
                chrono::DateTime::parse_from_rfc3339(s)
                    .map(|dt| dt.timestamp() as i32)
                    .unwrap_or(0)
            })
        })
        .max()
        .unwrap_or(now);

    sqlx::query(
        "UPDATE projects SET open_issue_count = ?1, synced_at = ?2, last_activity = ?3 WHERE id = ?4",
    )
    .bind(all_issues.len() as i32)
    .bind(now)
    .bind(last_activity)
    .bind(project_id)
    .execute(&pool)
    .await
    .map(|_| ())
    .map_err(|e| e.to_string())
}
