import { Router } from "express";
import type { Request, Response } from "express";

const webhookRouter = Router();

/**
 * Phase 2B — GitHub App webhooks (feature-flagged stub).
 * Set ENABLE_GITHUB_WEBHOOKS=true and configure GITHUB_APP_WEBHOOK_SECRET.
 * See docs/tier2-webhooks.md
 */
webhookRouter.post("/github", (req: Request, res: Response) => {
  if (process.env.ENABLE_GITHUB_WEBHOOKS !== "true") {
    return res.status(501).json({
      ResultCode: 501,
      ReturnMessage: "GitHub webhooks are disabled. Use poll sync or enable ENABLE_GITHUB_WEBHOOKS.",
    });
  }

  return res.status(501).json({
    ResultCode: 501,
    ReturnMessage: "Webhook handler not fully implemented — see docs/tier2-webhooks.md",
  });
});

export default webhookRouter;