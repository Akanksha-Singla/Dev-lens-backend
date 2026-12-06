import { pgsqlPool } from '../config/pgsql';
import { CreateRepositoryInput, RepositoryResponse } from '../models/repository.model';



export async function createRepository(data: CreateRepositoryInput): Promise<RepositoryResponse | false> {
    try {
        const query = `
        INSERT INTO repositories (user_id, github_repo_id, name, full_name, url, default_branch, is_private, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::timestamptz, NOW()), COALESCE($9::timestamptz, NOW()))
        RETURNING
            id,
            user_id,
            github_repo_id,
            name,
            full_name,
            url,
            default_branch,
            is_private,
            last_indexed_at,
            created_at,
            updated_at,
            status
    `;

        const values = [
            data.userId,
            data.githubRepoId,
            data.name,
            data.fullName,
            data.url,
            data.defaultBranch,
            data.isPrivate ?? false,
            data.createdAt ?? null,
            data.updatedAt ?? null,
        ];

        const result = await pgsqlPool.query<RepositoryResponse>(query, values);

        const [repository] = result.rows;
        if (!repository) {
            return false;
        }

        return repository;
    }
    catch (error) {
        console.error('Error creating repository:', error);
        throw new Error('Failed to create repository');
    }
}

export async function findRepositoryByUserAndGithubId(
    userId: number,
    githubRepoId: number,
): Promise<RepositoryResponse | false> {
    try {
        const query = `
        SELECT
            id,
            user_id,
            github_repo_id,
            name,
            full_name,
            url,
            default_branch,
            is_private,
            last_indexed_at,
            created_at,
            updated_at,
            status,
            indexed_commit_sha,
            sync_enabled,
            last_sync_check_at,
            index_stale
        FROM repositories
        WHERE user_id = $1 AND github_repo_id = $2
        LIMIT 1
    `;

        const result = await pgsqlPool.query<RepositoryResponse>(query, [userId, githubRepoId]);
        const [repository] = result.rows;
        return repository || false;
    } catch (error) {
        console.error('Error finding repository by user and GitHub ID:', error);
        return false;
    }
}

export async function findRepositoryByGithubId(githubRepoId: number): Promise<RepositoryResponse | false> {
    try {
        const query = `
        SELECT
            id,
            user_id,
            github_repo_id,
            name,
            full_name,
            url,
            default_branch,
            is_private,
            last_indexed_at,
            created_at,
            updated_at,
            status,
            indexed_commit_sha,
            sync_enabled,
            last_sync_check_at,
            index_stale
        FROM repositories
        WHERE github_repo_id = $1
        LIMIT 1
    `;

        const result = await pgsqlPool.query<RepositoryResponse>(query, [githubRepoId]);
        const [repository] = result.rows;

        return repository || false;
    } catch (error) {
        console.error('Error finding repository by GitHub ID:', error);
        return false;
    }
}


export async function findRepositoryByRepositoryId(repositoryId: number, userId?: number): Promise<RepositoryResponse | false> {
    try {
        const whereClause = userId === undefined ? 'WHERE id = $1' : 'WHERE id = $1 AND user_id = $2';
        const query = `
        SELECT
            id,
            user_id,
            github_repo_id,
            name,
            full_name,
            url,
            default_branch,
            is_private,
            last_indexed_at,
            created_at,
            updated_at,
            status,
            indexed_commit_sha,
            sync_enabled,
            last_sync_check_at,
            index_stale
        FROM repositories
        ${whereClause}
    `;

        const values = userId === undefined ? [repositoryId] : [repositoryId, userId];
        const result = await pgsqlPool.query<RepositoryResponse>(query, values);

        const [repository] = result.rows;
        if (!repository) {
            return false;
        }
        return repository;
    }
    catch (error) {
        return false;
    }
}

export async function findRepositoriesByUserId(userId: number): Promise<RepositoryResponse[]> {
    const query = `
        SELECT
            id,
            user_id,
            github_repo_id,
            name,
            full_name,
            url,
            default_branch,
            is_private,
            last_indexed_at,
            created_at,
            updated_at,
            status,
            indexed_commit_sha,
            sync_enabled,
            last_sync_check_at,
            index_stale
        FROM repositories
        WHERE user_id = $1
        ORDER BY id
    `;

    const result = await pgsqlPool.query<RepositoryResponse>(query, [userId]);
    return result.rows;
}

export async function deleteRepositoryById(repositoryId: number, userId: number): Promise<boolean> {
    const query = `
        DELETE FROM repositories
        WHERE id = $1 AND user_id = $2
    `;

    const result = await pgsqlPool.query(query, [repositoryId, userId]);
    return result.rowCount === 1;
}

export async function deleteRepositoryByGithubId(githubRepoId: number): Promise<boolean> {
    try {
        const query = `
        DELETE FROM repositories
        WHERE github_repo_id = $1
    `;

        const result = await pgsqlPool.query(query, [githubRepoId]);

        if (result.rowCount === 0) {
            return false;
        }

        return true;
    }
    catch (error) {
        console.error('Error deleting repository:', error);
        return false;
    }

}


export async function updateStatus(
    repositoryId: number,
    status: string
) {
    try {
        const query = `
        UPDATE repositories
        SET
            status = $1,
            updated_at = NOW()
        WHERE id = $2
    `;

        let result = await pgsqlPool.query(query, [status, repositoryId]);
        if (result.rowCount === 0) {
            return false;
        }
        return true;
    }
    catch (error) {
        console.error('Error updating repository status:', error);
        throw new Error('Failed to update repository status');
    }
}


export async function markRepositoryIndexed(
    repositoryId: number,
    indexedCommitSha?: string,
) {
    try {
        const query = `
            UPDATE repositories
            SET
                status = 'indexed',
                last_indexed_at = NOW(),
                indexed_commit_sha = COALESCE($2, indexed_commit_sha),
                index_stale = false,
                updated_at = NOW()
            WHERE id = $1
            RETURNING *;
        `;

        const result = await pgsqlPool.query(query, [repositoryId, indexedCommitSha ?? null]);

        if (result.rowCount === 0) {
            console.warn(`Repository with ID ${repositoryId} not found`);
            return false;
        }

        console.log(`Repository ${repositoryId} marked as indexed`);
        return result.rows[0];
    } catch (error) {
        console.error(`Error marking repository ${repositoryId} as indexed:`, error);
        throw new Error('Failed to mark repository as indexed');
    }
}


export async function findSyncEnabledRepositories() {
    const result = await pgsqlPool.query<RepositoryResponse>(
        `SELECT id, user_id, github_repo_id, name, full_name, url, default_branch,
                is_private, last_indexed_at, created_at, updated_at, status,
                indexed_commit_sha, sync_enabled, last_sync_check_at, index_stale
         FROM repositories
         WHERE sync_enabled = true AND status != 'indexing'`,
    );
    return result.rows;
}

export async function updateRepositorySyncCheck(
    repositoryId: number,
    data: { indexStale: boolean; lastSyncCheckAt?: Date },
) {
    await pgsqlPool.query(
        `UPDATE repositories
         SET index_stale = $2, last_sync_check_at = COALESCE($3, NOW()), updated_at = NOW()
         WHERE id = $1`,
        [repositoryId, data.indexStale, data.lastSyncCheckAt ?? new Date()],
    );
}

export async function setRepositorySyncEnabled(
    repositoryId: number,
    userId: number,
    syncEnabled: boolean,
) {
    const result = await pgsqlPool.query(
        `UPDATE repositories SET sync_enabled = $3, updated_at = NOW()
         WHERE id = $1 AND user_id = $2 RETURNING id`,
        [repositoryId, userId, syncEnabled],
    );
    return result.rowCount === 1;
}

export async function markRepositoryFailed(
    repositoryId: number
) {
    try {
        const query = `
            UPDATE repositories
            SET
                status = 'failed',
                updated_at = NOW()
            WHERE id = $1
            RETURNING *;
        `;

        const result = await pgsqlPool.query(query, [repositoryId]);

        if (result.rowCount === 0) {
            console.warn(`Repository with ID ${repositoryId} not found`);
            return false;
        }

        console.error(`Repository ${repositoryId} marked as failed`);
        return result.rows[0];
    } catch (error) {
        console.error(`Error marking repository ${repositoryId} as failed:`, error);
        throw new Error('Failed to mark repository as failed');
    }
}