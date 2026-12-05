import "dotenv/config";
import { Worker } from "bullmq";
import { redisConnection } from "../config/redis";
import { markJobProcessing, updateFilesProcessed, markJobCompleted, markJobFailed } from "../repositories/indexRepository";
import { findRepositoryByRepositoryId, markRepositoryIndexed, markRepositoryFailed } from "../repositories/repository.repossitory";
import { getRepositoryTree, getFileContent, filterRelevantFiles, saveRepositoryFile, parseOwnerAndRepo } from "../services/githubservice";
import { getOctokitForUser } from "../services/githubAuth.service";
import { chunkCode } from "../utils/codeChunker";
import { saveCodeChunks } from "../services/codeChunk.service";
import { generateAndSaveChunkEmbedding } from "../services/embedding.service";

const worker = new Worker(
    "repository-indexing",
    async (job) => {
        const repositoryId = job.data.repositoryId;
        const indexingJobId = job.data.indexingJobId;

        console.log("Processing job:", job.id);
        console.log("Repository ID:", repositoryId);
        console.log("Indexing Job ID:", indexingJobId);

        try {
            // 1. Get repository
            const repository = await findRepositoryByRepositoryId(repositoryId);

            if (!repository) {
                throw new Error(`Repository with ID ${repositoryId} not found`);
            }

            console.log(
                `Found repository: ${repository.name} (DB ID: ${repository.id})`
            );

            // 2. Get GitHub owner and repository name
            const { owner, repo } = parseOwnerAndRepo(
                repository.full_name,
                repository.url,
            );

            const github = await getOctokitForUser(repository.user_id);

            // 3. Fetch repository tree
            const tree = await getRepositoryTree(
                github,
                owner,
                repo,
                repository.default_branch,
            );

            // 4. Filter relevant files
            const files = filterRelevantFiles(tree);

            console.log(`Found ${files.length} relevant files`);

            // 5. Mark indexing job as processing
            const processingJob = await markJobProcessing(
                indexingJobId,
                files.length
            );

            if (!processingJob) {
                throw new Error(
                    `Failed to mark indexing job ${indexingJobId} as processing`
                );
            }

            let filesProcessed = 0;

            // 6. Process files
            for (const file of files) {
                const content = await getFileContent(
                    github,
                    owner,
                    repo,
                    file.path!,
                    repository.default_branch
                );
        
                // 7. Save/update repository file
                const savedFile = await saveRepositoryFile(repositoryId, {
                    path: content.path,
                    size: content.size,
                    sha: content.sha,
                });

                    //process chunks
                const chunks = chunkCode(content.content, 50);
                console.log(`File: ${content.path} | Chunks: ${chunks.length}`);

                    console.log(chunks);
                //saved chunks
                const savedChunks = await saveCodeChunks(repositoryId, savedFile.id, chunks);
                    for (const chunk of savedChunks) {
                        console.log(
                            `Generating embedding for chunk ${chunk.id} (${content.path})`
                        );

                        await generateAndSaveChunkEmbedding(
                            chunk.id,
                            chunk.content
                        );
                    }
                filesProcessed++;
                console.log(`Saved file: ${savedFile.path}`);

                // 8. Update progress
                const updateResult = await updateFilesProcessed(
                    indexingJobId,
                    filesProcessed
                );

                if (!updateResult) {
                    throw new Error(
                        `Failed to update progress for indexing job ${indexingJobId}`
                    );
                }
            }
            
            // 9. Mark indexing job completed
            const completedJob = await markJobCompleted(
                indexingJobId,
                filesProcessed
            );

            if (!completedJob) {
                throw new Error(
                    `Failed to mark indexing job ${indexingJobId} as completed`
                );
            }

            // 10. Mark repository indexed
            const indexedRepo = await markRepositoryIndexed(repositoryId);

            if (!indexedRepo) {
                throw new Error(`Failed to mark repository ${repositoryId} as indexed`);
            }

            console.log(
                `Indexing completed. Files processed: ${filesProcessed}`
            );

            return {
                success: true,
                repositoryId,
                filesProcessed,
            };
        } catch (error) {
            console.error("Repository indexing failed:", error);

            const errorMessage =
                error instanceof Error ? error.message : "Unknown indexing error";

            // 11. Mark indexing job failed
            const failedJob = await markJobFailed(indexingJobId, errorMessage);

            if (!failedJob) {
                console.warn(
                    `Could not mark indexing job ${indexingJobId} as failed`
                );
            }

            // 12. Mark repository failed
            const failedRepo = await markRepositoryFailed(repositoryId);

            if (!failedRepo) {
                console.warn(
                    `Could not mark repository ${repositoryId} as failed`
                );
            }

            // Re-throw so BullMQ knows the job failed
            throw error;
        }
    },
    {
        connection: redisConnection,
    }
);

// Event handlers
worker.on("completed", (job) => {
    console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, error) => {
    console.error(`Job ${job?.id} failed`, error);
});
