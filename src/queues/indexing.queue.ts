import { Queue } from "bullmq";
import { redisConnection } from "../config/redis";

export const indexingQueue = new Queue("repository-indexing", {
    connection: redisConnection,
});