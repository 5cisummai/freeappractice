import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { building } from '$app/env';
import { DATABASE_URL } from '$app/env/private';
import * as schema from '#lib/server/db/schema.js';

export type Database = NodePgDatabase<typeof schema>;
export type DatabaseInitObserver = (elapsedMs: number) => void;

type DatabaseGlobal = typeof globalThis & {
	__freeApPracticeDatabase?: Database;
	__freeApPracticePgPool?: Pool;
};

const BUILD_PLACEHOLDER_URL = 'postgresql://build:placeholder@127.0.0.1:5432/build';

function resolveDatabaseUrl(): string {
	const url = DATABASE_URL?.trim() || (building ? BUILD_PLACEHOLDER_URL : undefined);
	if (!url) {
		throw new Error('DATABASE_URL is required for the PostgreSQL database');
	}

	if (!/^postgres(?:ql)?:\/\//i.test(url)) {
		throw new Error('DATABASE_URL must be a PostgreSQL connection string');
	}

	return url;
}

/**
 * Return the shared pg Pool used by Drizzle and raw SQL helpers.
 *
 * This is a TCP pool intended for Railway / long-lived Node processes.
 * Prefer `db.transaction(...)` for multi-statement atomicity.
 */
export function getPgPool(): Pool {
	const globalDatabase = globalThis as DatabaseGlobal;
	if (globalDatabase.__freeApPracticePgPool) {
		return globalDatabase.__freeApPracticePgPool;
	}

	const pool = new Pool({
		connectionString: resolveDatabaseUrl(),
		max: 10,
		idleTimeoutMillis: 20_000,
		connectionTimeoutMillis: 10_000
	});
	globalDatabase.__freeApPracticePgPool = pool;
	return pool;
}

/**
 * Return the shared Drizzle database client backed by a pg Pool.
 *
 * Callers should express multi-statement mutations with `db.transaction`.
 * The optional observer measures only client initialization; callers should
 * measure awaited queries separately.
 */
export function getDatabase(onInit?: DatabaseInitObserver): Database {
	const globalDatabase = globalThis as DatabaseGlobal;
	if (globalDatabase.__freeApPracticeDatabase) {
		onInit?.(0);
		return globalDatabase.__freeApPracticeDatabase;
	}

	const startedAt = Date.now();
	const pool = getPgPool();
	const database = drizzle({ client: pool, schema });
	globalDatabase.__freeApPracticeDatabase = database;
	onInit?.(Date.now() - startedAt);
	return database;
}
