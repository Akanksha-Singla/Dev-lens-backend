import { pgsqlPool } from "../config/pgsql";

export async function searchSimilarChunks(repositoryId: number,
    embedding: number[],
    limit = 5
) {
    try{
        const query = `
            SELECT
                cc.id,
                cc.repository_id,
                cc.repository_file_id,
                rf.path AS file_path,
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
            ORDER BY cc.embedding <=> $1::vector
            LIMIT $3;
        `;
    const vector = `[${embedding.join(",")}]`;

    const result = await pgsqlPool.query(query, [
        vector,
        repositoryId,
        limit
    ]);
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