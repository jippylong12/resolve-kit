use fix_path_env;
use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};

pub mod commands;
pub mod models;
use commands::cli_detect::{detect_claude, detect_gh};
use commands::projects::{add_project, list_projects, remove_project, sync_issues, validate_repo};

pub fn run() {
    let _ = fix_path_env::fix(); // MUST be first line — fixes macOS/Windows GUI PATH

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
    ];

    // Generate TypeScript bindings in debug mode only
    let builder = tauri_specta::Builder::<tauri::Wry>::new()
        .commands(tauri_specta::collect_commands![
            detect_gh,
            detect_claude,
            validate_repo,
            add_project,
            remove_project,
            list_projects,
            sync_issues,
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
        .invoke_handler(builder.invoke_handler())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
