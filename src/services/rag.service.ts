import { searchCode } from "./codeSearch.service";
import { generateAnswer } from "./llm.service";

export async function answerCodeQuestion(
    repositoryId: number,
    question: string,
    refName?: string,
) {
    // 1. Retrieve relevant code chunks
    const chunks = await searchCode(
        repositoryId,
        question,
        5,
        refName,
    );

    // 2. Build context from retrieved chunks
    const context = chunks
        .map((chunk) => {
            return `
File ID: ${chunk.repository_file_id}
File: ${chunk.file_path ?? "unknown"}
Lines: ${chunk.start_line}-${chunk.end_line}
Similarity: ${chunk.similarity}

Code:
${chunk.content}
`;
        })
        .join("\n--------------------\n");

    // 3. Ask Gemini to answer using retrieved code
    const answer = await generateAnswer(
        question,
        context
    );

    return {
        answer,
        sources: chunks,
    };
}