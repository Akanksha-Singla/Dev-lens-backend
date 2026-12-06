import { indexingQueue } from "../queues/indexing.queue.js";
import * as indexingJobRepository from "../repositories/indexRepository.js";
import {
  findSyncEnabledRepositories,
  updateRepositorySyncCheck,
  updateStatus,
} from "../repositories/repository.repossitory.js";
import { getOctokitForUser } from "./githubAuth.service.js";
import { getBranchHeadSha } from "./githubRef.service.js";
import { parseOwnerAndRepo } from "./githubservice.js";

export async function checkRepositorySync(repositoryId: number) {
  const repos = await findSyncEnabledRepositories();
  const repository = repos.find((r) => Number(r.id) === Number(repositoryId));
  if (!repository) return { enqueued: false, reason: "not_found_or_disabled" };

  const github = await getOctokitForUser(repository.user_id);
  const { owner, repo } = parseOwnerAndRepo(repository.full_name, repository.url);
  const remoteHead = await getBranchHeadSha(
    github,
    owner,
    repo,
    repository.default_branch,
  );

  const indexed = repository.indexed_commit_sha ?? null;
  const stale = !indexed || indexed !== remoteHead;
  await updateRepositorySyncCheck(repository.id, { indexStale: stale });

  if (!stale || repository.status === "indexing") {
    return { enqueued: false, stale, remoteHead, indexed };
  }

  const job = await indexingJobRepository.createIncremental({
    repositoryId: repository.id,
    baseSha: indexed!,
    headSha: remoteHead,
    refName: repository.default_branch,
  });

  await updateStatus(repository.id, "indexing");

  await indexingQueue.add("incremental-index", {
    repositoryId: repository.id,
    indexingJobId: job.id,
    baseSha: indexed,
    headSha: remoteHead,
    refName: repository.default_branch,
  });

  return { enqueued: true, stale, remoteHead, indexed, jobId: job.job_id };
}

export async function runSyncPollForAllRepositories() {
  const repositories = await findSyncEnabledRepositories();
  let enqueued = 0;

  for (const repository of repositories) {
    try {
      const result = await checkRepositorySync(Number(repository.id));
      if (result.enqueued) enqueued++;
    } catch (error) {
      console.error(`Sync check failed for repo ${repository.id}:`, error);
    }
  }

  return { checked: repositories.length, enqueued };
}