import type { GitHubOctokitClient } from "../config/github.js";

export async function getBranchHeadSha(
  github: GitHubOctokitClient,
  owner: string,
  repo: string,
  branch: string,
): Promise<string> {
  const { data } = await github.rest.repos.getBranch({ owner, repo, branch });
  return data.commit.sha;
}

export async function resolveRefSha(
  github: GitHubOctokitClient,
  owner: string,
  repo: string,
  ref: string,
): Promise<string> {
  const { data } = await github.rest.repos.getCommit({
    owner,
    repo,
    ref,
  });
  return data.sha;
}