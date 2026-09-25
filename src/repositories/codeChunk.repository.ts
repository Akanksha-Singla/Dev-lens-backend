import { pgsqlPool } from "../config/pgsql";

export interface CodeChunkInput {
    repositoryId: number;
    repositoryFileId: number;
    chunkIndex: number;
    content: string;
    startLine: number;
    endLine: number;
}

export async function upsertCodeChunk(data: CodeChunkInput) {
    try{
            const query = `
        INSERT INTO code_chunks (
            repository_id,
            repository_file_id,
            chunk_index,
            content,
            start_line,
            end_line
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (repository_file_id, chunk_index)
        DO UPDATE SET
            content = EXCLUDED.content,
            start_line = EXCLUDED.start_line,
            end_line = EXCLUDED.end_line,
            updated_at = NOW()
        RETURNING *;
    `;

    const values = [
        data.repositoryId,
        data.repositoryFileId,
        data.chunkIndex,
        data.content,
        data.startLine,
        data.endLine
    ];

    const result = await pgsqlPool.query(query, values);
    if (result.rows.length === 0) {     
        return false; // No rows were inserted or updated
    }
    return result.rows[0];
    }catch (error) {
        console.error('Error upserting code chunk:', error);
        throw new Error('Failed to upsert code chunk');
    }

}

export async function updateCodeChunkEmbedding( chunkId: number,embedding: number[]) {
  try{
      const query = `
        UPDATE code_chunks
        SET
            embedding = $1::vector,
            updated_at = NOW()
        WHERE id = $2
        RETURNING *;
    `;

    const result = await pgsqlPool.query(query, [
        `[${embedding.join(",")}]`,
        chunkId
    ]);
    if (result.rows.length === 0) {     
        return false; // No rows were inserted or updated
    }
    return result.rows[0];
  }
  catch (error) {
    console.error('Error updating code chunk embedding:', error);
    throw new Error('Failed to update code chunk embedding');
  }
  
}