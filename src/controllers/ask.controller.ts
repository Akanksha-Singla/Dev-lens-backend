import { Request, Response } from "express";
import { answerCodeQuestion } from "../services/rag.service";
import { findRepositoryByRepositoryId } from "../repositories/repository.repossitory";

export async function askQuestion(
    req: Request,
    res: Response
) {
    try {
        const { repositoryId, question } = req.body;
        const userId = req.user!.id;

        if (!repositoryId || !question) {
            return res.status(400).json({
                message: "repositoryId and question are required"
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

        const result = await answerCodeQuestion(
            Number(repositoryId),
            question
        );

        return res.status(200).json(result);

    } catch (error) {
        console.error("Ask question failed:", error);

        return res.status(500).json({
            message: "Failed to answer question"
        });
    }
}