import type { GitHubOctokitClient } from "../config/github.js";
import {
  filterRelevantFiles,
  getFileContent,
  getRepositoryTree,
  parseOwnerAndRepo,
  saveRepositoryFile,
} from "./githubservice.js";
import { getBranchHeadSha } from "./githubRef.service.js";
import { chunkCode } from "../utils/codeChunker.js";
import { saveCodeChunks } from "./codeChunk.service.js";
import { generateAndSaveChunkEmbedding } from "./embedding.service.js";
import { extractImportPaths } from "../utils/importExtractor.js";
import { replaceEdgesForFile } from "../repositories/codeEdge.repository.js";
import { deleteRepositoryFileByPath } from "../repositories/repositoryFile.repository.js";
import { seedDefaultPrompts } from "../repositories/onboarding.repository.js";
import {
  markRefIndexed,
  markRefFailed,
  upsertRepositoryRef,
} from "../repositories/repositoryRef.repository.js";
import type { RepositoryResponse } from "../models/repository.model.js";

export async function processSingleFile(
  github: GitHubOctokitClient,
  repositoryId: number,
  owner: string,
  repo: string,
  refName: string,
  filePath: string,
) {
  const content = await getFileContent(github, owner, repo, filePath, refName);
  const savedFile = await saveRepositoryFile(
    repositoryId,
    { path: content.path, size: content.size, sha: content.sha },
    refName,
  );
  const chunks = chunkCode(content.content, 50);
  const savedChunks = await saveCodeChunks(repositoryId, savedFile.id, chunks);
  for (const chunk of savedChunks) {
    const saved = await generateAndSaveChunkEmbedding(chunk.id, chunk.content);
    if (!saved) {
      continue;
    }
  }
  const importPaths = extractImportPaths(content.content);
  await replaceEdgesForFile(repositoryId, savedFile.id, refName, importPaths);
  return savedFile.path;
}

export async function runFullIndex(
  github: GitHubOctokitClient,
  repository: RepositoryResponse,
  refName: string,
  onProgress?: (filesProcessed: number, total: number) => Promise<void>,
): Promise<{ filesProcessed: number; commitSha: string }> {
  const { owner, repo } = parseOwnerAndRepo(repository.full_name, repository.url);
  await upsertRepositoryRef({
    repositoryId: repository.id,
    refName,
    status: "indexing",
  });

  const commitSha = await getBranchHeadSha(github, owner, repo, refName);
  const tree = await getRepositoryTree(github, owner, repo, refName);
  const files = filterRelevantFiles(tree);

  let filesProcessed = 0;
  for (const file of files) {
    if (!file.path) continue;
    await processSingleFile(github, repository.id, owner, repo, refName, file.path);
    filesProcessed++;
    if (onProgress) await onProgress(filesProcessed, files.length);
  }

  await markRefIndexed(repository.id, refName, commitSha);
  await seedDefaultPrompts(repository.id);
  return { filesProcessed, commitSha };
}

export async function runIncrementalIndex(
  github: GitHubOctokitClient,
  repository: RepositoryResponse,
  refName: string,
  baseSha: string,
  headSha: string,
  onProgress?: (filesProcessed: number, total: number) => Promise<void>,
): Promise<number> {
  const { owner, repo } = parseOwnerAndRepo(repository.full_name, repository.url);
  const { data: comparison } = await github.rest.repos.compareCommits({
    owner,
    repo,
    base: baseSha,
    head: headSha,
  });

  const changedPaths = new Set<string>();
  for (const f of comparison.files ?? []) {
    if (f.filename) changedPaths.add(f.filename);
  }

  const removed = comparison.files?.filter((f) => f.status === "removed") ?? [];
  for (const f of removed) {
    if (f.filename) {
      await deleteRepositoryFileByPath(repository.id, refName, f.filename);
    }
  }

  const toProcess = [...changedPaths].filter(
    (p) => !removed.some((r) => r.filename === p),
  );

  const tree = await getRepositoryTree(github, owner, repo, refName);
  const allowed = new Set(
    filterRelevantFiles(tree)
      .map((t) => t.path)
      .filter(Boolean) as string[],
  );

  let filesProcessed = 0;
  const total = toProcess.filter((p) => allowed.has(p)).length;

  for (const filePath of toProcess) {
    if (!allowed.has(filePath)) continue;
    try {
      await processSingleFile(github, repository.id, owner, repo, refName, filePath);
      filesProcessed++;
      if (onProgress) await onProgress(filesProcessed, total);
    } catch (error) {
      console.warn(`Skipping file ${filePath} in incremental index:`, error);
    }
  }

  await markRefIndexed(repository.id, refName, headSha);
  return filesProcessed;
}

export async function markRefIndexFailed(repositoryId: number, refName: string) {
  await markRefFailed(repositoryId, refName);
}