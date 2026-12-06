-- DevLens Tier 2: sync, refs, workspaces, impact, onboarding

ALTER TABLE repositories
    ADD COLUMN IF NOT EXISTS indexed_commit_sha TEXT,
    ADD COLUMN IF NOT EXISTS sync_enabled BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS last_sync_check_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS index_stale BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE indexing_jobs
    ADD COLUMN IF NOT EXISTS job_type VARCHAR(32) NOT NULL DEFAULT 'full',
    ADD COLUMN IF NOT EXISTS base_sha TEXT,
    ADD COLUMN IF NOT EXISTS head_sha TEXT,
    ADD COLUMN IF NOT EXISTS ref_name TEXT;

ALTER TABLE repository_files
    ADD COLUMN IF NOT EXISTS ref_name VARCHAR(255) NOT NULL DEFAULT 'main';

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'repository_files_repository_id_path_key'
    ) THEN
        ALTER TABLE repository_files DROP CONSTRAINT repository_files_repository_id_path_key;
    END IF;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS repository_files_repo_ref_path_unique
    ON repository_files (repository_id, ref_name, path);

CREATE TABLE IF NOT EXISTS repository_refs (
    id SERIAL PRIMARY KEY,
    repository_id INTEGER NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    ref_name VARCHAR(255) NOT NULL,
    commit_sha TEXT,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    last_indexed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (repository_id, ref_name)
);

CREATE TABLE IF NOT EXISTS workspaces (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspace_repositories (
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    repository_id INTEGER NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (workspace_id, repository_id)
);

CREATE TABLE IF NOT EXISTS code_edges (
    id SERIAL PRIMARY KEY,
    repository_id INTEGER NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    from_file_id INTEGER NOT NULL REFERENCES repository_files(id) ON DELETE CASCADE,
    to_path TEXT NOT NULL,
    kind VARCHAR(32) NOT NULL DEFAULT 'import',
    ref_name VARCHAR(255) NOT NULL DEFAULT 'main',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS code_edges_repository_ref_idx
    ON code_edges (repository_id, ref_name);

CREATE TABLE IF NOT EXISTS repository_onboarding_prompts (
    id SERIAL PRIMARY KEY,
    repository_id INTEGER NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    question TEXT NOT NULL,
    category VARCHAR(64) NOT NULL DEFAULT 'general',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (repository_id, question)
);