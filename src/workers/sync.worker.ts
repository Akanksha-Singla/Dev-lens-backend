import "dotenv/config";
import { Worker } from "bullmq";
import { redisConnection } from "../config/redis";
import { runSyncPollForAllRepositories } from "../services/sync.service.js";

const worker = new Worker(
  "repository-sync",
  async (job) => {
    console.log("Sync poll job:", job.name, job.id);
  return runSyncPollForAllRepositories();
  },
  { connection: redisConnection },
);

worker.on("failed", (job, err) => {
  console.error("Sync worker failed", job?.id, err);
});

console.log("Repository sync worker started");