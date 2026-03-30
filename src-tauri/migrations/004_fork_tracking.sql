-- Migration 004: Fork tracking
-- Adds upstream_url to projects so forked repos sync issues from the parent.
ALTER TABLE projects ADD COLUMN is_fork INTEGER NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN upstream_url TEXT;
