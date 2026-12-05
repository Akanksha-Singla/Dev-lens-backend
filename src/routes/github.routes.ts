import { Router } from "express";
import { listUserRepositories } from "../controllers/github.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

const githubRouter = Router();

githubRouter.get("/repos", requireAuth, listUserRepositories);

export default githubRouter;