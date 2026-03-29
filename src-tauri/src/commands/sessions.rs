use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use once_cell::sync::Lazy;
use regex::Regex;
use serde::Serialize;
use sqlx::{sqlite::SqliteRow, FromRow, Row, SqlitePool};
use std::io::{Read, Write};
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;
use uuid::Uuid;

fn get_pool(app: &AppHandle) -> Result<SqlitePool, String> {
    app.try_state::<SqlitePool>()
        .map(|s| s.inner().clone())
        .ok_or_else(|| "DB pool not initialized".to_string())
}

static PASSWORD_PROMPTS: Lazy<Regex> = Lazy::new(|| {
    Regex::new(
        r"(?i)(password\s*:|enter passphrase|enter password|\[sudo\] password for \w+|passphrase for key|token:)"
    ).unwrap()
});

static ANSI_ESCAPE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"\x1b\[[0-9;]*[mGKHFJABCDEFhlrsu]|\x1b\][^\x07]*\x07|\x1b[=>]").unwrap()
});

static PROMPT_BOUNDARY: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?m)^.*[\$#%>]\s+(.+)$").unwrap()
});

// ── Output types ────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Clone, specta::Type)]
pub struct SessionRow {
    pub id: String,
    pub project_id: String,
    pub issue_id: String,
    pub started_at: i32,
    pub ended_at: Option<i32>,
    pub duration_secs: Option<i32>,
    pub command_count: i32,
    pub files_changed: Option<String>,       // JSON array string
    pub branches_created: Option<String>,    // JSON array string
    pub extracted_commands: Option<String>,  // JSON array string
    pub heuristic_summary: Option<String>,
    pub ai_summary: Option<String>,
}

impl<'r> FromRow<'r, SqliteRow> for SessionRow {
    fn from_row(row: &'r SqliteRow) -> Result<Self, sqlx::Error> {
        Ok(SessionRow {
            id: row.try_get("id")?,
            project_id: row.try_get("project_id")?,
            issue_id: row.try_get("issue_id")?,
            started_at: row.try_get("started_at")?,
            ended_at: row.try_get("ended_at")?,
            duration_secs: row.try_get("duration_secs")?,
            command_count: row.try_get("command_count")?,
            files_changed: row.try_get("files_changed")?,
            branches_created: row.try_get("branches_created")?,
            extracted_commands: row.try_get("extracted_commands")?,
            heuristic_summary: row.try_get("heuristic_summary")?,
            ai_summary: row.try_get("ai_summary")?,
        })
    }
}

const SESSION_SELECT: &str =
    "SELECT id, project_id, issue_id, started_at, ended_at, duration_secs,
            command_count, files_changed, branches_created, extracted_commands,
            heuristic_summary, ai_summary
     FROM work_sessions";

// ── Private helpers ─────────────────────────────────────────────────────────

fn scrub_passwords(data: &str) -> String {
    PASSWORD_PROMPTS
        .replace_all(data, "[PASSWORD PROMPT REDACTED]")
        .into_owned()
}

fn compress_chunk(data: &str) -> Result<Vec<u8>, String> {
    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder
        .write_all(data.as_bytes())
        .map_err(|e| e.to_string())?;
    encoder.finish().map_err(|e| e.to_string())
}

fn strip_ansi(data: &str) -> String {
    ANSI_ESCAPE.replace_all(data, "").into_owned()
}

fn extract_commands(raw: &str) -> Vec<String> {
    let stripped = strip_ansi(raw);
    PROMPT_BOUNDARY
        .captures_iter(&stripped)
        .filter_map(|cap| {
            let cmd = cap[1].trim().to_string();
            if cmd.is_empty() || cmd.len() > 2000 {
                None
            } else {
                Some(cmd)
            }
        })
        .collect()
}

fn get_git_diff_files(repo_path: &str) -> Vec<String> {
    let repo = match git2::Repository::open(repo_path) {
        Ok(r) => r,
        Err(_) => return vec![],
    };

    let head_commit = match repo.head().and_then(|h| h.peel_to_commit()) {
        Ok(c) => c,
        Err(_) => return vec![],
    };

    let head_tree = match head_commit.tree() {
        Ok(t) => t,
        Err(_) => return vec![],
    };

    let diff = match repo.diff_tree_to_workdir_with_index(
        Some(&head_tree),
        Some(&mut git2::DiffOptions::new()),
    ) {
        Ok(d) => d,
        Err(_) => return vec![],
    };

    diff.deltas()
        .filter_map(|delta| {
            delta
                .new_file()
                .path()
                .and_then(|p| p.to_str())
                .map(String::from)
        })
        .collect()
}

// ── Tauri commands ──────────────────────────────────────────────────────────

/// Create a new work session for the given project + issue and return its ID.
#[tauri::command]
#[specta::specta]
pub async fn start_session(
    app: AppHandle,
    project_id: String,
    issue_id: String,
) -> Result<String, String> {
    let pool = get_pool(&app)?;
    let id = Uuid::new_v4().to_string();

    sqlx::query(
        "INSERT INTO work_sessions (id, project_id, issue_id) VALUES (?, ?, ?)",
    )
    .bind(&id)
    .bind(&project_id)
    .bind(&issue_id)
    .execute(&pool)
    .await
    .map_err(|e| e.to_string())?;

    Ok(id)
}

/// Scrub passwords from raw terminal output, compress with gzip, and store as a chunk.
#[tauri::command]
#[specta::specta]
pub async fn append_session_chunk(
    app: AppHandle,
    session_id: String,
    raw: String,
) -> Result<(), String> {
    let pool = get_pool(&app)?;

    let scrubbed = scrub_passwords(&raw);
    let compressed = compress_chunk(&scrubbed)?;

    sqlx::query("INSERT INTO session_chunks (session_id, data) VALUES (?, ?)")
        .bind(&session_id)
        .bind(&compressed)
        .execute(&pool)
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}

/// Close a session: reassemble chunks, extract commands, diff git, write summary, return row.
#[tauri::command]
#[specta::specta]
pub async fn end_session(
    app: AppHandle,
    session_id: String,
    repo_path: String,
) -> Result<SessionRow, String> {
    let pool = get_pool(&app)?;

    // Fetch all compressed chunks ordered by creation time
    let chunk_rows: Vec<(Vec<u8>,)> = sqlx::query_as(
        "SELECT data FROM session_chunks WHERE session_id = ? ORDER BY created_at ASC",
    )
    .bind(&session_id)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())?;

    // Decompress and concatenate
    let mut raw_output = String::new();
    for (blob,) in &chunk_rows {
        let mut decoder = GzDecoder::new(blob.as_slice());
        let mut decompressed = String::new();
        decoder
            .read_to_string(&mut decompressed)
            .map_err(|e| e.to_string())?;
        raw_output.push_str(&decompressed);
    }

    // Extract commands and git diff
    let cmds = extract_commands(&raw_output);

    let repo_path_clone = repo_path.clone();
    let files = tauri::async_runtime::spawn_blocking(move || get_git_diff_files(&repo_path_clone))
        .await
        .map_err(|e| e.to_string())?;

    let cmds_json = serde_json::to_string(&cmds).map_err(|e| e.to_string())?;
    let files_json = serde_json::to_string(&files).map_err(|e| e.to_string())?;
    let command_count = cmds.len() as i32;
    let files_count = files.len();

    // Build heuristic summary markdown
    let cmds_joined = cmds.join("\n");
    let files_list = files
        .iter()
        .map(|f| format!("- {}", f))
        .collect::<Vec<_>>()
        .join("\n");

    let heuristic_summary = format!(
        "## Session Summary\n\n**Commands:** {command_count}\n\n**Files changed:** {files_count}\n\n\
        <details>\n<summary>Commands run</summary>\n\n```\n{cmds_joined}\n```\n\n</details>\n\n\
        <details>\n<summary>Files changed</summary>\n\n{files_list}\n\n</details>"
    );

    // Get started_at to compute duration
    let started_at: i32 =
        sqlx::query_scalar("SELECT started_at FROM work_sessions WHERE id = ?")
            .bind(&session_id)
            .fetch_one(&pool)
            .await
            .map_err(|e| e.to_string())?;

    let now = chrono::Utc::now().timestamp() as i32;
    let duration_secs = now - started_at;

    sqlx::query(
        "UPDATE work_sessions SET
            ended_at = ?,
            duration_secs = ?,
            command_count = ?,
            files_changed = ?,
            extracted_commands = ?,
            raw_output = ?,
            heuristic_summary = ?
         WHERE id = ?",
    )
    .bind(now)
    .bind(duration_secs)
    .bind(command_count)
    .bind(&files_json)
    .bind(&cmds_json)
    .bind(&raw_output)
    .bind(&heuristic_summary)
    .bind(&session_id)
    .execute(&pool)
    .await
    .map_err(|e| e.to_string())?;

    let row = sqlx::query_as::<_, SessionRow>(&format!("{} WHERE id = ?", SESSION_SELECT))
        .bind(&session_id)
        .fetch_one(&pool)
        .await
        .map_err(|e| e.to_string())?;

    Ok(row)
}

/// List all sessions for an issue ordered by started_at DESC.
#[tauri::command]
#[specta::specta]
pub async fn list_sessions(
    app: AppHandle,
    issue_id: String,
) -> Result<Vec<SessionRow>, String> {
    let pool = get_pool(&app)?;

    sqlx::query_as::<_, SessionRow>(&format!(
        "{} WHERE issue_id = ? ORDER BY started_at DESC",
        SESSION_SELECT
    ))
    .bind(&issue_id)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())
}

/// Fetch a single session by ID.
#[tauri::command]
#[specta::specta]
pub async fn get_session(
    app: AppHandle,
    session_id: String,
) -> Result<SessionRow, String> {
    let pool = get_pool(&app)?;

    sqlx::query_as::<_, SessionRow>(&format!("{} WHERE id = ?", SESSION_SELECT))
        .bind(&session_id)
        .fetch_optional(&pool)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Session not found".to_string())
}

/// Full-text search sessions for an issue using FTS5 index.
#[tauri::command]
#[specta::specta]
pub async fn search_sessions(
    app: AppHandle,
    issue_id: String,
    keyword: String,
) -> Result<Vec<SessionRow>, String> {
    let pool = get_pool(&app)?;

    sqlx::query_as::<_, SessionRow>(
        "SELECT w.id, w.project_id, w.issue_id, w.started_at, w.ended_at, w.duration_secs,
                w.command_count, w.files_changed, w.branches_created, w.extracted_commands,
                w.heuristic_summary, w.ai_summary
         FROM work_sessions w
         JOIN session_fts f ON w.rowid = f.rowid
         WHERE session_fts MATCH ? AND w.issue_id = ?
         ORDER BY w.started_at DESC",
    )
    .bind(&keyword)
    .bind(&issue_id)
    .fetch_all(&pool)
    .await
    .map_err(|e| e.to_string())
}

/// Post the session summary as a GitHub issue comment via the gh CLI.
#[tauri::command]
#[specta::specta]
pub async fn post_session_summary(
    app: AppHandle,
    session_id: String,
    issue_number: i32,
    repo_slug: String,
) -> Result<(), String> {
    let pool = get_pool(&app)?;

    let row = sqlx::query_as::<_, SessionRow>(&format!("{} WHERE id = ?", SESSION_SELECT))
        .bind(&session_id)
        .fetch_optional(&pool)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Session not found".to_string())?;

    let summary_content = row
        .ai_summary
        .as_deref()
        .or(row.heuristic_summary.as_deref())
        .unwrap_or("No summary available.");

    let duration_str = if let Some(secs) = row.duration_secs {
        let m = secs / 60;
        let s = secs % 60;
        format!("{}m {}s", m, s)
    } else {
        "—".to_string()
    };

    let files_count: usize = row
        .files_changed
        .as_deref()
        .and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
        .map(|v| v.len())
        .unwrap_or(0);

    let body = format!(
        "## Session Summary — Issue #{issue_number}\n\n\
         **Duration:** {duration_str} | **Commands:** {} | **Files changed:** {files_count}\n\n\
         {summary_content}",
        row.command_count,
    );

    let output = app
        .shell()
        .command("gh")
        .args([
            "issue",
            "comment",
            &issue_number.to_string(),
            "--repo",
            &repo_slug,
            "--body",
            &body,
        ])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        return Err(format!("Could not post session summary: {}", stderr.trim()));
    }

    Ok(())
}

/// Invoke the claude CLI to generate an AI summary of the session.
#[tauri::command]
#[specta::specta]
pub async fn generate_ai_summary(
    app: AppHandle,
    session_id: String,
) -> Result<String, String> {
    let pool = get_pool(&app)?;

    // Fetch session data needed to build the prompt
    let row: (Option<String>, Option<String>, Option<String>) = sqlx::query_as(
        "SELECT extracted_commands, files_changed, raw_output FROM work_sessions WHERE id = ?",
    )
    .bind(&session_id)
    .fetch_optional(&pool)
    .await
    .map_err(|e| e.to_string())?
    .ok_or_else(|| "Session not found".to_string())?;

    let (extracted_commands, files_changed, raw_output) = row;
    let raw_excerpt: String = raw_output
        .as_deref()
        .map(|s| s.chars().take(4000).collect())
        .unwrap_or_default();

    let prompt = format!(
        "Summarize this terminal session for a GitHub issue comment. \
         Commands run: {}. Files changed: {}. \
         Raw output excerpt (first 4000 chars): {}",
        extracted_commands.as_deref().unwrap_or("none"),
        files_changed.as_deref().unwrap_or("none"),
        raw_excerpt,
    );

    let output = app
        .shell()
        .command("claude")
        .args(["--print", &prompt])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        return Err(format!("claude CLI failed: {}", stderr.trim()));
    }

    let summary = String::from_utf8_lossy(&output.stdout).trim().to_string();

    sqlx::query("UPDATE work_sessions SET ai_summary = ? WHERE id = ?")
        .bind(&summary)
        .bind(&session_id)
        .execute(&pool)
        .await
        .map_err(|e| e.to_string())?;

    Ok(summary)
}
