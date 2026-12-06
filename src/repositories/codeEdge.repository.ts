import { pgsqlPool } from "../config/pgsql";

export async function replaceEdgesForFile(
  repositoryId: number,
  fromFileId: number,
  refName: string,
  toPaths: string[],
) {
  await pgsqlPool.query(
    `DELETE FROM code_edges WHERE from_file_id = $1`,
    [fromFileId],
  );

  if (toPaths.length === 0) return;

  const values: unknown[] = [];
  const rows = toPaths.map((toPath, i) => {
    const base = i * 5;
    values.push(repositoryId, fromFileId, toPath, "import", refName);
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5})`;
  });

  await pgsqlPool.query(
    `INSERT INTO code_edges (repository_id, from_file_id, to_path, kind, ref_name)
     VALUES ${rows.join(", ")}`,
    values,
  );
}

export async function findImpact(
  repositoryId: number,
  refName: string,
  query: string,
) {
  const like = `%${query}%`;
  const incoming = await pgsqlPool.query(
    `SELECT rf.path AS file_path, ce.to_path
     FROM code_edges ce
     INNER JOIN repository_files rf ON rf.id = ce.from_file_id
     WHERE ce.repository_id = $1 AND ce.ref_name = $2
       AND (ce.to_path ILIKE $3 OR rf.path ILIKE $3)
     LIMIT 25`,
    [repositoryId, refName, like],
  );

  const outgoing = await pgsqlPool.query(
    `SELECT rf.path AS file_path, ce.to_path
     FROM code_edges ce
     INNER JOIN repository_files rf ON rf.id = ce.from_file_id
     WHERE ce.repository_id = $1 AND ce.ref_name = $2
       AND rf.path ILIKE $3
     LIMIT 25`,
    [repositoryId, refName, like],
  );

  return {
    incoming: incoming.rows,
    outgoing: outgoing.rows,
  };
}