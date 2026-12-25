import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { building } from '$app/env';
import { DATABASE_URL } from '$app/env/private';
import * as schema from '#lib/server/neon/schema.js';

export type NeonDatabase = NodePgDatabase<typeof schema>;
export type NeonDatabaseInitObserver = (elapsedMs: number) => void;

type NeonGlobal = typeof globalThis & {
	__freeApPracticeNeon?: NeonDatabase;
	__freeApPracticePgPool?: Pool;
};

const BUILD_PLACEHOLDER_URL = 'postgresql://build:placeholder@127.0.0.1:5432/build';

function resolveDatabaseUrl(): string {
	const url =
		DATABASE_URL?.trim() || (building ? BUILD_PLACEHOLDER_URL : undefined);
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
 * Prefer `db.transaction(...)` for multi-statement atomicity; do not use
 * `db.batch` (Neon HTTP API).
 */
export function getPgPool(): Pool {
	const globalNeon = globalThis as NeonGlobal;
	if (globalNeon.__freeApPracticePgPool) {
		return globalNeon.__freeApPracticePgPool;
	}

	const pool = new Pool({
		connectionString: resolveDatabaseUrl(),
		max: 10,
		idleTimeoutMillis: 20_000,
		connectionTimeoutMillis: 10_000
	});
	globalNeon.__freeApPracticePgPool = pool;
	return pool;
}

/**
 * Return the shared Drizzle database client backed by a pg Pool.
 *
 * Callers should express multi-statement mutations with `db.transaction`.
 * The optional observer measures only client initialization; callers should
 * measure awaited queries separately.
 */
export function getNeonDatabase(onInit?: NeonDatabaseInitObserver): NeonDatabase {
	const globalNeon = globalThis as NeonGlobal;
	if (globalNeon.__freeApPracticeNeon) {
		onInit?.(0);
		return globalNeon.__freeApPracticeNeon;
	}

	const startedAt = Date.now();
	const pool = getPgPool();
	const database = drizzle({ client: pool, schema });
	globalNeon.__freeApPracticeNeon = database;
	onInit?.(Date.now() - startedAt);
	return database;
}
