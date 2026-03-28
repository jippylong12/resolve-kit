-- Migration 002: GitHub data layer
-- Adds issue caching tables and extends projects with sync metadata.
-- All timestamps stored as INTEGER (Unix epoch via chrono .timestamp()).
-- Use CREATE TABLE IF NOT EXISTS for all new tables.
-- ALTER TABLE for projects columns (safe — columns don't exist yet).

-- Extend projects with sync metadata
ALTER TABLE projects ADD COLUMN open_issue_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN pr_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN last_activity INTEGER;
ALTER TABLE projects ADD COLUMN synced_at INTEGER;

-- Labels (per-repo, deduplicated by project_id + name)
CREATE TABLE IF NOT EXISTS labels (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    UNIQUE(project_id, name)
);

-- Milestones
CREATE TABLE IF NOT EXISTS milestones (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    due_on INTEGER,
    state TEXT NOT NULL DEFAULT 'open'
);

-- Issues
CREATE TABLE IF NOT EXISTS issues (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    number INTEGER NOT NULL,
    title TEXT NOT NULL,
    body TEXT,
    state TEXT NOT NULL DEFAULT 'OPEN',
    url TEXT NOT NULL,
    author_login TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    closed_at INTEGER,
    comment_count INTEGER NOT NULL DEFAULT 0,
    milestone_id TEXT REFERENCES milestones(id),
    UNIQUE(project_id, number)
);

-- Many-to-many: issues <-> labels
CREATE TABLE IF NOT EXISTS issue_labels (
    issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    label_id TEXT NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
    PRIMARY KEY (issue_id, label_id)
);

-- Many-to-many: issues <-> assignees
CREATE TABLE IF NOT EXISTS issue_assignees (
    issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    login TEXT NOT NULL,
    avatar_url TEXT,
    PRIMARY KEY (issue_id, login)
);

-- Comments (cached on issue detail open)
CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    author_login TEXT,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_issues_project_state ON issues(project_id, state);
CREATE INDEX IF NOT EXISTS idx_issues_project_updated ON issues(project_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_issue_labels_label ON issue_labels(label_id);
CREATE INDEX IF NOT EXISTS idx_issue_assignees_login ON issue_assignees(login);
CREATE INDEX IF NOT EXISTS idx_comments_issue ON comments(issue_id, created_at ASC);
