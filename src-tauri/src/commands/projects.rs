use crate::models::{ProjectRow, RepoInfo, SyncMode};
use log::{debug, error, info, warn};
use serde_json::Value;
use sqlx::sqlite::SqlitePool;
use tauri::{AppHandle, Emitter, Manager};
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
    info!("[validate_repo] Validating repo: {}", url);
    let output = app
        .shell()
        .command("gh")
        .args([
            "repo",
            "view",
            &url,
            "--json",
            "name,owner,description,url,pullRequests,issues,isFork,parent",
        ])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        error!("[validate_repo] gh repo view failed: {}", stderr.trim());
        return Err(format!("Could not validate repo: {}", stderr.trim()));
    }

    let raw: Value =
        serde_json::from_slice(&output.stdout).map_err(|e| {
            error!("[validate_repo] JSON parse error: {}", e);
            e.to_string()
        })?;

    debug!("[validate_repo] gh response: {}", raw);

    let is_fork = raw["isFork"].as_bool().unwrap_or(false);
    let upstream_url = if is_fork {
        let parent_owner = raw["parent"]["owner"]["login"].as_str();
        let parent_name = raw["parent"]["name"].as_str();
        match (parent_owner, parent_name) {
            (Some(o), Some(n)) => Some(format!("https://github.com/{}/{}", o, n)),
            _ => None,
        }
    } else {
        None
    };

    if is_fork {
        info!("[validate_repo] Repo is a fork. Upstream: {:?}", upstream_url);
    }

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
        open_issue_count: raw["issues"]["totalCount"].as_i64().unwrap_or(0) as i32,
        pr_count: raw["pullRequests"]["totalCount"]
            .as_i64()
            .unwrap_or(0) as i32,
        is_fork,
        upstream_url,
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

    info!("[add_project] Adding project: {}/{} mode={:?}", repo_info.owner, repo_info.name, mode);

    let mode_str = match mode {
        SyncMode::Watch => "watch",
        SyncMode::Clone => "clone",
        SyncMode::ForkClone => "fork_clone",
    };

    sqlx::query(
        "INSERT INTO projects (id, github_url, name, owner, description, mode, open_issue_count, pr_count, is_fork, upstream_url, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)",
    )
    .bind(&id)
    .bind(&repo_info.url)
    .bind(&repo_info.name)
    .bind(&repo_info.owner)
    .bind(repo_info.description.as_deref().unwrap_or(""))
    .bind(mode_str)
    .bind(repo_info.open_issue_count)
    .bind(repo_info.pr_count)
    .bind(repo_info.is_fork)
    .bind(&repo_info.upstream_url)
    .bind(now)
    .execute(&pool)
    .await
    .map_err(|e| e.to_string())?;

    info!("[add_project] Project inserted with id={}", id);

    // Trigger background sync — use upstream URL for forks
    let app_handle = app.clone();
    let project_id = id.clone();
    let sync_url = repo_info.upstream_url.clone().unwrap_or(repo_info.url.clone());
    tauri::async_runtime::spawn(async move {
        info!("[add_project] Starting background sync for {} (sync_url={})", project_id, sync_url);
        match do_sync_issues(&app_handle, &project_id, &sync_url).await {
            Ok(()) => info!("[add_project] Background sync completed for {}", project_id),
            Err(e) => error!("[add_project] Background sync failed for {}: {}", project_id, e),
        }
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
    info!("[add_project_from_folder] Adding from folder: {}", folder_path);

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
    info!("[add_project_from_folder] Remote URL: {}", remote_url);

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
    info!("[add_project_from_folder] Validating slug={} url={}", github_slug, gh_url);
    let repo_info = validate_repo(app.clone(), gh_url).await?;
    info!("[add_project_from_folder] Validated: {}/{} is_fork={} upstream={:?}",
        repo_info.owner, repo_info.name, repo_info.is_fork, repo_info.upstream_url);

    // Use fork_clone mode if it's a fork, otherwise clone
    let mode = if repo_info.is_fork { "fork_clone" } else { "clone" };

    // Add project with local_path set
    let pool = get_pool(&app)?;
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().timestamp() as i32;

    sqlx::query(
        "INSERT INTO projects (id, github_url, name, owner, description, mode, local_path, open_issue_count, pr_count, is_fork, upstream_url, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12)",
    )
    .bind(&id)
    .bind(&repo_info.url)
    .bind(&repo_info.name)
    .bind(&repo_info.owner)
    .bind(repo_info.description.as_deref().unwrap_or(""))
    .bind(mode)
    .bind(&folder_path)
    .bind(repo_info.open_issue_count)
    .bind(repo_info.pr_count)
    .bind(repo_info.is_fork)
    .bind(&repo_info.upstream_url)
    .bind(now)
    .execute(&pool)
    .await
    .map_err(|e| e.to_string())?;

    // Trigger background sync — use upstream URL for forks
    let app_handle = app.clone();
    let project_id = id.clone();
    let sync_url = repo_info.upstream_url.clone().unwrap_or(repo_info.url.clone());
    info!("[add_project_from_folder] Syncing issues from: {}", sync_url);
    tauri::async_runtime::spawn(async move {
        match do_sync_issues(&app_handle, &project_id, &sync_url).await {
            Ok(()) => info!("[add_project_from_folder] Sync completed for {}", project_id),
            Err(e) => error!("[add_project_from_folder] Sync failed for {}: {}", project_id, e),
        }
    });

    Ok(id)
}

/// Remove a project and all cascade-deleted data (issues, labels, comments).
#[tauri::command]
#[specta::specta]
pub async fn remove_project(app: AppHandle, project_id: String) -> Result<(), String> {
    info!("[remove_project] Removing project_id={}", project_id);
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
                open_issue_count, pr_count, is_fork, upstream_url, last_activity, synced_at, created_at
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
    info!("[sync_issues] Manual sync triggered for project_id={}", project_id);
    let pool = get_pool(&app)?;

    // Fetch both github_url and upstream_url — use upstream if available (fork)
    let row: Option<(String, Option<String>)> = sqlx::query_as(
        "SELECT github_url, upstream_url FROM projects WHERE id = ?1",
    )
    .bind(&project_id)
    .fetch_optional(&pool)
    .await
    .map_err(|e| e.to_string())?;

    let (github_url, upstream_url) = row.ok_or_else(|| {
        error!("[sync_issues] Project not found: {}", project_id);
        "Project not found".to_string()
    })?;

    let sync_url = upstream_url.unwrap_or(github_url);
    info!("[sync_issues] Syncing from URL: {}", sync_url);
    do_sync_issues(&app, &project_id, &sync_url).await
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
    info!("[do_sync_issues] Starting sync for project_id={} repo_url={}", project_id, repo_url);

    let parts: Vec<&str> = repo_url
        .trim_end_matches('/')
        .rsplitn(3, '/')
        .collect();
    if parts.len() < 2 {
        error!("[do_sync_issues] Cannot parse owner/repo from URL: {}", repo_url);
        return Err(format!(
            "Cannot parse owner/repo from URL: {}",
            repo_url
        ));
    }
    let repo_name = parts[0];
    let owner = parts[1];
    info!("[do_sync_issues] Parsed owner={} repo={}", owner, repo_name);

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
        error!("[do_sync_issues] gh auth token is empty");
        return Err(
            "gh auth token returned empty — run `gh auth login`".to_string(),
        );
    }
    debug!("[do_sync_issues] Got auth token (len={})", token.len());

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
                  body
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

        debug!("[do_sync_issues] Fetching issues page (cursor={:?})", cursor);

        let response: Value = octo
            .graphql(&serde_json::json!({ "query": query }))
            .await
            .map_err(|e| {
                error!("[do_sync_issues] GraphQL request failed: {}", e);
                e.to_string()
            })?;

        // Check for GraphQL errors
        if let Some(errors) = response["errors"].as_array() {
            let msg = errors.iter()
                .filter_map(|e| e["message"].as_str())
                .collect::<Vec<_>>()
                .join("; ");
            error!("[do_sync_issues] GraphQL errors: {}", msg);
            return Err(format!("GraphQL error: {}", msg));
        }

        let issues_conn = &response["data"]["repository"]["issues"];
        if let Some(nodes) = issues_conn["nodes"].as_array() {
            debug!("[do_sync_issues] Got {} issues in this page", nodes.len());
            all_issues.extend(nodes.clone());
        } else {
            warn!("[do_sync_issues] No 'nodes' in response — data shape: {}", response);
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

    info!("[do_sync_issues] Fetched {} total issues for {}/{}", all_issues.len(), owner, repo_name);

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
        let body = issue["body"].as_str().filter(|s| !s.is_empty());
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
            "INSERT INTO issues (id, project_id, number, title, body, state, url, author_login, created_at, updated_at, closed_at, comment_count, milestone_id)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
             ON CONFLICT(project_id, number) DO UPDATE SET
               title=excluded.title, body=excluded.body, state=excluded.state, updated_at=excluded.updated_at,
               closed_at=excluded.closed_at, comment_count=excluded.comment_count, milestone_id=excluded.milestone_id",
        )
        .bind(issue_id)
        .bind(project_id)
        .bind(number)
        .bind(title)
        .bind(body)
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

    info!("[do_sync_issues] Upserted {} issues to SQLite", all_issues.len());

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

    // Count issues excluding internally resolved ones (complete/not_viable)
    let active_count: i32 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM issues WHERE project_id = ?1 AND resolution NOT IN ('complete', 'not_viable')",
    )
    .bind(project_id)
    .fetch_one(&pool)
    .await
    .unwrap_or(0);

    sqlx::query(
        "UPDATE projects SET open_issue_count = ?1, synced_at = ?2, last_activity = ?3 WHERE id = ?4",
    )
    .bind(active_count)
    .bind(now)
    .bind(last_activity)
    .bind(project_id)
    .execute(&pool)
    .await
    .map(|_| {
        info!("[do_sync_issues] Sync complete for project_id={}", project_id);
        let _ = app.emit("sync-complete", project_id);
    })
    .map_err(|e| {
        error!("[do_sync_issues] Failed to update project metadata: {}", e);
        e.to_string()
    })
}
