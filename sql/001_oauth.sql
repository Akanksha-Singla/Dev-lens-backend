-- DevLens Tier 1: GitHub OAuth columns and per-user repository uniqueness
-- Run against your PostgreSQL database before deploying OAuth.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS github_access_token_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS token_scope TEXT,
    ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- Drop global uniqueness on github_repo_id if it exists (name may vary).
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'repositories_github_repo_id_key'
    ) THEN
        ALTER TABLE repositories DROP CONSTRAINT repositories_github_repo_id_key;
    END IF;
EXCEPTION
    WHEN undefined_table THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS repositories_user_github_repo_id_unique
    ON repositories (user_id, github_repo_id);

ALTER TABLE repositories
    ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT false;

-- Required for OAuth user upsert (skip if constraint already exists).
CREATE UNIQUE INDEX IF NOT EXISTS users_github_id_unique ON users (github_id);