import { generateEmbedding } from "./embedding.service.js";
import { searchSimilarChunks } from "../repositories/codeSearch.repository.js";
import { generateAnswer } from "./llm.service.js";
import { findRepositoryByRepositoryId } from "../repositories/repository.repossitory.js";
import { getWorkspaceRepositoryIds } from "../repositories/workspace.repository.js";

export async function answerWorkspaceQuestion(
  userId: number,
  workspaceId: number,
  question: string,
) {
  const repositoryIds = await getWorkspaceRepositoryIds(workspaceId, userId);
  if (!repositoryIds.length) {
    throw new Error("Workspace has no repositories");
  }

  const embedding = await generateEmbedding(question);
  if (!embedding) {
    throw new Error("Failed to generate embedding for the question");
  }

  const perRepoLimit = 3;
  const merged: Array<Record<string, unknown>> = [];

  for (const repositoryId of repositoryIds) {
    const repository = await findRepositoryByRepositoryId(repositoryId, userId);
    if (!repository) continue;
    const chunks = await searchSimilarChunks(
      repositoryId,
      embedding,
      perRepoLimit,
      repository.default_branch,
    );
    for (const chunk of chunks) {
      merged.push({
        ...chunk,
        repository_label: repository.full_name,
        repository_url: repository.url,
        default_branch: repository.default_branch,
      });
    }
  }

  merged.sort(
    (a, b) => Number(b.similarity ?? 0) - Number(a.similarity ?? 0),
  );
  const top = merged.slice(0, 8);

  const context = top
    .map((chunk) => {
      return `
Repository: ${chunk.repository_label}
File ID: ${chunk.repository_file_id}
File: ${chunk.file_path}
Lines: ${chunk.start_line}-${chunk.end_line}
Similarity: ${chunk.similarity}

Code:
${chunk.content}
`;
    })
    .join("\n--------------------\n");

  const answer = await generateAnswer(question, context);

  return {
    answer,
    sources: top.map((c) => ({
      repository_file_id: c.repository_file_id,
      file_path: c.file_path,
      start_line: c.start_line,
      end_line: c.end_line,
      similarity: c.similarity,
      content: c.content,
      repository_label: c.repository_label,
      repository_url: c.repository_url,
      default_branch: c.default_branch,
    })),
  };
}