import type { NextFunction, Request, Response } from "express";
import {
  SESSION_COOKIE,
  verifySession,
} from "../utils/session.js";

export interface AuthenticatedUser {
  id: number;
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token || typeof token !== "string") {
    return res.status(401).json({
      ResultCode: 401,
      ReturnMessage: "Authentication required",
    });
  }

  const session = verifySession(token);
  if (!session) {
    return res.status(401).json({
      ResultCode: 401,
      ReturnMessage: "Session expired or invalid",
    });
  }

  req.user = { id: session.userId };
  return next();
}