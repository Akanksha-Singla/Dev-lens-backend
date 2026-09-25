import { gemini } from "../config/gemini";

export async function generateAnswer(
    question: string,
    context: string
) {
    const prompt = `
You are DevLens, an AI codebase intelligence assistant.

Answer the user's question using ONLY the provided code context.

If the answer cannot be determined from the provided context, say:
"I could not determine the answer from the indexed code."

Do not invent files, functions, APIs, or behavior.

User question:
${question}

Code context:
${context}

Provide a clear and concise answer.
`;

    const response = await gemini.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: prompt,
    });

    return response.text;
}