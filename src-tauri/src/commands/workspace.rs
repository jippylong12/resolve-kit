use tauri::AppHandle;
use tauri_plugin_shell::ShellExt;

/// WORK-04: Create a branch linked to the issue via `gh issue develop`.
/// Calls: gh issue develop {issue_number} --repo {repo_slug} --checkout
/// Returns the branch name on success, or the stderr string on failure.
#[tauri::command]
#[specta::specta]
pub async fn create_branch(
    app: AppHandle,
    issue_number: i32,
    repo_slug: String,
) -> Result<String, String> {
    let output = app
        .shell()
        .command("gh")
        .args([
            "issue",
            "develop",
            &issue_number.to_string(),
            "--repo",
            &repo_slug,
            "--checkout",
        ])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

/// WORK-05: Create a PR from the current branch via `gh pr create --fill`.
/// Calls: gh pr create --fill --repo {repo_slug}
/// Returns the PR URL on success, or the stderr string on failure.
/// NOTE: Always uses --fill (non-interactive). Title/body populated from last commit.
#[tauri::command]
#[specta::specta]
pub async fn create_pr(
    app: AppHandle,
    repo_slug: String,
) -> Result<String, String> {
    let output = app
        .shell()
        .command("gh")
        .args(["pr", "create", "--fill", "--repo", &repo_slug])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}
