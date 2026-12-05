import type { Request, Response } from "express";
import { getOctokitForUser } from "../services/githubAuth.service.js";

export async function listUserRepositories(req: Request, res: Response) {
  const userId = req.user!.id;
  const page = Math.max(1, Number(req.query.page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(req.query.per_page) || 30));
  const search =
    typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

  try {
    const octokit = await getOctokitForUser(userId);
    const { data } = await octokit.rest.repos.listForAuthenticatedUser({
      sort: "updated",
      per_page: perPage,
      page,
    });

    let repos = data.map((repo) => ({
      githubRepoId: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      url: repo.html_url,
      defaultBranch: repo.default_branch,
      private: repo.private,
    }));

    if (search) {
      repos = repos.filter(
        (repo) =>
          repo.name.toLowerCase().includes(search) ||
          repo.fullName.toLowerCase().includes(search),
      );
    }

    return res.status(200).json({
      ResultCode: 200,
      ReturnMessage: "Repositories fetched successfully",
      Responsedata: {
        repos,
        page,
        perPage,
      },
    });
  } catch (error) {
    console.error("listUserRepositories failed:", error);
    const message =
      error instanceof Error ? error.message : "Failed to list GitHub repositories";
    const status = message.includes("not connected") ? 401 : 500;
    return res.status(status).json({
      ResultCode: status,
      ReturnMessage: message,
    });
  }
}