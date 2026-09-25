import "dotenv/config";

import { pgsqlPool } from "../config/pgsql";
import { answerCodeQuestion } from "../services/rag.service";

async function testRAG() {
    const repositoryId = 10;

    const question = "Where is authentication implemented?";

    console.log("Question:");
    console.log(question);

    console.log("\nSearching code and generating answer...\n");

    const result = await answerCodeQuestion(
        repositoryId,
        question
    );

    console.log("========== ANSWER ==========\n");
    console.log(result.answer);

    console.log("\n========== SOURCES ==========\n");

    for (const source of result.sources) {
        console.log(
            `Chunk ${source.id} | ` +
            `File ID ${source.repository_file_id} | ` +
            `Lines ${source.start_line}-${source.end_line} | ` +
            `Similarity ${source.similarity}`
        );
    }

    await pgsqlPool.end();
}

testRAG().catch(async (error) => {
    console.error("RAG test failed:", error);

    await pgsqlPool.end();

    process.exit(1);
});