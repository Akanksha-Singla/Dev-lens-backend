import { gemini } from "../config/gemini";
import { updateCodeChunkEmbedding } from "../repositories/codeChunk.repository";

export async function generateEmbedding(text: string): Promise<number[] | null> {
   if (!text.trim()) {
    return null;
   }
   try{
    const response = await gemini.models.embedContent({
        model: "gemini-embedding-001",
        contents: text,
        config: {
            outputDimensionality: 3072,
        },
    });

    const embedding = response.embeddings?.[0]?.values;

    if (!embedding) {
        return null;
    }
    

    return embedding;
   } 
   catch (error) {  
    console.error("Error generating embedding:", error);
    return null;
   }
}

export async function generateAndSaveChunkEmbedding(chunkId: number, content: string) {
 try{
    if (!content.trim()) {
      return null;
    }
    const embedding = await generateEmbedding(content);

    if (!embedding) {
      throw new Error("Failed to generate embedding");
    }
    const savedChunk = await updateCodeChunkEmbedding(
        chunkId,
        embedding
    );

    return savedChunk;

 }catch (error) {
    console.error("Error generating and saving chunk embedding:", error);
    throw new Error("Failed to generate and save chunk embedding");
 } }