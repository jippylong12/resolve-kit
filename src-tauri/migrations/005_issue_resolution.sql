-- Migration 005: Internal issue resolution tracking
-- Tracks user's internal resolution status, separate from GitHub issue state.
ALTER TABLE issues ADD COLUMN resolution TEXT NOT NULL DEFAULT 'pending' CHECK (resolution IN ('pending', 'in_progress', 'complete', 'not_viable'));
