import { generateEmbedding } from "./embedding.service";
import { searchSimilarChunks } from "../repositories/codeSearch.repository";

export async function searchCode(
    repositoryId: number,
    question: string,
    limit = 5,
    refName?: string,
) {
    try{
            // 1. Convert the user's question into an embedding
    const embedding = await generateEmbedding(question);
    if(!embedding) {
        throw new Error("Failed to generate embedding for the question");
    }
    // 2. Search for semantically similar code chunks
    const chunks = await searchSimilarChunks(
        repositoryId,
        embedding,
        limit,
        refName,
    );
    if (chunks.length === 0) {
            console.log("No similar code chunks found.");
    }

    return chunks;
    }
    catch (error) {
        console.error('Error searching code:', error);
        throw new Error('Failed to search code');
    }
    

}