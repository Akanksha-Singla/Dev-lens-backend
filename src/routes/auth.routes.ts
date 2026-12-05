import { Router } from "express";
import {
  getCurrentUser,
  handleGitHubCallback,
  logout,
  redirectToGitHub,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

const authRouter = Router();

authRouter.get("/github", redirectToGitHub);
authRouter.get("/github/callback", handleGitHubCallback);
authRouter.get("/me", requireAuth, getCurrentUser);
authRouter.post("/logout", requireAuth, logout);

export default authRouter;