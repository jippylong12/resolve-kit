use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri_plugin_shell::ShellExt;

/// NOTF-01/02: A single GitHub notification thread.
/// Fields match the GitHub REST API /notifications response.
#[derive(Debug, Serialize, Clone, specta::Type)]
pub struct NotificationThread {
    pub id: String,
    pub reason: String,
    pub subject_title: String,
    pub subject_type: String,
    pub repository_full_name: String,
    pub repository_name: String,
    pub updated_at: String,
    pub unread: bool,
}

// Internal deserialization structs — not exported to TypeScript
#[derive(Deserialize)]
struct RawThread {
    id: String,
    reason: String,
    unread: bool,
    updated_at: String,
    subject: RawSubject,
    repository: RawRepo,
}

#[derive(Deserialize)]
struct RawSubject {
    title: String,
    r#type: String,
}

#[derive(Deserialize)]
struct RawRepo {
    full_name: String,
    name: String,
}

/// NOTF-01/02: Poll GitHub /notifications for unread threads.
/// Calls: gh api /notifications -f all=false -f per_page=50
/// Filters nothing — frontend filters for mention/review_requested.
/// Returns all unread threads; frontend decides which trigger OS notifications.
#[tauri::command]
#[specta::specta]
pub async fn list_notifications(app: AppHandle) -> Result<Vec<NotificationThread>, String> {
    let output = app
        .shell()
        .command("gh")
        .args(["api", "/notifications", "-f", "all=false", "-f", "per_page=50"])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }

    let raw_json = String::from_utf8_lossy(&output.stdout);
    let raw_threads: Vec<RawThread> =
        serde_json::from_str(&raw_json).map_err(|e| e.to_string())?;

    let threads = raw_threads
        .into_iter()
        .map(|t| NotificationThread {
            id: t.id,
            reason: t.reason,
            subject_title: t.subject.title,
            subject_type: t.subject.r#type,
            repository_full_name: t.repository.full_name,
            repository_name: t.repository.name,
            updated_at: t.updated_at,
            unread: t.unread,
        })
        .collect();

    Ok(threads)
}
