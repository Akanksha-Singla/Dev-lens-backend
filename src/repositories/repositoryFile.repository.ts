import { pgsqlPool } from "../config/pgsql";

export interface RepositoryFileInput {
    repositoryId: number;
    path: string;
    language: string | null;
    size: number | null;
    contentHash: string | null;
}

export async function upsertRepositoryFile(
    data: RepositoryFileInput
) {
    const query = `
        INSERT INTO repository_files (
            repository_id,
            path,
            language,
            size,
            content_hash
        )
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (repository_id, path)
        DO UPDATE SET
            language = EXCLUDED.language,
            size = EXCLUDED.size,
            content_hash = EXCLUDED.content_hash,
            updated_at = NOW()
        RETURNING
            id,
            repository_id,
            path,
            language,
            size,
            content_hash,
            created_at,
            updated_at;
    `;

    const values = [
        data.repositoryId,
        data.path,
        data.language,
        data.size,
        data.contentHash
    ];

    const result = await pgsqlPool.query(query, values);

    return result.rows[0];
}

// const repoInfo = await octokit.rest.repos.get({ owner, repo });

// // Step 2: Create/insert repository in database FIRST
// await createRepository({
//     userId: currentUserId,
//     githubRepoId: repoInfo.data.id,  // This is 940409929
//     name: repoInfo.data.name,
//     fullName: repoInfo.data.full_name,
//     url: repoInfo.data.html_url,
//     defaultBranch: repoInfo.data.default_branch,
//     createdAt: new Date(),
//     updatedAt: new Date()
// });

// // Step 3: NOW insert files
// await saveRepositoryFile(repoInfo.data.id, fileData);