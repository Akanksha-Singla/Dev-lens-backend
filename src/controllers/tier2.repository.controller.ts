import type { Request, Response } from "express";
import { findRepositoryByRepositoryId, setRepositorySyncEnabled } from "../repositories/repository.repossitory.js";
import { getOctokitForUser } from "../services/githubAuth.service.js";
import { getBranchHeadSha } from "../services/githubRef.service.js";
import { parseOwnerAndRepo } from "../services/githubservice.js";
import { checkRepositorySync } from "../services/sync.service.js";
import * as indexingJobRepository from "../repositories/indexRepository.js";
import { indexingQueue } from "../queues/indexing.queue.js";
import { listRefs, upsertRepositoryRef } from "../repositories/repositoryRef.repository.js";
import { listPrompts, clearAndReseed } from "../repositories/onboarding.repository.js";
import { findImpact } from "../repositories/codeEdge.repository.js";
import { searchCode } from "../services/codeSearch.service.js";

export async function patchSyncSettings(req: Request, res: Response) {
  const repositoryId = Number(req.params.id);
  const userId = req.user!.id;
  const syncEnabled = Boolean(req.body.syncEnabled);

  const ok = await setRepositorySyncEnabled(repositoryId, userId, syncEnabled);
  if (!ok) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
  }
  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "Sync settings updated",
    Responsedata: { repositoryId, syncEnabled },
  });
}

export async function getSyncStatus(req: Request, res: Response) {
  const repositoryId = Number(req.params.id);
  const userId = req.user!.id;
  const repository = await findRepositoryByRepositoryId(repositoryId, userId);
  if (!repository) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
  }

  let remoteHeadSha: string | null = null;
  try {
    const github = await getOctokitForUser(userId);
    const { owner, repo } = parseOwnerAndRepo(repository.full_name, repository.url);
    remoteHeadSha = await getBranchHeadSha(
      github,
      owner,
      repo,
      repository.default_branch,
    );
  } catch {
    remoteHeadSha = null;
  }

  const indexedCommitSha = repository.indexed_commit_sha ?? null;
  const indexStale =
    repository.index_stale ||
    (!!remoteHeadSha && indexedCommitSha !== remoteHeadSha);

  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "OK",
    Responsedata: {
      indexedCommitSha,
      remoteHeadSha,
      indexStale,
      syncEnabled: repository.sync_enabled !== false,
      lastSyncCheckAt: repository.last_sync_check_at,
    },
  });
}

export async function triggerSyncNow(req: Request, res: Response) {
  const repositoryId = Number(req.params.id);
  const userId = req.user!.id;
  const repository = await findRepositoryByRepositoryId(repositoryId, userId);
  if (!repository) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
  }

  const result = await checkRepositorySync(repositoryId);
  return res.status(result.enqueued ? 202 : 200).json({
    ResultCode: result.enqueued ? 202 : 200,
    ReturnMessage: result.enqueued ? "Incremental sync enqueued" : "Already up to date",
    Responsedata: result,
  });
}

export async function indexRef(req: Request, res: Response) {
  const repositoryId = Number(req.params.id);
  const userId = req.user!.id;
  const ref = typeof req.body.ref === "string" ? req.body.ref.trim() : "";
  if (!ref) {
    return res.status(400).json({ ResultCode: 400, ReturnMessage: "ref is required" });
  }

  const repository = await findRepositoryByRepositoryId(repositoryId, userId);
  if (!repository) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
  }

  if (repository.status === "indexing") {
    return res.status(409).json({ ResultCode: 409, ReturnMessage: "Repository is already being indexed" });
  }

  const startResult = await indexingJobRepository.start(repositoryId, userId);
  if (startResult.type === "already_indexing") {
    return res.status(409).json({ ResultCode: 409, ReturnMessage: "Repository is already being indexed" });
  }
  if (startResult.type === "not_found") {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
  }

  await upsertRepositoryRef({
    repositoryId,
    refName: ref,
    status: "indexing",
  });

  await indexingQueue.add("index-repository", {
    repositoryId,
    indexingJobId: startResult.job.id,
    refName: ref,
  });

  return res.status(202).json({
    ResultCode: 202,
    ReturnMessage: "Ref indexing started",
    Responsedata: { repositoryId, ref, jobId: startResult.job.job_id },
  });
}

export async function getRefs(req: Request, res: Response) {
  const repositoryId = Number(req.params.id);
  const userId = req.user!.id;
  const repository = await findRepositoryByRepositoryId(repositoryId, userId);
  if (!repository) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
  }
  const refs = await listRefs(repositoryId);
  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "OK",
    Responsedata: refs,
  });
}

export async function getOnboarding(req: Request, res: Response) {
  const repositoryId = Number(req.params.id);
  const userId = req.user!.id;
  const repository = await findRepositoryByRepositoryId(repositoryId, userId);
  if (!repository) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
  }
  const prompts = await listPrompts(repositoryId);
  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "OK",
    Responsedata: { prompts },
  });
}

export async function regenerateOnboarding(req: Request, res: Response) {
  const repositoryId = Number(req.params.id);
  const userId = req.user!.id;
  const repository = await findRepositoryByRepositoryId(repositoryId, userId);
  if (!repository) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
  }
  await clearAndReseed(repositoryId);
  const prompts = await listPrompts(repositoryId);
  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "Onboarding prompts refreshed",
    Responsedata: { prompts },
  });
}

export async function getImpact(req: Request, res: Response) {
  const repositoryId = Number(req.params.id);
  const userId = req.user!.id;
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!q) {
    return res.status(400).json({ ResultCode: 400, ReturnMessage: "Query parameter q is required" });
  }

  const repository = await findRepositoryByRepositoryId(repositoryId, userId);
  if (!repository) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
  }

  const refName =
    typeof req.query.ref === "string" ? req.query.ref : repository.default_branch;
  const { incoming, outgoing } = await findImpact(repositoryId, refName, q);
  let relatedChunks: Awaited<ReturnType<typeof searchCode>> = [];
  try {
    relatedChunks = await searchCode(repositoryId, q, 3, refName);
  } catch {
    relatedChunks = [];
  }

  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "OK",
    Responsedata: { incoming, outgoing, relatedChunks },
  });
}