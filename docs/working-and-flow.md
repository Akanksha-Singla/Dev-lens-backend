# DevLens — Working & Flow

DevLens is a **GitHub-connected codebase intelligence** product. It indexes repositories you authorize, stores searchable code chunks with embeddings, and answers natural-language questions with **cited source files**. It also supports **multi-repo workspaces**, **import impact maps**, and **keep-in-sync** indexing against GitHub.

The system has two applications:

| Application | Stack | Role |
|-------------|-------|------|
| **devlens-backend** | Express, PostgreSQL, Redis, BullMQ, Octokit, Gemini | API, auth, indexing workers, RAG, sync |
| **devlens-ui** | React, Vite, TanStack Query | Dashboard, repo management, Q&A, impact UI |

---

## Problem statement

Teams struggle to onboard to large or unfamiliar repos, search across multiple services, and understand change blast radius. DevLens reduces that by:

1. **Indexing** real code from GitHub (not static docs).
2. **Semantic retrieval** (embeddings) plus an LLM grounded in retrieved snippets.
3. **Import edges** for dependency-style impact exploration.
4. **Workspaces** to ask questions across several connected repos.

---

## High-level architecture

```
┌─────────────┐     https + cookies      ┌──────────────────┐
│  devlens-ui │ ◄──────────────────────► │  devlens-backend │
│  (browser)  │      /api/* proxy        │  Express :3000   │
└─────────────┘                          └────────┬─────────┘
                                                  │
                    ┌─────────────────────────────┼─────────────────────────────┐
                    │                             │                             │
                    ▼                             ▼                             ▼
            ┌───────────────┐            ┌───────────────┐            ┌───────────────┐
            │  PostgreSQL   │            │     Redis     │            │   GitHub API  │
            │  users, repos │            │  BullMQ jobs  │            │  (OAuth token)│
            │  chunks, edges│            └───────┬───────┘            └───────────────┘
            └───────────────┘                    │
                                                 ▼
                                    ┌────────────────────────┐
                                    │ Workers (separate proc)│
                                    │ • repository-indexing  │
                                    │ • repository-sync      │
                                    └────────────────────────┘
                                                  │
                                                  ▼
                                         Embedding + LLM providers
                                         (configured in .env)
```

On `npm run dev`, the API process also starts a **sync poll scheduler** that periodically enqueues repository sync checks.

---

## Product tiers (roadmap in repo)

| Tier | Migration / doc | Capabilities |
|------|-----------------|---------------|
| **Tier 1** | `sql/001_oauth.sql` | GitHub OAuth, encrypted tokens, session cookies, per-user repositories |
| **Tier 2** | `sql/002_tier2.sql` | Commit SHA tracking, stale flags, refs, workspaces, code edges, impact API, onboarding prompts |
| **Tier 2B** | `docs/tier2-webhooks.md` | GitHub App webhooks for push-triggered incremental index (stub route; poll remains backup) |

There is **no Tier 3** documented in the repository today.

---

## Authentication flow

DevLens uses a **GitHub OAuth App** and **httpOnly session cookies** (`devlens_session`). GitHub access tokens are **encrypted at rest** and never exposed to the browser.

```mermaid
sequenceDiagram
  participant U as User browser
  participant UI as devlens-ui
  participant API as devlens-backend
  participant GH as GitHub

  U->>UI: Open /login
  U->>API: GET /api/auth/github
  API->>API: Set OAuth state cookie
  API->>GH: Redirect authorize
  GH->>API: GET /api/auth/github/callback?code&state
  API->>GH: Exchange code for token
  API->>GH: Fetch profile
  API->>API: Upsert user, encrypt token
  API->>U: Set session cookie, redirect /dashboard
  U->>API: Subsequent /api/* with cookie
  API->>API: requireAuth verifies JWT session
```

**UI:** Protected routes use `RequireAuth` and `AuthProvider` (`/dashboard`, `/repositories`, `/ask`, etc.). Axios uses `withCredentials: true`; in dev, Vite proxies `/api` → `http://localhost:3000`.

**API rule:** `userId` is always taken from the session (`req.user.id`), not from client-supplied query/body identifiers.

---

## Connect repository flow

1. User opens **Connect repository** in the UI.
2. UI calls `GET /api/github/repos` (lists repos the token can read).
3. User selects a repo → UI `POST /api/repositories/connect` with `{ githubRepoId }`.
4. Backend fetches repo metadata from GitHub, inserts a `repositories` row for that user.
5. Backend creates an `indexing_jobs` record and enqueues **`index-repository`** on the `repository-indexing` queue.
6. UI shows status: `pending` → `indexing` → `indexed` (or `failed`).

Duplicate connections for the same user + `github_repo_id` return **409**.

---

## Indexing pipeline

Workers run in `src/workers/indexing.worker.ts` (start with `npm run dev` or `npm run dev:worker`).

### Job types

| Queue job name | When | Behavior |
|----------------|------|----------|
| `index-repository` | Connect repo, manual re-index, new ref index | **Full index** of filtered source files on a ref |
| `incremental-index` | Sync detects new HEAD vs `indexed_commit_sha` | **Compare commits**; re-process changed paths, delete removed files |

### Per-file processing (`indexingPipeline.service.ts`)

For each relevant file on a given `ref_name`:

1. **Fetch** content from GitHub.
2. **Save** `repository_files` (unique per `repository_id`, `ref_name`, `path`).
3. **Chunk** code (fixed line windows via `codeChunker`).
4. **Persist** `code_chunks`, then **generate embeddings** and store them for vector search.
5. **Extract imports** (`importExtractor`) and upsert **`code_edges`** (outgoing import relationships).

After a successful full index, **default onboarding prompts** are seeded (`onboardingTemplates`).

### Ref tracking

`repository_refs` tracks each branch/ref’s `commit_sha` and index status. Repository-level fields include `indexed_commit_sha`, `index_stale`, and `sync_enabled`.

### Progress

Indexing jobs update `files_processed` / status in `indexing_jobs`; the UI polls `GET /api/repositories/indexRepository/:id/status`.

---

## Sync flow (Tier 2A)

**Goal:** Keep the index aligned with GitHub default branch without webhooks.

1. API startup calls `startSyncPollScheduler()` (`sync.queue.ts`).
2. On an interval (`SYNC_POLL_INTERVAL_MS`, default 30 minutes), a **`poll-repositories`** job runs on the `repository-sync` queue.
3. Sync worker (`sync.worker.ts`) uses `sync.service.ts` per repository:
   - Read remote branch HEAD SHA from GitHub.
   - Compare to `indexed_commit_sha`.
   - Set `index_stale` when they differ.
   - If stale and not already indexing, create an **incremental** indexing job and enqueue **`incremental-index`**.

Users can also **`POST /api/repositories/:id/sync-now`** or adjust sync via **`PATCH /api/repositories/:id/sync`**.

**Tier 2B (planned):** GitHub App webhooks on `push` enqueue the same incremental path; poll stays as a safety net. See `docs/tier2-webhooks.md`.

---

## RAG Q&A flow (codebase ask)

**Endpoint:** `POST /api/llm/ask`  
**Body:** `{ question, repositoryId }` or `{ question, workspaceId }`, optional `ref`.

### Single repository

```mermaid
flowchart LR
  Q[User question] --> E[Embed question]
  E --> S[Vector search top-K chunks]
  S --> C[Build context string]
  C --> L[Gemini generateAnswer]
  L --> R[Answer + sources]
```

1. `codeSearch.service` embeds the question and queries PostgreSQL for similar chunks (`codeSearch.repository`) scoped to `repositoryId` and `ref_name`.
2. `rag.service` formats chunk metadata (path, lines, similarity) into context.
3. `llm.service` calls Gemini with instructions to answer **only** from context and to admit when context is insufficient.
4. Response includes `answer` and `sources` (file paths, line ranges, similarity).

### Workspace (multi-repo)

`workspaceAsk.service`:

1. Resolves all `repository_id`s in the workspace for the current user.
2. Runs similarity search per repo (limited chunks each).
3. Merges and ranks by similarity globally.
4. Builds context with `repository_label` / URL metadata and generates one answer.

**UI:** `/ask` — chat UI with markdown rendering, source links to GitHub blob URLs, and optional onboarding prompt chips per repo.

---

## Impact map flow

**Endpoint:** `GET /api/repositories/:id/impact?q=...&ref=...`

1. User enters a **symbol or file path** on the Impact page.
2. Backend resolves **incoming** and **outgoing** relationships from `code_edges` (`findImpact`).
3. Optionally returns **related chunks** via the same semantic search used in RAG (top 3).

Use case: “What imports this module?” / “What does this file depend on?” before making changes.

---

## Workspaces flow

**API:** `/api/workspaces` (CRUD and attach repositories).

1. User creates a workspace and adds multiple connected repositories.
2. Dashboard lists workspaces; **Codebase Q&A** can target `workspaceId` instead of a single repo.
3. Retrieval merges evidence from all member repos (see RAG workspace path above).

---

## Onboarding prompts

After indexing, each repository gets canned questions (auth, routes, database, config, jobs, architecture).

- **GET** `/api/repositories/:id/onboarding` — list prompts for the repo.
- **POST** `/api/repositories/:id/onboarding/regenerate` — clear and re-seed defaults.

The Ask page can surface these as quick-start buttons.

---

## UI route map

| Route | Purpose |
|-------|---------|
| `/login` | GitHub sign-in entry |
| `/dashboard` | Metrics, stale/failed alerts, recent repos, workspace shortcuts |
| `/repositories` | All connected repositories |
| `/repositories/:id` | Detail, sync settings, indexing, refs, onboarding |
| `/repositories/:id/impact` | Import impact search |
| `/ask` | Codebase Q&A (repo or workspace) |

---

## Key backend routes (summary)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/auth/github` | Start OAuth |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/logout` | Clear session |
| GET | `/api/github/repos` | Repo picker list |
| POST | `/api/repositories/connect` | Connect by `githubRepoId` |
| GET | `/api/repositories/getRepositories` | User’s repos |
| GET | `/api/repositories/indexRepository/:id/status` | Index job progress |
| PATCH/GET/POST | `/api/repositories/:id/sync*` | Sync settings, status, manual trigger |
| GET | `/api/repositories/:id/impact` | Impact map |
| GET | `/api/workspaces` | Workspaces |
| POST | `/api/llm/ask` | RAG Q&A |
| POST | `/api/webhooks/github` | Tier 2B stub (501 until implemented) |

Full OAuth and env setup: [README.md](../README.md), [environment.md](./environment.md).

---

## Data model (conceptual)

| Entity | Purpose |
|--------|---------|
| `users` | GitHub identity, encrypted OAuth token |
| `repositories` | Connected repo metadata, index/sync state |
| `repository_refs` | Per-branch index status and commit SHA |
| `repository_files` | Indexed file metadata per ref |
| `code_chunks` | Text segments of files |
| `chunk embeddings` | Vectors for similarity search (see DB schema / embedding service) |
| `code_edges` | Import edges: `from_file_id` → `to_path` |
| `indexing_jobs` | Full vs incremental jobs, SHAs, progress |
| `workspaces` / `workspace_repositories` | Named groups of repos |
| `repository_onboarding_prompts` | Starter questions per repo |

---

## Local development flow

1. **PostgreSQL:** run `sql/001_oauth.sql` and `sql/002_tier2.sql`.
2. **Redis:** required for BullMQ queues.
3. **Backend:** `npm install`, copy `.env.example` → `.env`, `npm run dev` (API + indexing worker + sync worker + poll scheduler).
4. **Frontend:** `npm run dev` in `devlens-ui`; proxy `/api` to backend.
5. Sign in with GitHub, connect a repo, wait for **indexed** status, then use **Ask** or **Impact**.

---

## Security boundaries

- Session cookie: httpOnly, signed with `SESSION_SECRET`.
- GitHub token: encrypted with `TOKEN_ENCRYPTION_KEY`; used only server-side via `getOctokitForUser`.
- CORS: restricted to `FRONTEND_URL` with credentials.
- Repository and workspace APIs enforce ownership through `userId` from session.
- Webhooks (when implemented): must verify `X-Hub-Signature-256` and map installations to users/repos safely.

---

## Related documentation

- [tier2-webhooks.md](./tier2-webhooks.md) — GitHub App webhook follow-on (Tier 2B)
- [environment.md](./environment.md) — Environment variables
- [devlens-ui README](../../devlens-ui/README.md) — Frontend dev and auth notes