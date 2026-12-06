import { pgsqlPool } from "../config/pgsql";
import { DEFAULT_ONBOARDING_TEMPLATES } from "../data/onboardingTemplates.js";

export interface OnboardingPromptRow {
  id: number;
  title: string;
  question: string;
  category: string;
  sort_order: number;
}

export async function seedDefaultPrompts(repositoryId: number) {
  const existing = await pgsqlPool.query(
    `SELECT 1 FROM repository_onboarding_prompts WHERE repository_id = $1 LIMIT 1`,
    [repositoryId],
  );
  if (existing.rowCount) return;

  let order = 0;
  for (const t of DEFAULT_ONBOARDING_TEMPLATES) {
    await pgsqlPool.query(
      `INSERT INTO repository_onboarding_prompts (repository_id, title, question, category, sort_order)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (repository_id, question) DO NOTHING`,
      [repositoryId, t.title, t.question, t.category, order++],
    );
  }
}

export async function listPrompts(repositoryId: number) {
  await seedDefaultPrompts(repositoryId);
  const result = await pgsqlPool.query<OnboardingPromptRow>(
    `SELECT id, title, question, category, sort_order
     FROM repository_onboarding_prompts
     WHERE repository_id = $1
     ORDER BY sort_order, id`,
    [repositoryId],
  );
  return result.rows;
}

export async function clearAndReseed(repositoryId: number) {
  await pgsqlPool.query(
    `DELETE FROM repository_onboarding_prompts WHERE repository_id = $1`,
    [repositoryId],
  );
  await seedDefaultPrompts(repositoryId);
}