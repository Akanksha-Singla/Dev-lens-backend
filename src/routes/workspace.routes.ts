import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  createWorkspace,
  deleteWorkspace,
  getWorkspace,
  listWorkspaces,
  updateWorkspace,
} from "../controllers/workspace.controller.js";

const workspaceRouter = Router();
workspaceRouter.use(requireAuth);

workspaceRouter.get("/", listWorkspaces);
workspaceRouter.post("/", createWorkspace);
workspaceRouter.get("/:id", getWorkspace);
workspaceRouter.patch("/:id", updateWorkspace);
workspaceRouter.delete("/:id", deleteWorkspace);

export default workspaceRouter;