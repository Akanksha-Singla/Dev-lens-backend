import "dotenv/config";

import { pgsqlPool } from "../config/pgsql";
import { generateAndSaveChunkEmbedding } from "../services/embedding.service";

async function testChunkEmbedding() {
    const result = await pgsqlPool.query(`
        SELECT id, content
        FROM code_chunks
        WHERE embedding IS NULL
        LIMIT 1
    `);

    if (result.rows.length === 0) {
        throw new Error("No chunk found without embedding");
    }

    const chunk = result.rows[0];

    console.log("Testing chunk:", chunk.id);
    console.log("Content length:", chunk.content.length);

    const savedChunk = await generateAndSaveChunkEmbedding(
        chunk.id,
        chunk.content
    );

    console.log("Embedding saved successfully");
    console.log("Chunk ID:", savedChunk.id);

    await pgsqlPool.end();
}

testChunkEmbedding().catch(async (error) => {
    console.error("Embedding test failed:", error);
    await pgsqlPool.end();
    process.exit(1);
});