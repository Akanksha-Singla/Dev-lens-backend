import { pgsqlPool } from "../config/pgsql";

const MAX_REPOS_PER_WORKSPACE = 5;

export { MAX_REPOS_PER_WORKSPACE };

export async function listWorkspaces(userId: number) {
  const result = await pgsqlPool.query(
    `SELECT w.id, w.name, w.created_at, w.updated_at,
            COUNT(wr.repository_id)::int AS repository_count
     FROM workspaces w
     LEFT JOIN workspace_repositories wr ON wr.workspace_id = w.id
     WHERE w.user_id = $1
     GROUP BY w.id
     ORDER BY w.updated_at DESC`,
    [userId],
  );
  return result.rows;
}

export async function getWorkspace(workspaceId: number, userId: number) {
  const ws = await pgsqlPool.query(
    `SELECT id, name, created_at, updated_at FROM workspaces
     WHERE id = $1 AND user_id = $2`,
    [workspaceId, userId],
  );
  if (!ws.rows[0]) return null;

  const repos = await pgsqlPool.query(
    `SELECT r.id, r.name, r.full_name, r.status, r.default_branch
     FROM workspace_repositories wr
     INNER JOIN repositories r ON r.id = wr.repository_id
     WHERE wr.workspace_id = $1 AND r.user_id = $2
     ORDER BY wr.sort_order, r.name`,
    [workspaceId, userId],
  );

  return { ...ws.rows[0], repositories: repos.rows };
}

export async function createWorkspace(
  userId: number,
  name: string,
  repositoryIds: number[],
) {
  if (repositoryIds.length > MAX_REPOS_PER_WORKSPACE) {
    throw new Error(`Workspace supports at most ${MAX_REPOS_PER_WORKSPACE} repositories`);
  }

  const client = await pgsqlPool.connect();
  try {
    await client.query("BEGIN");
    const wsResult = await client.query(
      `INSERT INTO workspaces (user_id, name) VALUES ($1, $2) RETURNING *`,
      [userId, name],
    );
    const workspace = wsResult.rows[0];
    let order = 0;
    for (const repoId of repositoryIds) {
      await client.query(
        `INSERT INTO workspace_repositories (workspace_id, repository_id, sort_order)
         SELECT $1, $2, $3 FROM repositories WHERE id = $2 AND user_id = $4`,
        [workspace.id, repoId, order++, userId],
      );
    }
    await client.query("COMMIT");
    return getWorkspace(Number(workspace.id), userId);
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

export async function updateWorkspace(
  workspaceId: number,
  userId: number,
  name: string,
  repositoryIds: number[],
) {
  if (repositoryIds.length > MAX_REPOS_PER_WORKSPACE) {
    throw new Error(`Workspace supports at most ${MAX_REPOS_PER_WORKSPACE} repositories`);
  }

  const client = await pgsqlPool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      `UPDATE workspaces SET name = $3, updated_at = NOW()
       WHERE id = $1 AND user_id = $2 RETURNING id`,
      [workspaceId, userId, name],
    );
    if (!updated.rowCount) {
      await client.query("ROLLBACK");
      return null;
    }
    await client.query(`DELETE FROM workspace_repositories WHERE workspace_id = $1`, [
      workspaceId,
    ]);
    let order = 0;
    for (const repoId of repositoryIds) {
      await client.query(
        `INSERT INTO workspace_repositories (workspace_id, repository_id, sort_order)
         SELECT $1, $2, $3 FROM repositories WHERE id = $2 AND user_id = $4`,
        [workspaceId, repoId, order++, userId],
      );
    }
    await client.query("COMMIT");
    return getWorkspace(workspaceId, userId);
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

export async function deleteWorkspace(workspaceId: number, userId: number) {
  const result = await pgsqlPool.query(
    `DELETE FROM workspaces WHERE id = $1 AND user_id = $2`,
    [workspaceId, userId],
  );
  return result.rowCount === 1;
}

export async function getWorkspaceRepositoryIds(
  workspaceId: number,
  userId: number,
): Promise<number[]> {
  const result = await pgsqlPool.query<{ id: number }>(
    `SELECT r.id FROM workspace_repositories wr
     INNER JOIN workspaces w ON w.id = wr.workspace_id
     INNER JOIN repositories r ON r.id = wr.repository_id
     WHERE wr.workspace_id = $1 AND w.user_id = $2 AND r.user_id = $2`,
    [workspaceId, userId],
  );
  return result.rows.map((r) => Number(r.id));
}