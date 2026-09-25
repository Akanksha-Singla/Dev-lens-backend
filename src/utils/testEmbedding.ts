import { generateEmbedding } from "../services/embedding.service";

async function testEmbedding() {
    const text = `
        function createOrder(userId, items) {
            return orderService.create(userId, items);
        }
    `;

    const embedding = await generateEmbedding(text);
    if (!embedding) {
        throw new Error("Failed to generate embedding");
    }
    console.log("Embedding generated");
    console.log("Dimensions:", embedding.length);
    console.log("First 5 values:", embedding.slice(0, 5));
}

testEmbedding().catch((error) => {
    console.error("Embedding test failed:", error);
});