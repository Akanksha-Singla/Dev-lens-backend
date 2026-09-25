export interface CodeChunk {
  chunkIndex: number;
  content: string;
  startLine: number;
  endLine: number;
}

export function chunkCode(
  content: string,
  chunkSize = 50
): CodeChunk[] {
  const lines = content.split("\n");
  const chunks: CodeChunk[] = [];

  for (let i = 0; i < lines.length; i += chunkSize) {
    const chunkLines = lines.slice(i, i + chunkSize);

    chunks.push({
      chunkIndex: chunks.length,
      content: chunkLines.join("\n"),
      startLine: i + 1,
      endLine: i + chunkLines.length,
    });
  }

  return chunks;
}