import { Queue } from "bullmq";
import { redisConnection } from "../config/redis.js";

export const syncQueue = new Queue("repository-sync", {
  connection: redisConnection,
});

const SYNC_INTERVAL_MS =
  Number(process.env.SYNC_POLL_INTERVAL_MS) || 30 * 60 * 1000;

let syncIntervalStarted = false;

/** Enqueue periodic sync checks via the sync worker (OAuth-friendly poll). */
export function startSyncPollScheduler() {
  if (syncIntervalStarted) return;
  syncIntervalStarted = true;

  const enqueue = () => {
    void syncQueue.add("poll-repositories", {}, { jobId: `poll-${Date.now()}` });
  };

  enqueue();
  setInterval(enqueue, SYNC_INTERVAL_MS);

  console.log(
    `[devlens] Repository sync poll scheduled every ${SYNC_INTERVAL_MS / 60000} minutes`,
  );
}