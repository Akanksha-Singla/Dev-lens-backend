import { createUserOctokit } from "../config/github.js";
import { assertOAuthConfigured } from "../config/oauth.js";
import { decryptToken } from "../utils/tokenCrypto.js";
import * as userRepository from "../repositories/user.repository.js";

const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token";
const OAUTH_SCOPES = ["read:user", "repo"].join(" ");

export function buildGitHubAuthorizeUrl(state: string): string {
  assertOAuthConfigured();
  const clientId = process.env.GITHUB_CLIENT_ID!.trim();
  const redirectUri = process.env.GITHUB_OAUTH_CALLBACK_URL!.trim();

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: OAUTH_SCOPES,
    state,
  });

  return `${GITHUB_AUTHORIZE_URL}?${params.toString()}`;
}

interface OAuthTokenResponse {
  access_token: string;
  scope: string;
  token_type: string;
}

export async function exchangeCodeForToken(code: string): Promise<OAuthTokenResponse> {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("GitHub OAuth is not configured");
  }

  const response = await fetch(GITHUB_TOKEN_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to exchange GitHub OAuth code");
  }

  const data = (await response.json()) as OAuthTokenResponse & { error?: string };
  if (!data.access_token) {
    throw new Error(data.error || "GitHub did not return an access token");
  }

  return data;
}

export async function fetchGitHubProfile(accessToken: string) {
  const client = createUserOctokit(accessToken);
  const { data } = await client.rest.users.getAuthenticated();
  return data;
}

export async function getOctokitForUser(userId: number) {
  const accessToken = await userRepository.getDecryptedGithubToken(userId);
  if (!accessToken) {
    throw new Error("GitHub is not connected for this user");
  }
  return createUserOctokit(accessToken);
}