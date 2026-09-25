import "dotenv/config";

import { pgsqlPool } from "../config/pgsql";
import { searchCode } from "../services/codeSearch.service";

async function testCodeSearch() {
    const repositoryId = 10;
    const question = "Where is authentication implemented?";

    const results = await searchCode(
        repositoryId,
        question,
        5
    );

    console.log("\nSearch results:\n");

    for (const result of results) {
        console.log("Chunk ID:", result.id);
        console.log("File ID:", result.repository_file_id);
        console.log("Lines:", `${result.start_line}-${result.end_line}`);
        console.log("Similarity:", result.similarity);
        console.log("Content:\n", result.content);
        console.log("-----------------------------------");
    }

    await pgsqlPool.end();
}

testCodeSearch().catch(async (error) => {
    console.error("Code search failed:", error);
    await pgsqlPool.end();
    process.exit(1);
});