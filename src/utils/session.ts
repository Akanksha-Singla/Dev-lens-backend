import crypto from "crypto";
import jwt from "jsonwebtoken";

const SESSION_COOKIE = "devlens_session";
const OAUTH_STATE_COOKIE = "devlens_oauth_state";

export interface SessionPayload {
  userId: number;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is not configured");
  }
  return secret;
}

export function signSession(payload: SessionPayload): string {
  return jwt.sign(payload, getSessionSecret(), {
    expiresIn: "7d",
  });
}

function normalizeUserId(value: unknown): number | null {
  const userId =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : NaN;

  if (!Number.isInteger(userId) || userId <= 0) {
    return null;
  }
  return userId;
}

export function verifySession(token: string): SessionPayload | null {
  try {
    const decoded = jwt.verify(token, getSessionSecret()) as SessionPayload;
    const userId = normalizeUserId(decoded.userId);
    if (userId === null) {
      return null;
    }
    return { userId };
  } catch {
    return null;
  }
}

export function createOAuthState(): string {
  return crypto.randomBytes(24).toString("hex");
}

export { SESSION_COOKIE, OAUTH_STATE_COOKIE };

export function sessionCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax" as const,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  };
}

export function clearSessionCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax" as const,
    maxAge: 0,
    path: "/",
  };
}