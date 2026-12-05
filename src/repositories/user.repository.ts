import { pgsqlPool } from '../config/pgsql';
import { decryptToken } from '../utils/tokenCrypto.js';

interface CreateUserData {
    githubId: number;
    githubUsername: string;
    email?: string;
}

export interface UserRecord {
    id: number;
    github_id: number;
    github_username: string;
    email: string | null;
    avatar_url: string | null;
    token_scope: string | null;
    created_at: Date;
    updated_at: Date;
}

interface UpsertOAuthUserData {
    githubId: number;
    githubUsername: string;
    email?: string;
    avatarUrl: string;
    encryptedAccessToken: string;
    tokenScope: string;
}

export async function createUser(data: CreateUserData): Promise<UserRecord> {
    const query = `
        INSERT INTO users (github_id, github_username, email)
        VALUES ($1, $2, $3)
        RETURNING
            id,
            github_id,
            github_username,
            email,
            avatar_url,
            token_scope,
            created_at,
            updated_at
    `;

    const values = [
        data.githubId,
        data.githubUsername,
        data.email ?? null
    ];

    const result = await pgsqlPool.query<UserRecord>(query, values);

    const [user] = result.rows;
    if (!user) {
        throw new Error('User was not created');
    }

    return user;
}

export async function findUserByGithubId(githubId: number): Promise<UserRecord | null> {
    const query = `
        SELECT
            id,
            github_id,
            github_username,
            email,
            avatar_url,
            token_scope,
            created_at,
            updated_at
        FROM users
        WHERE github_id = $1
    `;

    const result = await pgsqlPool.query<UserRecord>(query, [githubId]);

    return result.rows[0] ?? null;
}

export async function findUserById(userId: number): Promise<UserRecord | null> {
    const query = `
        SELECT
            id,
            github_id,
            github_username,
            email,
            avatar_url,
            token_scope,
            created_at,
            updated_at
        FROM users
        WHERE id = $1
    `;

    const result = await pgsqlPool.query<UserRecord>(query, [userId]);
    return result.rows[0] ?? null;
}

export async function upsertOAuthUser(data: UpsertOAuthUserData): Promise<UserRecord> {
    const query = `
        INSERT INTO users (
            github_id,
            github_username,
            email,
            avatar_url,
            github_access_token_encrypted,
            token_scope,
            created_at,
            updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
        ON CONFLICT (github_id) DO UPDATE SET
            github_username = EXCLUDED.github_username,
            email = COALESCE(EXCLUDED.email, users.email),
            avatar_url = EXCLUDED.avatar_url,
            github_access_token_encrypted = EXCLUDED.github_access_token_encrypted,
            token_scope = EXCLUDED.token_scope,
            updated_at = NOW()
        RETURNING
            id,
            github_id,
            github_username,
            email,
            avatar_url,
            token_scope,
            created_at,
            updated_at
    `;

    const values = [
        data.githubId,
        data.githubUsername,
        data.email ?? null,
        data.avatarUrl,
        data.encryptedAccessToken,
        data.tokenScope,
    ];

    const result = await pgsqlPool.query<UserRecord>(query, values);
    const [user] = result.rows;
    if (!user) {
        throw new Error('OAuth user upsert failed');
    }
    return user;
}

export async function getDecryptedGithubToken(userId: number): Promise<string | null> {
    const query = `
        SELECT github_access_token_encrypted
        FROM users
        WHERE id = $1
    `;

    const result = await pgsqlPool.query<{ github_access_token_encrypted: string | null }>(
        query,
        [userId],
    );

    const encrypted = result.rows[0]?.github_access_token_encrypted;
    if (!encrypted) {
        return null;
    }

    return decryptToken(encrypted);
}