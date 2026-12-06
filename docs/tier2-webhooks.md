# Tier 2B — GitHub App webhooks (follow-on)

Phase 2A uses **scheduled poll** sync (`repository-sync` queue) compatible with the existing **OAuth App**.

## Phase 2B goals

- Register a GitHub App with `push` and `repository` events.
- `POST /api/webhooks/github` verifies `X-Hub-Signature-256` using `GITHUB_APP_WEBHOOK_SECRET`.
- On `push` to a tracked default branch, enqueue `incremental-index` (same payload as poll).
- Poll remains a safety net for missed deliveries.

## Enable stub route

Set `ENABLE_GITHUB_WEBHOOKS=true` in `.env`. The route in [`src/routes/webhook.routes.ts`](../src/routes/webhook.routes.ts) returns 501 until the handler is implemented.

## Trust boundary

Webhooks must map `installation.id` → DevLens user/repos. Do not trust payload repo IDs without verifying installation ownership.