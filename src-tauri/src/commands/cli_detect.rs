use serde::Serialize;
use specta::Type;
use tauri_plugin_shell::ShellExt;
use which::which;

#[derive(Serialize, Type, Debug)]
pub struct CliStatus {
    pub found: bool,
    pub path: Option<String>,
    pub auth_ok: Option<bool>,
}

/// Internal helper for detect_claude — extracted for unit testability
pub fn detect_claude_internal() -> CliStatus {
    match which("claude") {
        Err(_) => CliStatus {
            found: false,
            path: None,
            auth_ok: None,
        },
        Ok(p) => CliStatus {
            found: true,
            path: Some(p.to_string_lossy().into()),
            auth_ok: None,
        },
    }
}

#[tauri::command]
#[specta::specta]
pub async fn detect_gh(app: tauri::AppHandle) -> CliStatus {
    let path = match which("gh") {
        Err(_) => {
            return CliStatus {
                found: false,
                path: None,
                auth_ok: None,
            }
        }
        Ok(p) => p,
    };

    // Run `gh auth status` to check authentication
    let auth_ok = app
        .shell()
        .command("gh")
        .args(["auth", "status"])
        .output()
        .await
        .map(|out| out.status.success())
        .ok();

    CliStatus {
        found: true,
        path: Some(path.to_string_lossy().into()),
        auth_ok,
    }
}

#[tauri::command]
#[specta::specta]
pub fn detect_claude() -> CliStatus {
    detect_claude_internal()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_detect_claude_structure() {
        // claude CLI is installed in the test environment (per RESEARCH.md env table)
        let status = detect_claude_internal();
        // path presence must match found
        assert!(status.path.is_some() == status.found);
        if status.found {
            assert!(status.path.unwrap().contains("claude"));
        }
    }

    #[test]
    fn test_cli_status_not_found() {
        let status = CliStatus {
            found: false,
            path: None,
            auth_ok: None,
        };
        assert!(!status.found);
        assert!(status.path.is_none());
        assert!(status.auth_ok.is_none());
    }

    #[test]
    fn test_cli_status_serialization() {
        let status = CliStatus {
            found: true,
            path: Some("/usr/local/bin/claude".to_string()),
            auth_ok: None,
        };
        let json = serde_json::to_string(&status).unwrap();
        assert!(json.contains("\"found\""));
        assert!(json.contains("\"path\""));
        assert!(json.contains("\"auth_ok\""));
    }

    #[test]
    fn test_detect_claude_non_blocking() {
        // Should never panic regardless of PATH state
        // This test just confirms the function completes without panic
        let _status = detect_claude_internal();
    }
}
