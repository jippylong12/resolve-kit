-- Work sessions (one per focus mode entry on an issue)
CREATE TABLE IF NOT EXISTS work_sessions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    started_at INTEGER NOT NULL DEFAULT (unixepoch()),
    ended_at INTEGER,
    duration_secs INTEGER,
    command_count INTEGER NOT NULL DEFAULT 0,
    files_changed TEXT,
    branches_created TEXT,
    extracted_commands TEXT,
    heuristic_summary TEXT,
    ai_summary TEXT,
    raw_output TEXT
);

-- Chunked raw output (compressed binary blobs)
CREATE TABLE IF NOT EXISTS session_chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES work_sessions(id) ON DELETE CASCADE,
    data BLOB NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- FTS5 virtual table for keyword search
CREATE VIRTUAL TABLE IF NOT EXISTS session_fts USING fts5(
    session_id UNINDEXED,
    raw_output,
    extracted_commands,
    content='work_sessions',
    content_rowid='rowid'
);

-- Triggers to keep FTS index in sync
CREATE TRIGGER IF NOT EXISTS sessions_ai AFTER INSERT ON work_sessions BEGIN
    INSERT INTO session_fts(rowid, session_id, raw_output, extracted_commands)
    VALUES (new.rowid, new.id, new.raw_output, new.extracted_commands);
END;
CREATE TRIGGER IF NOT EXISTS sessions_au AFTER UPDATE ON work_sessions BEGIN
    INSERT INTO session_fts(session_fts, rowid, session_id, raw_output, extracted_commands)
    VALUES ('delete', old.rowid, old.id, old.raw_output, old.extracted_commands);
    INSERT INTO session_fts(rowid, session_id, raw_output, extracted_commands)
    VALUES (new.rowid, new.id, new.raw_output, new.extracted_commands);
END;
CREATE TRIGGER IF NOT EXISTS sessions_ad AFTER DELETE ON work_sessions BEGIN
    INSERT INTO session_fts(session_fts, rowid, session_id, raw_output, extracted_commands)
    VALUES ('delete', old.rowid, old.id, old.raw_output, old.extracted_commands);
END;

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_sessions_issue ON work_sessions(issue_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_chunks_session ON session_chunks(session_id, created_at ASC);
