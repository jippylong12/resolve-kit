-- Migration 006: Track Claude session ID per issue for --resume
ALTER TABLE issues ADD COLUMN claude_session_id TEXT;
