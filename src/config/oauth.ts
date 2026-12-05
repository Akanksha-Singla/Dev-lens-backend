export function getMissingOAuthEnvVars(): string[] {
  const required = [
    "GITHUB_CLIENT_ID",
    "GITHUB_CLIENT_SECRET",
    "GITHUB_OAUTH_CALLBACK_URL",
    "SESSION_SECRET",
    "TOKEN_ENCRYPTION_KEY",
    "FRONTEND_URL",
  ] as const;

  return required.filter((key) => !process.env[key]?.trim());
}

export function assertOAuthConfigured(): void {
  const missing = getMissingOAuthEnvVars();
  if (missing.length > 0) {
    throw new Error(
      `Missing environment variables: ${missing.join(", ")}`,
    );
  }
}