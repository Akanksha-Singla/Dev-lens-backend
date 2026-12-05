import type { Request, Response } from "express";
import * as userRepository from "../repositories/user.repository.js";
import {
  buildGitHubAuthorizeUrl,
  exchangeCodeForToken,
  fetchGitHubProfile,
} from "../services/githubAuth.service.js";
import { encryptToken } from "../utils/tokenCrypto.js";
import {
  clearSessionCookieOptions,
  createOAuthState,
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  sessionCookieOptions,
  signSession,
} from "../utils/session.js";
export function redirectToGitHub(req: Request, res: Response) {
  try {
    const state = createOAuthState();
    res.cookie(OAUTH_STATE_COOKIE, state, {
      ...sessionCookieOptions(),
      maxAge: 10 * 60 * 1000,
    });
    const url = buildGitHubAuthorizeUrl(state);
    return res.redirect(url);
  } catch (error) {
    console.error("GitHub OAuth redirect failed:", error);
    const detail =
      error instanceof Error ? error.message : "GitHub OAuth is not configured";
    return res.status(500).json({
      ResultCode: 500,
      ReturnMessage: detail,
    });
  }
}

export async function handleGitHubCallback(req: Request, res: Response) {
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const loginErrorUrl = `${frontendUrl}/login?error=auth_failed`;

  try {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const savedState = req.cookies?.[OAUTH_STATE_COOKIE];

    res.clearCookie(OAUTH_STATE_COOKIE, clearSessionCookieOptions());

    if (!code || !state || !savedState || state !== savedState) {
      return res.redirect(loginErrorUrl);
    }

    const tokenResponse = await exchangeCodeForToken(code);
    const profile = await fetchGitHubProfile(tokenResponse.access_token);

    const user = await userRepository.upsertOAuthUser({
      githubId: Number(profile.id),
      githubUsername: profile.login,
      email: profile.email ?? undefined,
      avatarUrl: profile.avatar_url,
      encryptedAccessToken: encryptToken(tokenResponse.access_token),
      tokenScope: tokenResponse.scope,
    });

    const sessionToken = signSession({ userId: Number(user.id) });
    res.cookie(SESSION_COOKIE, sessionToken, sessionCookieOptions());

    return res.redirect(`${frontendUrl}/dashboard`);
  } catch (error) {
    console.error("GitHub OAuth callback failed:", error);
    return res.redirect(loginErrorUrl);
  }
}

export async function getCurrentUser(req: Request, res: Response) {
  try {
    const user = await userRepository.findUserById(req.user!.id);
    if (!user) {
      return res.status(401).json({
        ResultCode: 401,
        ReturnMessage: "User not found",
      });
    }

    return res.status(200).json({
      ResultCode: 200,
      ReturnMessage: "OK",
      Responsedata: {
        id: user.id,
        githubUsername: user.github_username,
        avatarUrl: user.avatar_url,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("getCurrentUser failed:", error);
    return res.status(500).json({
      ResultCode: 500,
      ReturnMessage: "Failed to load user",
    });
  }
}

export function logout(req: Request, res: Response) {
  res.clearCookie(SESSION_COOKIE, clearSessionCookieOptions());
  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "Logged out",
  });
}
