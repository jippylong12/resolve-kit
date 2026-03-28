use fix_path_env;
use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};

pub mod commands;

pub fn run() {
    let _ = fix_path_env::fix(); // MUST be first line — fixes macOS/Windows GUI PATH

    let migrations = vec![Migration {
        version: 1,
        description: "create_initial_schema",
        sql: include_str!("../migrations/001_initial.sql"),
        kind: MigrationKind::Up,
    }];

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .plugin(
            SqlBuilder::default()
                .add_migrations("sqlite:resolvekit.db", migrations)
                .build(),
        )
        .invoke_handler(tauri::generate_handler![])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
