import { Request, Response } from "express";
import { answerCodeQuestion } from "../services/rag.service";
import { answerWorkspaceQuestion } from "../services/workspaceAsk.service";
import { findRepositoryByRepositoryId } from "../repositories/repository.repossitory";

export async function askQuestion(
    req: Request,
    res: Response
) {
    try {
        const { repositoryId, workspaceId, ref, question } = req.body;
        const userId = req.user!.id;

        if (!question || typeof question !== "string") {
            return res.status(400).json({
                message: "question is required",
            });
        }

        if (repositoryId && workspaceId) {
            return res.status(400).json({
                message: "Provide either repositoryId or workspaceId, not both",
            });
        }

        if (workspaceId) {
            const result = await answerWorkspaceQuestion(
                userId,
                Number(workspaceId),
                question,
            );
            return res.status(200).json(result);
        }

        if (!repositoryId) {
            return res.status(400).json({
                message: "repositoryId or workspaceId is required",
            });
        }

        const repository = await findRepositoryByRepositoryId(
            Number(repositoryId),
            userId,
        );
        if (!repository) {
            return res.status(404).json({
                message: "Repository not found",
            });
        }

        const refName =
            typeof ref === "string" && ref.trim()
                ? ref.trim()
                : repository.default_branch;

        const result = await answerCodeQuestion(
            Number(repositoryId),
            question,
            refName,
        );

        return res.status(200).json(result);

    } catch (error) {
        console.error("Ask question failed:", error);

        return res.status(500).json({
            message: "Failed to answer question"
        });
    }
}