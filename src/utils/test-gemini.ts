// import "dotenv/config";
// import { generateAnswer } from "./services/gemini.service";

// async function test() {
//   const answer = await generateAnswer(
//     "Explain what a REST API is in one simple sentence."
//   );

//   console.log(answer);
// }

// test();
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";


const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

async function test() {
  const response = await ai.models.embedContent({
    model: "gemini-embedding-001",
    contents: "This is a test code chunk from DevLens.",
  });

  console.log(response.embeddings?.[0]?.values?.length);
}

test();