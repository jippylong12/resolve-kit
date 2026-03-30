use fix_path_env;
use sqlx::sqlite::SqlitePoolOptions;
use tauri::Manager;
use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};

pub mod commands;
pub mod models;
use commands::cli_detect::{detect_claude, detect_gh};
use commands::issues::{get_claude_session, get_comments, get_issue, get_labels, get_milestones, list_issues, post_comment, set_claude_session, set_issue_resolution};
use commands::projects::{add_project, add_project_from_folder, list_projects, remove_project, sync_issues, validate_repo};
use commands::sessions::{
    append_session_chunk, end_session, generate_ai_summary,
    get_session, list_sessions, post_session_summary,
    search_sessions, start_session,
};
use commands::notifications::list_notifications;
use commands::workspace::{create_branch, create_pr, open_in_editor};
use commands::analytics::{get_velocity, get_time_to_close, get_label_distribution, get_personal_stats, get_resolution_stats};

pub fn run() {
    let _ = fix_path_env::fix(); // MUST be first line — fixes macOS/Windows GUI PATH

    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info"))
        .format_timestamp_millis()
        .init();

    let migrations = vec![
        Migration {
            version: 1,
            description: "create_initial_schema",
            sql: include_str!("../migrations/001_initial.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "github_data_layer",
            sql: include_str!("../migrations/002_github_data.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "session_logging",
            sql: include_str!("../migrations/003_session_logging.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "fork_tracking",
            sql: include_str!("../migrations/004_fork_tracking.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 5,
            description: "issue_resolution",
            sql: include_str!("../migrations/005_issue_resolution.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 6,
            description: "claude_session",
            sql: include_str!("../migrations/006_claude_session.sql"),
            kind: MigrationKind::Up,
        },
    ];

    // Generate TypeScript bindings in debug mode only
    let builder = tauri_specta::Builder::<tauri::Wry>::new()
        .commands(tauri_specta::collect_commands![
            detect_gh,
            detect_claude,
            validate_repo,
            add_project,
            add_project_from_folder,
            remove_project,
            list_projects,
            sync_issues,
            list_issues,
            get_issue,
            get_comments,
            get_labels,
            get_milestones,
            post_comment,
            set_issue_resolution,
            set_claude_session,
            get_claude_session,
            start_session,
            append_session_chunk,
            end_session,
            list_sessions,
            get_session,
            search_sessions,
            post_session_summary,
            generate_ai_summary,
            create_branch,
            create_pr,
            open_in_editor,
            list_notifications,
            get_velocity,
            get_time_to_close,
            get_label_distribution,
            get_personal_stats,
            get_resolution_stats,
        ]);

    #[cfg(debug_assertions)]
    builder
        .export(specta_typescript::Typescript::default(), "../src/bindings.ts")
        .expect("Failed to export TypeScript bindings");

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .plugin(
            SqlBuilder::default()
                .add_migrations("sqlite:resolvekit.db", migrations)
                .build(),
        )
        .plugin(tauri_plugin_pty::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Initialize a shared sqlx pool for Rust-side DB access.
            // tauri-plugin-sql keeps its pool private, so we open our own connection
            // to the same SQLite file after migrations have run.
            let app_config_dir = app
                .path()
                .app_config_dir()
                .expect("Failed to resolve app config dir");
            std::fs::create_dir_all(&app_config_dir)
                .expect("Failed to create app config dir");
            let db_path = app_config_dir.join("resolvekit.db");
            let db_url = format!("sqlite:{}", db_path.to_string_lossy());

            let handle = app.handle().clone();
            tauri::async_runtime::block_on(async move {
                let pool = SqlitePoolOptions::new()
                    .max_connections(5)
                    .connect(&db_url)
                    .await
                    .expect("Failed to connect to SQLite");
                handle.manage(pool);
            });
            #[cfg(desktop)]
            app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;

            Ok(())
        })
        .invoke_handler(builder.invoke_handler())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
