import "dotenv/config";
import { Worker } from "bullmq";
import { redisConnection } from "../config/redis";
import {
  markJobProcessing,
  updateFilesProcessed,
  markJobCompleted,
  markJobFailed,
  create as createIndexingJobRecord,
} from "../repositories/indexRepository";
import {
  findRepositoryByRepositoryId,
  markRepositoryIndexed,
  markRepositoryFailed,
} from "../repositories/repository.repossitory";
import { getOctokitForUser } from "../services/githubAuth.service";
import {
  runFullIndex,
  runIncrementalIndex,
  markRefIndexFailed,
} from "../services/indexingPipeline.service";

const worker = new Worker(
  "repository-indexing",
  async (job) => {
    const repositoryId = job.data.repositoryId;
    const indexingJobId = job.data.indexingJobId;
    const refName: string =
      job.data.refName ?? job.data.ref ?? undefined;

    console.log("Processing job:", job.name, job.id);

    try {
      const repository = await findRepositoryByRepositoryId(repositoryId);
      if (!repository) {
        throw new Error(`Repository with ID ${repositoryId} not found`);
      }

      const branch = refName || repository.default_branch;
      const github = await getOctokitForUser(repository.user_id);

      if (job.name === "incremental-index") {
        const baseSha = job.data.baseSha as string;
        const headSha = job.data.headSha as string;
        if (!baseSha || !headSha) {
          throw new Error("incremental-index requires baseSha and headSha");
        }

        await markJobProcessing(indexingJobId, 0);
        const filesProcessed = await runIncrementalIndex(
          github,
          repository,
          branch,
          baseSha,
          headSha,
          async (done, total) => {
            if (total > 0) await markJobProcessing(indexingJobId, total);
            await updateFilesProcessed(indexingJobId, done);
          },
        );

        await markJobCompleted(indexingJobId, filesProcessed);
        await markRepositoryIndexed(repositoryId, headSha);
        return { success: true, repositoryId, filesProcessed, mode: "incremental" };
      }

      const treePlaceholder = 0;
      await markJobProcessing(indexingJobId, treePlaceholder);

      const { filesProcessed, commitSha } = await runFullIndex(
        github,
        repository,
        branch,
        async (done, total) => {
          if (done === 1 || total !== treePlaceholder) {
            await markJobProcessing(indexingJobId, total);
          }
          await updateFilesProcessed(indexingJobId, done);
        },
      );

      await markJobCompleted(indexingJobId, filesProcessed);
      await markRepositoryIndexed(repositoryId, commitSha);

      return { success: true, repositoryId, filesProcessed, mode: "full" };
    } catch (error) {
      console.error("Repository indexing failed:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown indexing error";
      const repoAfterFail = await findRepositoryByRepositoryId(repositoryId);
      const branch =
        refName ||
        (repoAfterFail ? repoAfterFail.default_branch : undefined) ||
        "main";

      await markJobFailed(indexingJobId, errorMessage);
      await markRepositoryFailed(repositoryId);
      await markRefIndexFailed(repositoryId, branch);
      throw error;
    }
  },
  { connection: redisConnection },
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, error) => {
  console.error(`Job ${job?.id} failed`, error);
});

export { createIndexingJobRecord };