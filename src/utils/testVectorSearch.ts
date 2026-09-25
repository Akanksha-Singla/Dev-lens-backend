import "dotenv/config";

import { pgsqlPool } from "../config/pgsql";
import { generateEmbedding } from "../services/embedding.service";

async function testVectorSearch() {
    const question = "Where is authentication implemented?";

    console.log("Generating question embedding...");

    const embedding = await generateEmbedding(question);
    

    if(!embedding) {
        throw new Error("Failed to generate embedding for the question");
    }
    console.log("Embedding dimensions:", embedding.length);

    const vector = `[${embedding.join(",")}]`;

    const result = await pgsqlPool.query(
        `
        SELECT
            id,
            repository_file_id,
            chunk_index,
            content,
            start_line,
            end_line,
            1 - (embedding <=> $1::vector) AS similarity
        FROM code_chunks
        WHERE repository_id = $2
          AND embedding IS NOT NULL
        ORDER BY embedding <=> $1::vector
        LIMIT 5;
        `,
        [vector, 10]
    );

    console.log("\nTop matching chunks:\n");

    for (const row of result.rows) {
        console.log("Chunk ID:", row.id);
        console.log("File ID:", row.repository_file_id);
        console.log("Lines:", `${row.start_line}-${row.end_line}`);
        console.log("Similarity:", row.similarity);
        console.log("Content:\n", row.content);
        console.log("-----------------------------------");
    }

    await pgsqlPool.end();
}

testVectorSearch().catch(async (error) => {
    console.error("Vector search failed:", error);
    await pgsqlPool.end();
    process.exit(1);
});