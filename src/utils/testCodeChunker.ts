import { chunkCode } from "./codeChunker";

const sampleCode = Array.from(
  { length: 120 },
  (_, index) => `console.log("Line ${index + 1}");`
).join("\n");

const chunks = chunkCode(sampleCode, 50);

console.log("Total chunks:", chunks.length);

console.log(chunks);