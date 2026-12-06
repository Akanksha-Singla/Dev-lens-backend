import crypto from "crypto";
import { pgsqlPool } from '../config/pgsql';


export async function create(data: {
    repositoryId: number;
    jobType?: string;
    refName?: string;
    baseSha?: string;
    headSha?: string;
}) {
    const jobId = crypto.randomUUID();

    const query = `
        INSERT INTO indexing_jobs (
            repository_id,
            job_id,
            job_type,
            ref_name,
            base_sha,
            head_sha
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING
            id,
            repository_id,
            job_id,
            status,
            files_processed,
            total_files,
            created_at
    `;

    const values = [
        data.repositoryId,
        jobId,
        data.jobType ?? "full",
        data.refName ?? null,
        data.baseSha ?? null,
        data.headSha ?? null,
    ];

    const result = await pgsqlPool.query(query, values);

    return result.rows[0];
}

export async function createIncremental(data: {
    repositoryId: number;
    baseSha: string;
    headSha: string;
    refName: string;
}) {
    return create({
        repositoryId: data.repositoryId,
        jobType: "incremental",
        refName: data.refName,
        baseSha: data.baseSha,
        headSha: data.headSha,
    });
}

export async function start(repositoryId: number, userId: number) {
    const client = await pgsqlPool.connect();

    try {
        await client.query("BEGIN");

        const repositoryResult = await client.query(
            `SELECT id, status
             FROM repositories
             WHERE id = $1 AND user_id = $2
             FOR UPDATE`,
            [repositoryId, userId]
        );

        const repository = repositoryResult.rows[0];
        if (!repository) {
            await client.query("ROLLBACK");
            return { type: "not_found" as const };
        }

        if (repository.status === "indexing") {
            await client.query("ROLLBACK");
            return { type: "already_indexing" as const };
        }

        const jobResult = await client.query(
            `INSERT INTO indexing_jobs (repository_id, job_id)
             VALUES ($1, $2)
             RETURNING id, repository_id, job_id, status`,
            [repositoryId, crypto.randomUUID()]
        );

        await client.query(
            `UPDATE repositories
             SET status = 'indexing', updated_at = NOW()
             WHERE id = $1 AND user_id = $2`,
            [repositoryId, userId]
        );

        await client.query("COMMIT");
        return { type: "created" as const, job: jobResult.rows[0] };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

export async function findLatestForRepository(repositoryId: number, userId: number) {
    const query = `
        SELECT
            jobs.job_id,
            jobs.status,
            jobs.files_processed,
            jobs.total_files,
            jobs.error,
            jobs.created_at,
            jobs.started_at,
            jobs.completed_at
        FROM indexing_jobs AS jobs
        INNER JOIN repositories AS repositories
            ON repositories.id = jobs.repository_id
        WHERE jobs.repository_id = $1 AND repositories.user_id = $2
        ORDER BY jobs.created_at DESC
        LIMIT 1
    `;

    const result = await pgsqlPool.query(query, [repositoryId, userId]);
    return result.rows[0] || null;
}

export async function markJobProcessing(
    indexingJobId: number,
    totalFiles: number
) {
    try {
        const query = `
            UPDATE indexing_jobs
            SET
                status = 'processing',
                total_files = $1,
                started_at = NOW(),
                updated_at = NOW()
            WHERE id = $2
            RETURNING *;
        `;

        const result = await pgsqlPool.query(query, [
            totalFiles,
            indexingJobId
        ]);

        if (result.rowCount === 0) {
            console.warn(`Indexing job with ID ${indexingJobId} not found`);
            return false;
        }

        console.log(`Indexing job ${indexingJobId} marked as processing with ${totalFiles} files`);
        return result.rows[0];
    } catch (error) {
        console.error(`Error marking indexing job ${indexingJobId} as processing:`, error);
        throw new Error('Failed to mark indexing job as processing');
    }
}

export async function updateFilesProcessed(
    indexingJobId: number,
    filesProcessed: number
) {
    try {
        const query = `
            UPDATE indexing_jobs
            SET
                files_processed = $1,
                updated_at = NOW()
            WHERE id = $2;
        `;

        const result = await pgsqlPool.query(query, [
            filesProcessed,
            indexingJobId
        ]);

        if (result.rowCount === 0) {
            console.warn(`Indexing job with ID ${indexingJobId} not found`);
            return false;
        }

        console.log(`Indexing job ${indexingJobId} updated: ${filesProcessed} files processed`);
        return true;
    } catch (error) {
        console.error(`Error updating files processed for indexing job ${indexingJobId}:`, error);
        throw new Error('Failed to update files processed');
    }
}

export async function markJobCompleted(
    indexingJobId: number,
    filesProcessed: number
) {
    try {
        const query = `
            UPDATE indexing_jobs
            SET
                status = 'completed',
                files_processed = $1,
                completed_at = NOW(),
                updated_at = NOW()
            WHERE id = $2
            RETURNING *;
        `;

        const result = await pgsqlPool.query(query, [
            filesProcessed,
            indexingJobId
        ]);

        if (result.rowCount === 0) {
            console.warn(`Indexing job with ID ${indexingJobId} not found`);
            return false;
        }

        console.log(`Indexing job ${indexingJobId} marked as completed with ${filesProcessed} files processed`);
        return result.rows[0];
    } catch (error) {
        console.error(`Error marking indexing job ${indexingJobId} as completed:`, error);
        throw new Error('Failed to mark indexing job as completed');
    }
}

export async function markJobFailed(
    indexingJobId: number,
    errorMessage: string
) {
    try {
        const query = `
            UPDATE indexing_jobs
            SET
                status = 'failed',
                error = $1,
                completed_at = NOW(),
                updated_at = NOW()
            WHERE id = $2
            RETURNING *;
        `;

        const result = await pgsqlPool.query(query, [
            errorMessage,
            indexingJobId
        ]);

        if (result.rowCount === 0) {
            console.warn(`Indexing job with ID ${indexingJobId} not found`);
            return false;
        }

        console.error(`Indexing job ${indexingJobId} marked as failed: ${errorMessage}`);
        return result.rows[0];
    } catch (error) {
        console.error(`Error marking indexing job ${indexingJobId} as failed:`, error);
        throw new Error('Failed to mark indexing job as failed');
    }
}