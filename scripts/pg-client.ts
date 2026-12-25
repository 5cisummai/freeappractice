/**
 * Shared pg Pool helpers for one-off scripts.
 *
 * Uses the same TCP `pg` driver as the Railway runtime.
 */
import { Pool, type PoolClient, type QueryResultRow } from 'pg';

export function requireDatabaseUrl(connectionString?: string): string {
	const url = (connectionString ?? process.env.DATABASE_URL)?.trim();
	if (!url) throw new Error('DATABASE_URL is required');
	if (!/^postgres(?:ql)?:\/\//i.test(url)) {
		throw new Error('DATABASE_URL must be a PostgreSQL connection string');
	}
	return url;
}

export function createScriptPool(connectionString?: string): Pool {
	return new Pool({
		connectionString: requireDatabaseUrl(connectionString),
		max: 5,
		idleTimeoutMillis: 10_000,
		connectionTimeoutMillis: 10_000
	});
}

export async function withScriptPool<T>(
	fn: (pool: Pool) => Promise<T>,
	connectionString?: string
): Promise<T> {
	const pool = createScriptPool(connectionString);
	try {
		return await fn(pool);
	} finally {
		await pool.end();
	}
}

export async function withScriptClient<T>(
	fn: (client: PoolClient) => Promise<T>,
	connectionString?: string
): Promise<T> {
	return withScriptPool(async (pool) => {
		const client = await pool.connect();
		try {
			return await fn(client);
		} finally {
			client.release();
		}
	}, connectionString);
}

export async function withScriptTransaction<T>(
	fn: (client: PoolClient) => Promise<T>,
	connectionString?: string
): Promise<T> {
	return withScriptClient(async (client) => {
		await client.query('BEGIN');
		try {
			const result = await fn(client);
			await client.query('COMMIT');
			return result;
		} catch (error) {
			await client.query('ROLLBACK');
			throw error;
		}
	}, connectionString);
}

export async function scriptQuery<T extends QueryResultRow = QueryResultRow>(
	text: string,
	params?: unknown[],
	connectionString?: string
): Promise<T[]> {
	return withScriptPool(async (pool) => {
		const result = await pool.query<T>(text, params);
		return result.rows;
	}, connectionString);
}
