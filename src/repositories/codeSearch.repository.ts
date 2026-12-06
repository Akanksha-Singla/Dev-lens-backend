import { pgsqlPool } from "../config/pgsql";

export async function searchSimilarChunks(
    repositoryId: number,
    embedding: number[],
    limit = 5,
    refName?: string,
) {
    try{
        const refFilter = refName ? "AND rf.ref_name = $4" : "";
        const query = `
            SELECT
                cc.id,
                cc.repository_id,
                cc.repository_file_id,
                rf.path AS file_path,
                rf.ref_name,
                cc.chunk_index,
                cc.content,
                cc.start_line,
                cc.end_line,
                1 - (cc.embedding <=> $1::vector) AS similarity
            FROM code_chunks cc
            JOIN repository_files rf
                ON cc.repository_file_id = rf.id
            WHERE cc.repository_id = $2
              AND cc.embedding IS NOT NULL
              ${refFilter}
            ORDER BY cc.embedding <=> $1::vector
            LIMIT $3;
        `;
    const vector = `[${embedding.join(",")}]`;

    const params: unknown[] = [vector, repositoryId, limit];
    if (refName) params.push(refName);

    const result = await pgsqlPool.query(query, params);
    if (result.rows.length === 0) {
        return []; // No similar chunks found
    }

    return result.rows;
    }
    catch (error) {
        console.error('Error searching similar code chunks:', error);
        throw new Error('Failed to search similar code chunks');
    }
}