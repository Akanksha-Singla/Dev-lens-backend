import { Request, Response } from "express";
import { CreateRepositoryInput } from "../models/repository.model";
import {
    createRepository,
    findRepositoryByGithubId,
    findRepositoryByRepositoryId,
    findRepositoriesByUserId,
    deleteRepositoryById
} from "../repositories/repository.repossitory";
import * as indexingJobRepository from "../repositories/indexRepository";
import { indexingQueue } from "../queues/indexing.queue";

export async function createUserRepository(req: Request, res: Response) {
    const { userId, githubRepoId, name, fullName, url, defaultBranch, createdAt, updatedAt }: CreateRepositoryInput = req.body;

    try {
        const existingRepository = await findRepositoryByGithubId(githubRepoId);
        if (existingRepository) {
            return res.status(400).json({ ResultCode: 400, ReturnMessage: "Repository with this GitHub ID already exists" });
        }

        const repository = await createRepository({ userId, githubRepoId, name, fullName, url, defaultBranch, createdAt, updatedAt });
        if (!repository) {
            return res.status(400).json({ ResultCode: 400, ReturnMessage: "Failed to create repository" });
        }
        
        const job = await indexingJobRepository.create({
            repositoryId: repository.id
        });

        await indexingQueue.add("index-repository", {
            repositoryId: repository.id,
            indexingJobId: job.id,
        });
        return res.status(201).json({ ResultCode: 201, ReturnMessage: "Repository created successfully", Responsedata: repository });
    } catch (error) {
        return res.status(500).json({ ResultCode: 500, ReturnMessage: "Failed to create repository" });
    }
}

export async function getRepositories(req: Request, res: Response) {
    const userId = Number(req.query.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ ResultCode: 400, ReturnMessage: "A valid userId is required" });
    }

    try {
        const repositories = await findRepositoriesByUserId(userId);
        return res.status(200).json({ ResultCode: 200, ReturnMessage: "Repositories fetched successfully", Responsedata: repositories });
    } catch (error) {
        return res.status(500).json({ ResultCode: 500, ReturnMessage: "Failed to fetch repositories" });
    }
}

export async function getRepositoryById(req: Request, res: Response) {
    const repositoryId = Number(req.params.id);
    const userId = Number(req.query.userId);
    if (!Number.isInteger(repositoryId) || repositoryId <= 0 || !Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ ResultCode: 400, ReturnMessage: "Valid repository id and userId are required" });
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
    const userId = Number(req.query.userId);
    if (!Number.isInteger(repositoryId) || repositoryId <= 0 || !Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ ResultCode: 400, ReturnMessage: "Valid repository id and userId are required" });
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
    const userId = Number(req.query.userId);
    if (!Number.isInteger(repositoryId) || repositoryId <= 0 || !Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ ResultCode: 400, ReturnMessage: "Valid repository id and userId are required" });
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