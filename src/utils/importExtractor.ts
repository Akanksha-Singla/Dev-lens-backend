/** Lightweight import/require extraction for JS/TS files. */

const IMPORT_PATTERNS = [
  /import\s+[^'"]*['"]([^'"]+)['"]/g,
  /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

export function extractImportPaths(source: string): string[] {
  const paths = new Set<string>();

  for (const pattern of IMPORT_PATTERNS) {
    const re = new RegExp(pattern.source, pattern.flags);
    let match: RegExpExecArray | null;
    while ((match = re.exec(source)) !== null) {
      const target = match[1]?.trim();
      if (target && (target.startsWith(".") || target.startsWith("/"))) {
        paths.add(target);
      }
    }
  }

  return [...paths];
}