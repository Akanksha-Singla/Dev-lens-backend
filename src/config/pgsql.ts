import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const connectionString = process.env.PGSQL_ConnectionString;

if (!connectionString) {
	throw new Error('PGSQL_ConnectionString is not configured');
}

export const pgsqlPool = new Pool({
	connectionString,
	ssl: { rejectUnauthorized: false },
});

export async function checkPgsqlConnection(): Promise<void> {
	try {
		await pgsqlPool.query('SELECT 1');
		console.log('PostgreSQL connection established');
	} catch (error) {
		console.error('PostgreSQL connection failed', error);
	}
}