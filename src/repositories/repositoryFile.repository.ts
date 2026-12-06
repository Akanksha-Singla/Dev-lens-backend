import { pgsqlPool } from "../config/pgsql";

export interface RepositoryFileInput {
    repositoryId: number;
    path: string;
    language: string | null;
    size: number | null;
    contentHash: string | null;
    refName: string;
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
            content_hash,
            ref_name
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (repository_id, ref_name, path)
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
        data.contentHash,
        data.refName,
    ];

    const result = await pgsqlPool.query(query, values);

    return result.rows[0];
}

export async function deleteRepositoryFileByPath(
    repositoryId: number,
    refName: string,
    path: string,
) {
    await pgsqlPool.query(
        `DELETE FROM repository_files
         WHERE repository_id = $1 AND ref_name = $2 AND path = $3`,
        [repositoryId, refName, path],
    );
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