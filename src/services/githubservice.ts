import type { GitHubOctokitClient } from "../config/github.js";
import { upsertRepositoryFile } from "../repositories/repositoryFile.repository";

export function parseOwnerAndRepo(
  fullName: string,
  url: string,
): { owner: string; repo: string } {
  const slashIndex = fullName.indexOf("/");
  if (slashIndex > 0 && slashIndex < fullName.length - 1) {
    return {
      owner: fullName.slice(0, slashIndex),
      repo: fullName.slice(slashIndex + 1),
    };
  }

  const urlMatch = url.match(/github\.com[/:]([^/]+)\/([^/.]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }

  throw new Error(
    `Could not determine GitHub owner and repo from full_name "${fullName}" and url "${url}"`,
  );
}

// 8.4  Fetch repository tree
export async function getRepositoryTree(
  github: GitHubOctokitClient,
  owner: string,
  repo: string,
  branch: string,
) {
  const { data: branchData } = await github.rest.repos.getBranch({
    owner,
    repo,
    branch,
  });

  const response = await github.rest.git.getTree({
    owner,
    repo,
    tree_sha: branchData.commit.commit.tree.sha,
    recursive: "true",
  });

  return response.data.tree;
}

export function filterRelevantFiles(tree: any[]) {
  const ignoredExtensions = [
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".svg",
    ".ico",
    ".mp4",
    ".mp3",
    ".zip",
    ".pdf",
  ];

  const ignoredFiles = [
    ".env",
    ".env.local",
    ".env.development",
    ".env.production",
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
  ];

  const ignoredDirectories = [
    "node_modules/",
    "dist/",
    "build/",
    ".git/",
    "coverage/",
  ];

  const ignoredSuffixes = [".pem", ".key", ".pfx", ".p12"];
  const ignoredBasenames = [
    "id_rsa",
    "id_ed25519",
    "credentials.json",
    "service-account.json",
  ];

  return tree.filter((item) => {
    if (item.type !== "blob") return false;

    const path = item.path || "";
    const normalizedPath = path.toLowerCase();
    const fileName = path.split("/").pop()?.toLowerCase() || "";
    const baseName = fileName.includes(".")
      ? fileName.split(".")[0]
      : fileName;

    const isIgnoredExtension = ignoredExtensions.some((extension) =>
      normalizedPath.endsWith(extension),
    );

    const isIgnoredFile = ignoredFiles.some(
      (file) => file.toLowerCase() === fileName,
    );

    const isEnvFile =
      fileName === ".env" || fileName.startsWith(".env.");

    const isSecretName =
      ignoredSuffixes.some((suffix) => fileName.endsWith(suffix)) ||
      ignoredBasenames.includes(baseName) ||
      fileName.startsWith("secrets.");

    const isIgnoredDirectory = ignoredDirectories.some((directory) =>
      normalizedPath.startsWith(directory),
    );

    return (
      !isIgnoredExtension &&
      !isIgnoredFile &&
      !isEnvFile &&
      !isSecretName &&
      !isIgnoredDirectory
    );
  });
}

export async function getFileContent(
  github: GitHubOctokitClient,
  owner: string,
  repo: string,
  path: string,
  branch: string,
) {
  const response = await github.rest.repos.getContent({
    owner,
    repo,
    path,
    ref: branch,
  });

  if (Array.isArray(response.data)) {
    throw new Error(`Expected a file but received a directory: ${path}`);
  }

  if (response.data.type !== "file") {
    throw new Error(`Path is not a file: ${path}`);
  }

  const fileData = response.data;
  let content: string;

  if (fileData.content != null && fileData.content !== "") {
    content = Buffer.from(fileData.content, "base64").toString("utf-8");
  } else if (fileData.size === 0) {
    // Empty files (e.g. blank .scss placeholders) omit or zero out `content`.
    content = "";
  } else if (fileData.download_url) {
    // Files larger than ~1 MB return no inline content; fetch raw bytes.
    const downloadResponse = await github.request({
      method: "GET",
      url: fileData.download_url,
      headers: { accept: "application/vnd.github.raw" },
    });
    if (typeof downloadResponse.data === "string") {
      content = downloadResponse.data;
    } else {
      content = Buffer.from(downloadResponse.data as ArrayBuffer).toString(
        "utf-8",
      );
    }
  } else {
    throw new Error(`No content returned for file: ${path}`);
  }

  return {
    path: fileData.path,
    size: fileData.size,
    sha: fileData.sha,
    content,
  };
}


function getLanguage(path: string): string | null {
    const extension = path.split(".").pop()?.toLowerCase();

    const languages: Record<string, string> = {
        js: "JavaScript",
        jsx: "JavaScript",
        ts: "TypeScript",
        tsx: "TypeScript",
        py: "Python",
        java: "Java",
        go: "Go",
        rs: "Rust",
        cpp: "C++",
        c: "C",
        cs: "C#",
        json: "JSON",
        md: "Markdown",
        sql: "SQL",
    };

    return languages[extension || ""] || null;
}

// {
//     path: "src/app.ts",
//     size: 1200,
//     sha: "abc123...",
//     content: "import express from 'express'..."
// }


export async function saveRepositoryFile(
    repositoryId: number,
    file: {
        path: string;
        size: number;
        sha: string;
    },
    refName: string,
) {
    return await upsertRepositoryFile({
        repositoryId,
        path: file.path,
        language: getLanguage(file.path),
        size: file.size,
        contentHash: file.sha,
        refName,
    });
}



// console.log("GitHub service loaded successfully.");
// // Add this at the end of githubservice.ts to test:
// (async () => {
//   try {
//     const GITHUB_REPO_ID = 940409929;
    
//     // Get the database repository ID by GitHub ID
//     const repository = await findRepositoryByGithubId(GITHUB_REPO_ID);
//     if (!repository) {
//       throw new Error(`Repository with GitHub ID ${GITHUB_REPO_ID} not found in database`);
//     }
    
//     console.log(`Found repository: ${repository.full_name} (DB ID: ${repository.id})`);
    
//     const tree = await getRepositoryTree(
//       "Akanksha-Singla",
//       "chat-application-backed",
//       "main",
//     );
//     const files = filterRelevantFiles(tree);

//     for (const file of files) {
//       const content = await getFileContent(
//         "Akanksha-Singla",
//         "chat-application-backed",
//         file.path!,
//         "main"
//       );
      
//       console.log("FILE:", content.path);
//       console.log("SIZE:", content.size);
//       console.log("SHA:", content.sha);

//       const savedFile = await saveRepositoryFile(
//         repository.id,  // Use database ID, not GitHub ID
//         {
//           path: content.path,
//           size: content.size,
//           sha: content.sha
//         }
//       );
      
//       console.log("Saved file:", savedFile.path);
//     }
//   } catch (error) {
//     console.error(error);
//   }
// })();
