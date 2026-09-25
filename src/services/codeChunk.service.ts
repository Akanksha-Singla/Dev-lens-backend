import { upsertCodeChunk} from "../repositories/codeChunk.repository";

import { CodeChunk } from "../utils/codeChunker";

export async function saveCodeChunks(
    repositoryId: number,
    repositoryFileId: number,
    chunks: CodeChunk[]
) {
    const savedChunks = [];

    for (const chunk of chunks) {
        const savedChunk = await upsertCodeChunk({
            repositoryId,
            repositoryFileId,
            chunkIndex: chunk.chunkIndex,
            content: chunk.content,
            startLine: chunk.startLine,
            endLine: chunk.endLine
        });

        savedChunks.push(savedChunk);
    }

    return savedChunks;
}