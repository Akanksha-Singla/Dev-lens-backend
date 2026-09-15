import { pgsqlPool } from '../config/pgsql';

interface CreateUserData {
    githubId: number;
    githubUsername: string;
    email?: string;
}

interface UserRecord {
    id: number;
    github_id: number;
    github_username: string;
    email: string | null;
    created_at: Date;
    updated_at: Date;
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
            created_at,
            updated_at
        FROM users
        WHERE github_id = $1
    `;

    const result = await pgsqlPool.query<UserRecord>(query, [githubId]);

    return result.rows[0] ?? null;
}


