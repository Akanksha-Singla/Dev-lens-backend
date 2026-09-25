import { Request, Response } from "express";
import { answerCodeQuestion } from "../services/rag.service";

export async function askQuestion(
    req: Request,
    res: Response
) {
    try {
        const { repositoryId, question } = req.body;

        if (!repositoryId || !question) {
            return res.status(400).json({
                message: "repositoryId and question are required"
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