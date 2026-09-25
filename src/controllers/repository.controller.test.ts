import { beforeEach, describe, expect, it, vi } from "vitest";
import * as repositoryController from "./repository.controller";
import * as indexingJobRepository from "../repositories/indexRepository";
import { indexingQueue } from "../queues/indexing.queue";

describe("indexRepository controller", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("enqueues a BullMQ job when a repository starts indexing", async () => {
    const startSpy = vi.spyOn(indexingJobRepository, "start").mockResolvedValue({
      type: "created",
      job: {
        id: 42,
        job_id: "job-uuid",
        status: "queued",
      },
    } as any);

    const addSpy = vi.spyOn(indexingQueue, "add").mockResolvedValue({
      id: "bull-job-id",
      name: "index-repository",
    } as any);

    const req = {
      params: { id: "9" },
      query: { userId: "4" },
    } as any;

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as any;

    await repositoryController.indexRepository(req, res);

    expect(startSpy).toHaveBeenCalledWith(9, 4);
    expect(addSpy).toHaveBeenCalledWith("index-repository", {
      repositoryId: 9,
      indexingJobId: 42,
    });
    expect(res.status).toHaveBeenCalledWith(202);
  });
});
