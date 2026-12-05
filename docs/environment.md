# Environment variables

Copy these into your local `.env` (not committed).

```
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

PGSQL_ConnectionString=<DATABASE_URL>
REDIS_URL=redis://127.0.0.1:6379

GITHUB_CLIENT_ID=<GITHUB_OAUTH_APP_CLIENT_ID>
GITHUB_CLIENT_SECRET=<GITHUB_OAUTH_APP_CLIENT_SECRET>
GITHUB_OAUTH_CALLBACK_URL=http://localhost:5173/api/auth/github/callback

SESSION_SECRET=<RANDOM_STRING_MIN_32_CHARS>
TOKEN_ENCRYPTION_KEY=<BASE64_32_BYTE_KEY>

GITHUB_TOKEN=
GEMINI_API_KEY=<GEMINI_API_KEY>
```

Generate `TOKEN_ENCRYPTION_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```