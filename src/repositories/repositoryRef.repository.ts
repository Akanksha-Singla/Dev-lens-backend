import { pgsqlPool } from "../config/pgsql";

export interface RepositoryRefRow {
  id: number;
  repository_id: number;
  ref_name: string;
  commit_sha: string | null;
  status: string;
  last_indexed_at: Date | null;
}

export async function upsertRepositoryRef(data: {
  repositoryId: number;
  refName: string;
  commitSha?: string | null;
  status?: string;
}) {
  const query = `
    INSERT INTO repository_refs (repository_id, ref_name, commit_sha, status, updated_at)
    VALUES ($1, $2, $3, $4, NOW())
    ON CONFLICT (repository_id, ref_name) DO UPDATE SET
      commit_sha = COALESCE(EXCLUDED.commit_sha, repository_refs.commit_sha),
      status = COALESCE(EXCLUDED.status, repository_refs.status),
      updated_at = NOW()
    RETURNING *
  `;
  const result = await pgsqlPool.query<RepositoryRefRow>(query, [
    data.repositoryId,
    data.refName,
    data.commitSha ?? null,
    data.status ?? "pending",
  ]);
  return result.rows[0];
}

export async function listRefs(repositoryId: number) {
  const result = await pgsqlPool.query<RepositoryRefRow>(
    `SELECT * FROM repository_refs WHERE repository_id = $1 ORDER BY ref_name`,
    [repositoryId],
  );
  return result.rows;
}

export async function markRefIndexed(
  repositoryId: number,
  refName: string,
  commitSha: string,
) {
  await pgsqlPool.query(
    `UPDATE repository_refs
     SET status = 'indexed', commit_sha = $3, last_indexed_at = NOW(), updated_at = NOW()
     WHERE repository_id = $1 AND ref_name = $2`,
    [repositoryId, refName, commitSha],
  );
}

export async function markRefFailed(repositoryId: number, refName: string) {
  await pgsqlPool.query(
    `UPDATE repository_refs SET status = 'failed', updated_at = NOW()
     WHERE repository_id = $1 AND ref_name = $2`,
    [repositoryId, refName],
  );
}