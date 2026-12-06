# DevLens Backend

API and indexing worker for DevLens — GitHub OAuth, repository indexing (BullMQ), embeddings, and RAG Q&A.

## GitHub OAuth App setup

1. Open [GitHub Developer settings](https://github.com/settings/developers) → **OAuth Apps** → **New OAuth App**.
2. Set **Homepage URL** to `http://localhost:5173` (or your deployed UI).
3. Set **Authorization callback URL** to `http://localhost:5173/api/auth/github/callback` when using the Vite dev proxy (recommended), or your production API/UI origin with `/api/auth/github/callback`.
4. Copy **Client ID** and generate a **Client secret** into `.env` (see `.env.example`).

### Scopes

- `read:user` — identify the signed-in user.
- `repo` — read repository content the user can access (including private repos for indexing).

### Security notes

- GitHub access tokens are **encrypted at rest** (`TOKEN_ENCRYPTION_KEY`) and never sent to the browser.
- Sessions use an **httpOnly** cookie (`devlens_session`) signed with `SESSION_SECRET`.
- Repository APIs derive `userId` from the session; clients must not send `userId` query parameters.

## Database migration

Apply OAuth schema changes:

```bash
psql "$PGSQL_ConnectionString" -f sql/001_oauth.sql
```

## Run locally

```bash
npm install
cp .env.example .env   # fill values
npm run dev            # API on :3000
npm run dev:worker     # indexing worker
```

UI should use Vite proxy (`/api` → `http://localhost:3000`) and `withCredentials: true`.

## Key API routes

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/auth/github` | Public | Start OAuth |
| GET | `/api/auth/me` | Session | Current user |
| POST | `/api/auth/logout` | Session | Log out |
| GET | `/api/github/repos` | Session | Repo picker list |
| POST | `/api/repositories/connect` | Session | Connect repo by `githubRepoId` |
| POST | `/api/llm/ask` | Session | RAG Q&A — `repositoryId` or `workspaceId`, optional `ref` |
| GET/PATCH | `/api/repositories/:id/sync*` | Session | Poll sync status and settings |
| GET | `/api/workspaces` | Session | Cross-repo workspaces |
| GET | `/api/repositories/:id/impact` | Session | Import impact map |

Run `sql/002_tier2.sql` for Tier 2 schema. Start `npm run dev` (API + indexing + sync workers). See `docs/tier2-webhooks.md` for Phase 2B.

For architecture, end-to-end flows, and UI/API mapping, see [docs/working-and-flow.md](docs/working-and-flow.md).