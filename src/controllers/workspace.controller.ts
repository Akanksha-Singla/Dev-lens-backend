import type { Request, Response } from "express";
import * as workspaceRepo from "../repositories/workspace.repository.js";

export async function listWorkspaces(req: Request, res: Response) {
  const workspaces = await workspaceRepo.listWorkspaces(req.user!.id);
  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "OK",
    Responsedata: workspaces,
  });
}

export async function getWorkspace(req: Request, res: Response) {
  const workspace = await workspaceRepo.getWorkspace(
    Number(req.params.id),
    req.user!.id,
  );
  if (!workspace) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Workspace not found" });
  }
  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "OK",
    Responsedata: workspace,
  });
}

export async function createWorkspace(req: Request, res: Response) {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const repositoryIds = Array.isArray(req.body.repositoryIds)
    ? req.body.repositoryIds.map(Number).filter((id: number) => id > 0)
    : [];

  if (!name) {
    return res.status(400).json({ ResultCode: 400, ReturnMessage: "name is required" });
  }

  try {
    const workspace = await workspaceRepo.createWorkspace(
      req.user!.id,
      name,
      repositoryIds,
    );
    return res.status(201).json({
      ResultCode: 201,
      ReturnMessage: "Workspace created",
      Responsedata: workspace,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create workspace";
    return res.status(400).json({ ResultCode: 400, ReturnMessage: message });
  }
}

export async function updateWorkspace(req: Request, res: Response) {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const repositoryIds = Array.isArray(req.body.repositoryIds)
    ? req.body.repositoryIds.map(Number).filter((id: number) => id > 0)
    : [];

  if (!name) {
    return res.status(400).json({ ResultCode: 400, ReturnMessage: "name is required" });
  }

  try {
    const workspace = await workspaceRepo.updateWorkspace(
      Number(req.params.id),
      req.user!.id,
      name,
      repositoryIds,
    );
    if (!workspace) {
      return res.status(404).json({ ResultCode: 404, ReturnMessage: "Workspace not found" });
    }
    return res.status(200).json({
      ResultCode: 200,
      ReturnMessage: "Workspace updated",
      Responsedata: workspace,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update workspace";
    return res.status(400).json({ ResultCode: 400, ReturnMessage: message });
  }
}

export async function deleteWorkspace(req: Request, res: Response) {
  const ok = await workspaceRepo.deleteWorkspace(
    Number(req.params.id),
    req.user!.id,
  );
  if (!ok) {
    return res.status(404).json({ ResultCode: 404, ReturnMessage: "Workspace not found" });
  }
  return res.status(200).json({
    ResultCode: 200,
    ReturnMessage: "Workspace deleted",
  });
}