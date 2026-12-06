import express from 'express';
import dotenv from 'dotenv';
import cors from "cors";
import cookieParser from "cookie-parser";
import { checkPgsqlConnection } from './config/pgsql.js';
import userRoutes from './routes/user.routes.js';
import repositoryRoutes from './routes/repository.routes.js';
import llmRoutes from './routes/llm.route.js';
import authRoutes from './routes/auth.routes.js';
import githubRoutes from './routes/github.routes.js';
import workspaceRoutes from './routes/workspace.routes.js';
import webhookRoutes from './routes/webhook.routes.js';
import { getMissingOAuthEnvVars } from './config/oauth.js';
import { startSyncPollScheduler } from './queues/sync.queue.js';

dotenv.config();

const missingOAuth = getMissingOAuthEnvVars();
if (missingOAuth.length > 0) {
  console.warn(
    `[devlens] GitHub OAuth incomplete — set in .env: ${missingOAuth.join(", ")}`,
  );
  console.warn(
    "[devlens] Guide: devlens-backend/README.md and docs/environment.md",
  );
}

const app = express();
void checkPgsqlConnection();

const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

app.use(cors({
  origin: frontendUrl,
  credentials: true,
}));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const port = process.env.PORT || 3000;

app.use("/api/auth", authRoutes);
app.use("/api/github", githubRoutes);
app.use("/api/users", userRoutes);
app.use("/api/repositories", repositoryRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/llm", llmRoutes);

app.get('/', (req, res) => {
  res.send('Hello, World!');
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
  startSyncPollScheduler();
});