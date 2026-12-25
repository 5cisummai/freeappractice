/**
 * Applies committed Drizzle SQL files through a pg Pool.
 *
 * Drizzle Kit is used to generate and review SQL. This runner applies that
 * reviewed SQL over a TCP connection suitable for Railway. Each migration's
 * statements run in a single transaction; the file is recorded only after the
 * transaction succeeds.
 */
import { resolve } from 'node:path';
import { createScriptPool } from './pg-client';
import { applyCommittedMigrations, type MigrationExecutor } from './neon-migrations';

const pool = createScriptPool();
const executor: MigrationExecutor = {
	query: async (text, params) => {
		const result = await pool.query(text, params);
		return result.rows;
	},
	transaction: async (statements) => {
		const client = await pool.connect();
		try {
			await client.query('BEGIN');
			for (const statement of statements) {
				await client.query(statement.text, statement.params);
			}
			await client.query('COMMIT');
		} catch (error) {
			await client.query('ROLLBACK');
			throw error;
		} finally {
			client.release();
		}
	}
};
const migrationsDirectory = resolve(process.env.DRIZZLE_MIGRATIONS_DIR ?? 'drizzle');

void applyCommittedMigrations(executor, {
	migrationsDirectory,
	through: process.env.DRIZZLE_MIGRATIONS_THROUGH
})
	.catch((error) => {
		console.error(error);
		process.exitCode = 1;
	})
	.finally(async () => {
		await pool.end();
	});
