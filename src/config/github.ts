import { Octokit } from "@octokit/core";
import { restEndpointMethods } from "@octokit/plugin-rest-endpoint-methods";

export const GitHubOctokit = Octokit.plugin(restEndpointMethods);
export type GitHubOctokitClient = InstanceType<typeof GitHubOctokit>;

export function createUserOctokit(accessToken: string): GitHubOctokitClient {
  return new GitHubOctokit({ auth: accessToken });
}

/** Optional dev/scripts fallback when no user token is available */
export const octokit = new GitHubOctokit({
  auth: process.env.GITHUB_TOKEN,
});