import { Request, Response } from "express";
import {
    createRepository,
    findRepositoryByRepositoryId,
    findRepositoryByUserAndGithubId,
    findRepositoriesByUserId,
    deleteRepositoryById
} from "../repositories/repository.repossitory";
import * as indexingJobRepository from "../repositories/indexRepository";
import { indexingQueue } from "../queues/indexing.queue";
import { getOctokitForUser } from "../services/githubAuth.service";

async function enqueueInitialIndex(repositoryId: number, refName?: string) {
    const job = await indexingJobRepository.create({
        repositoryId,
        jobType: "full",
        refName,
    });
    await indexingQueue.add("index-repository", {
        repositoryId,
        indexingJobId: job.id,
        refName,
    });
}

function githubApiErrorStatus(error: unknown): number {
    const status = (error as { status?: number })?.status;
    if (status === 403) return 403;
    if (status === 404) return 422;
    if (status === 429) return 429;
    return 500;
}

export async function createUserRepository(_req: Request, res: Response) {
    return res.status(410).json({
        ResultCode: 410,
        ReturnMessage: "Use POST /api/repositories/connect with { githubRepoId } instead",
    });
}

export async function connectRepository(req: Request, res: Response) {
    const userId = req.user!.id;
    const githubRepoId = Number(req.body.githubRepoId);

    if (!Number.isSafeInteger(githubRepoId) || githubRepoId <= 0) {
        return res.status(400).json({
            ResultCode: 400,
            ReturnMessage: "A valid githubRepoId is required",
        });
    }

    try {
        const existing = await findRepositoryByUserAndGithubId(userId, githubRepoId);
        if (existing) {
            return res.status(409).json({
                ResultCode: 409,
                ReturnMessage: "This repository is already connected to your workspace",
            });
        }

        const octokit = await getOctokitForUser(userId);
        const { data: repo } = await octokit.request("GET /repositories/{repository_id}", {
            repository_id: githubRepoId,
        });

        const repository = await createRepository({
            userId,
            githubRepoId: repo.id,
            name: repo.name,
            fullName: repo.full_name,
            url: repo.html_url,
            defaultBranch: repo.default_branch,
            isPrivate: repo.private,
        });

        if (!repository) {
            return res.status(500).json({
                ResultCode: 500,
                ReturnMessage: "Failed to connect repository",
            });
        }

        await enqueueInitialIndex(repository.id, repo.default_branch);

        return res.status(201).json({
            ResultCode: 201,
            ReturnMessage: "Repository connected successfully",
            Responsedata: repository,
        });
    } catch (error) {
        console.error("connectRepository failed:", error);
        const status = githubApiErrorStatus(error);
        const defaultMessage =
            status === 422
                ? "GitHub repository not found or not accessible with your account"
                : status === 429
                  ? "GitHub rate limit exceeded. Try again shortly."
                  : status === 403
                    ? "GitHub denied access to this repository"
                    : "Failed to connect repository";

        return res.status(status).json({
            ResultCode: status,
            ReturnMessage: defaultMessage,
        });
    }
}

export async function getRepositories(req: Request, res: Response) {
    const userId = req.user!.id;

    try {
        const repositories = await findRepositoriesByUserId(userId);
        return res.status(200).json({ ResultCode: 200, ReturnMessage: "Repositories fetched successfully", Responsedata: repositories });
    } catch (error) {
        return res.status(500).json({ ResultCode: 500, ReturnMessage: "Failed to fetch repositories" });
    }
}

export async function getRepositoryById(req: Request, res: Response) {
    const repositoryId = Number(req.params.id);
    const userId = req.user!.id;
    if (!Number.isInteger(repositoryId) || repositoryId <= 0) {
        return res.status(400).json({ ResultCode: 400, ReturnMessage: "A valid repository id is required" });
    }

    try {
        const repository = await findRepositoryByRepositoryId(repositoryId, userId);
        if (!repository) {
            return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
        }

        return res.status(200).json({ ResultCode: 200, ReturnMessage: "Repository fetched successfully", Responsedata: repository });
    } catch (error) {
        return res.status(500).json({ ResultCode: 500, ReturnMessage: "Failed to fetch repository" });
    }
}

export async function deleteUserRepositoryById(req: Request, res: Response) {
    const repositoryId = Number(req.params.id);
    const userId = req.user!.id;
    if (!Number.isInteger(repositoryId) || repositoryId <= 0) {
        return res.status(400).json({ ResultCode: 400, ReturnMessage: "A valid repository id is required" });
    }

    try {
        const isDeleted = await deleteRepositoryById(repositoryId, userId);
        if (!isDeleted) {
            return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
        }

        return res.status(200).json({ ResultCode: 200, ReturnMessage: "Repository deleted successfully", Responsedata: { repositoryId } });
    } catch (error) {
        return res.status(500).json({ ResultCode: 500, ReturnMessage: "Failed to delete repository" });
    }
}

export async function indexRepository(req: Request, res: Response) {
    const repositoryId = Number(req.params.id);
    const userId = req.user!.id;
    if (!Number.isInteger(repositoryId) || repositoryId <= 0) {
        return res.status(400).json({ ResultCode: 400, ReturnMessage: "A valid repository id is required" });
    }

    try {
        const result = await indexingJobRepository.start(repositoryId, userId);
        if (result.type === "not_found") {
            return res.status(404).json({ ResultCode: 404, ReturnMessage: "Repository not found" });
        }

        if (result.type === "already_indexing") {
            return res.status(409).json({ ResultCode: 409, ReturnMessage: "Repository is already being indexed" });
        }

        await indexingQueue.add("index-repository", {
            repositoryId,
            indexingJobId: result.job.id,
        });

        return res.status(202).json({
            ResultCode: 202,
            ReturnMessage: "Indexing job created successfully",
            Responsedata: { repositoryId, jobId: result.job.job_id, status: result.job.status }
        });
    } catch (error) {
        console.error("Error creating indexing job:", error);
        return res.status(500).json({ ResultCode: 500, ReturnMessage: "Failed to create indexing job" });
    }
}

export async function getIndexingStatus(req: Request, res: Response) {
    const repositoryId = Number(req.params.id);
    const userId = req.user!.id;
    if (!Number.isInteger(repositoryId) || repositoryId <= 0) {
        return res.status(400).json({ ResultCode: 400, ReturnMessage: "A valid repository id is required" });
    }

    try {
        const job = await indexingJobRepository.findLatestForRepository(repositoryId, userId);
        if (!job) {
            return res.status(404).json({ ResultCode: 404, ReturnMessage: "Indexing job not found" });
        }

        return res.status(200).json({ ResultCode: 200, ReturnMessage: "Indexing status fetched successfully", Responsedata: job });
    } catch (error) {
        return res.status(500).json({ ResultCode: 500, ReturnMessage: "Failed to fetch indexing status" });
    }
}
// import { Request, Response } from "express";
// import { CreateRepositoryInput } from "../models/repository.model";
// import { createRepository, findRepositoryByGithubId, deleteRepositoryByGithubId, updateStatus } from "../repositories/repository.repossitory";
// import * as indexingJobRepository from "../repositories/indexRepository";

// export async function createUserRepository(req: Request, res: Response) {
//     const { userId, githubRepoId, name, fullName, url, defaultBranch, createdAt, updatedAt }: CreateRepositoryInput = req.body;

//     try {

//         const existingRepository = await findRepositoryByGithubId(githubRepoId);
//         if (existingRepository) {
//             return res.status(400).json({
//                 ResultCode: 400,
//                 ReturnMessage: "Repository with this GitHub ID already exists"
//             })
//         }

//         const repository = await createRepository({
//             userId,
//             githubRepoId,
//             name,
//             fullName,
//             url,
//             defaultBranch,
//             createdAt,
//             updatedAt
//         });

//         if (!repository) {
//             return res.status(400).json({
//                 ResultCode: 400,
//                 ReturnMessage: "Failed to create repository"
//             });
//         }
//         res.status(201).json({
//             ResultCode: 201,
//             ReturnMessage: "Repository created successfully",
//             Responsedata: repository
//         });
//     } catch (error) {
//         res.status(500).json({ ResultCode: 500,
//              ReturnMessage: "Failed to create repository"
//               });
//     }
// }


// export async function getRepositoryByGithubId(req: Request, res: Response) {
//     const { githubRepoId } = req.params;

//     try {
//         const repository = await findRepositoryByGithubId(Number(githubRepoId));
//         if (!repository) {
//             return res.status(404).json({
//                 ResultCode: 404,
//                 ReturnMessage: "Repository not found"
//             });
//         }
//         res.status(200).json({
//             ResultCode: 200,
//             ReturnMessage: "Repository fetched successfully",
//             Responsedata: repository
//         });
//     } catch (error) {
//         res.status(500).json({
//             ResultCode: 500,
//             ReturnMessage: "Failed to fetch repository"
//         });
//     }
// }

// export async function deleteUserRepositoryByGithubId(req: Request, res: Response) {
//     const { githubRepoId } = req.params;

//     try {
//         const repository = await findRepositoryByGithubId(Number(githubRepoId));
//         if (!repository) {
//             return res.status(404).json({
//                 ResultCode: 404,
//                 ReturnMessage: "Repository not found"
//             });
//         }

//         // Assuming you have a delete function in your repository
//         const isDeleted = await deleteRepositoryByGithubId(Number(githubRepoId));
        
//         if (!isDeleted) {
//             return res.status(500).json({
//                 ResultCode: 500,
//                 ReturnMessage: "Failed to delete repository"
//             });
//         }
//         res.status(200).json({
//             ResultCode: 200,
//             ReturnMessage: "Repository deleted successfully"
//         });
//     } catch (error) {
//         res.status(500).json({
//             ResultCode: 500,
//             ReturnMessage: "Failed to delete repository"
//         });
//     }
// }


// export async function indexRepository(req: Request, res: Response) {
// try{
//        const repositoryId = Number(req.params.id);
//        const userId = Number(req.query.userId); // temporary until auth

//     // 1. Check repository belongs to user
//     const repository = await findRepositoryByRepositoryId(
//         repositoryId,
//         userId
//     );

//     if (!repository) {
//       res.status(404).json({
//         ResultCode: 404,
//         ReturnMessage: "Repository not found"
//             });
//             return;
//         }

//     // 2. Don't allow indexing while already indexing
//     if ( repository && repository.status && repository.status === "indexing") {
//      return  res.status(400).json({
//         ResultCode: 400,
//         ReturnMessage: "Repository is already being indexed"
//             });
            
//     }

//     // 3. Create indexing job
//     const job = await indexingJobRepository.create({
//         repositoryId: repository.id
//     });

//     // 4. Update repository status
//    const isStatusUpdated = await updateStatus(repository.id, "indexing");

//    if(!isStatusUpdated){
//     return res.status(500).json({
//         ResultCode: 500,
//         ReturnMessage: "Failed to update repository status"
//     });
//    }
    
//     let Responsedata = {
//         repositoryId,
//         jobId: job.job_id,
//         status: job.status
//     };

//     return res.status(200).json({
//         ResultCode: 200,
//         ReturnMessage: "Indexing job created successfully",
//         Responsedata
//     });
// }
// catch (error) { 
//     console.error('Error creating indexing job:', error);
//     return res.status(500).json({
//         ResultCode: 500,
//         ReturnMessage: "Failed to create indexing job"
//     });
// }
  
// }