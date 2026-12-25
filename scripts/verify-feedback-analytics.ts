/** Read-only SQL verification; no reports or schema objects are created. */
import assert from 'node:assert/strict';
import { getViewConfig, PgDialect } from 'drizzle-orm/pg-core';
import { feedbackAnalyticsReports } from '../src/lib/server/neon/schema/feedback-analytics';
import { withScriptClient, withScriptPool } from './pg-client.ts';

const definition = getViewConfig(feedbackAnalyticsReports).query!;
const query = new PgDialect().sqlToQuery(definition).sql.replace('app.app_feedback', 'fixture');
const report = 'The explanation is confusing.';
const legacyReport = `[Coach Pip message feedback]\nRated message ID: message-1\n\n${report}`;
const cases = [
	{ stored: report, expected: report, userId: 'student-1' },
	{ stored: report, expected: report, userId: null },
	{
		stored: `${legacyReport}\n\n---\nIncluded chat history:\nStudent: PRIVATE_TRANSCRIPT_SENTINEL`,
		expected: legacyReport,
		userId: 'student-1'
	},
	{
		stored: `${report}\n\n---\nIncluded chat history:\nTyped by reporter`,
		expected: `${report}\n\n---\nIncluded chat history:\nTyped by reporter`,
		userId: null
	}
];
await withScriptPool(async (pool) => {
	for (const example of cases) {
		const rows = (
			await pool.query(
				`WITH fixture AS (SELECT 'test'::text id, $1::text user_id,
	'general'::text category, now() created_at, $2::text message) ${query}`,
				[example.userId, example.stored]
			)
		).rows;
		assert.equal(rows.length, 1);
		assert.equal(rows[0].message, example.expected);
		assert.equal(rows[0].user_id, example.userId);
		assert.ok(!rows[0].message.includes('PRIVATE_TRANSCRIPT_SENTINEL'));
	}
});
console.log('Passed 4 read-only SQL transformation and identity cases.');

// Optional transactional migration/privilege test on an isolated database only.
// Explicit ROLLBACK ensures no schema, role, or report survives this test.
const migrationIndex = process.argv.indexOf('--migration');
if (migrationIndex !== -1) {
	const { readFile } = await import('node:fs/promises');
	const { randomBytes } = await import('node:crypto');
	const migration = await readFile(process.argv[migrationIndex + 1], 'utf8');
	const role = `feedback_test_${randomBytes(8).toString('hex')}`;
	await withScriptClient(async (client) => {
		await client.query('BEGIN');
		try {
			for (const part of migration.split('--> statement-breakpoint').filter((p) => p.trim())) {
				await client.query(part);
			}
			await client.query(
				`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS`
			);
			await client.query(`GRANT USAGE ON SCHEMA feedback_analytics TO ${role}`);
			await client.query(
				`GRANT SELECT ON feedback_analytics.feedback, feedback_analytics.bug_reports TO ${role}`
			);
			await client.query(`GRANT ${role} TO CURRENT_USER`);
			await client.query(`SET LOCAL ROLE ${role}`);
			await client.query('SELECT id, user_id, message FROM feedback_analytics.feedback LIMIT 0');
			await client.query(
				'SELECT id, user_id, description FROM feedback_analytics.bug_reports LIMIT 0'
			);
			await client.query(`DO $$ BEGIN
			BEGIN PERFORM id FROM app.app_feedback LIMIT 0; RAISE EXCEPTION 'Original feedback exposed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
			BEGIN PERFORM id FROM app.bug_reports LIMIT 0; RAISE EXCEPTION 'Original bugs exposed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
			BEGIN PERFORM id FROM auth.users LIMIT 0; RAISE EXCEPTION 'Account data exposed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
			IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='feedback_analytics' AND column_name IN ('email','metadata')) THEN RAISE EXCEPTION 'Excluded columns exposed'; END IF;
			IF has_table_privilege(current_user,'feedback_analytics.feedback','INSERT,UPDATE,DELETE') OR has_table_privilege(current_user,'feedback_analytics.bug_reports','INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'Write access exposed'; END IF;
		END $$`);
			await client.query('ROLLBACK');
		} catch (error) {
			await client.query('ROLLBACK');
			throw error;
		}
	});
	console.log('Passed migration and restricted-role checks; transaction rolled back.');
}
