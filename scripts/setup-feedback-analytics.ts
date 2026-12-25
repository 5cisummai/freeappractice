/** Provision the PostHog importer after applying the reviewed view migration.
 * DATABASE_URL must be the confirmed direct production URL. Never prints secrets.
 */
import { randomBytes } from 'node:crypto';
import { mkdir, realpath, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { withScriptClient } from './pg-client.ts';

const url = new URL(process.env.DATABASE_URL ?? '');
const expectedHost = process.env.FEEDBACK_ANALYTICS_CONFIRMED_HOST;
const credentialFile = process.env.FEEDBACK_ANALYTICS_CREDENTIAL_FILE;
if (!expectedHost || url.hostname !== expectedHost || url.hostname.includes('-pooler')) {
	throw new Error(
		'Set DATABASE_URL to the direct target and confirm FEEDBACK_ANALYTICS_CONFIRMED_HOST.'
	);
}
if (!credentialFile || resolve(credentialFile).startsWith(`${process.cwd()}/`)) {
	throw new Error('FEEDBACK_ANALYTICS_CREDENTIAL_FILE must be outside the repository.');
}
if (!process.argv.includes('--apply'))
	throw new Error('Pass --apply after reviewing the target and migration.');
const role = 'posthog_feedback_reader';
const existing = await withScriptClient(async (client) => {
	const result = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [role]);
	return result.rows;
});
if (existing.length)
	throw new Error('Importer role already exists. Audit it before reusing or rotating it.');
const password = randomBytes(32).toString('hex');
const database = decodeURIComponent(url.pathname.slice(1)).replaceAll('"', '""');
// All interpolated SQL below is fixed, identifier-escaped, or generated hexadecimal.
// The audit runs under the proposed role inside the same transaction. Failure
// rolls back role creation and grants, without changing PUBLIC privileges.
const audit = `DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%'
 AND c.relkind IN ('r','p','v','m','f') AND (
 (has_table_privilege(current_user,c.oid,'SELECT') AND NOT (n.nspname='feedback_analytics' AND c.relname IN ('feedback','bug_reports')))
 OR has_table_privilege(current_user,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 OR EXISTS (
  SELECT 1 FROM pg_attribute a
  WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND (
   (has_column_privilege(current_user,c.oid,a.attname,'SELECT') AND NOT (n.nspname='feedback_analytics' AND c.relname IN ('feedback','bug_reports')))
   OR has_column_privilege(current_user,c.oid,a.attname,'INSERT')
   OR has_column_privilege(current_user,c.oid,a.attname,'UPDATE')
   OR has_column_privilege(current_user,c.oid,a.attname,'REFERENCES'))))) THEN
 RAISE EXCEPTION 'Importer inherits access outside approved read-only views'; END IF;
 IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname NOT LIKE 'pg_%' AND has_schema_privilege(current_user,oid,'CREATE')) THEN
 RAISE EXCEPTION 'Importer inherits schema CREATE access'; END IF;
 END $$`;
url.username = role;
url.password = password;
url.searchParams.set('sslmode', 'verify-full');
await mkdir(dirname(resolve(credentialFile)), { recursive: true, mode: 0o700 });
const privateDirectory = await realpath(dirname(resolve(credentialFile)));
const repository = await realpath(process.cwd());
if (privateDirectory === repository || privateDirectory.startsWith(`${repository}/`)) {
	throw new Error('Credential directory resolves inside the repository.');
}
await writeFile(credentialFile, `${url.toString()}\n`, { mode: 0o600, flag: 'wx' });
await withScriptClient(async (client) => {
	await client.query('BEGIN');
	try {
		await client.query(
			`CREATE ROLE ${role} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS`
		);
		await client.query(`GRANT CONNECT ON DATABASE "${database}" TO ${role}`);
		await client.query(`GRANT USAGE ON SCHEMA feedback_analytics TO ${role}`);
		await client.query(
			`GRANT SELECT ON feedback_analytics.feedback, feedback_analytics.bug_reports TO ${role}`
		);
		await client.query(`GRANT ${role} TO CURRENT_USER`);
		await client.query(`SET LOCAL ROLE ${role}`);
		await client.query(audit);
		await client.query('SELECT id FROM feedback_analytics.feedback LIMIT 0');
		await client.query('SELECT id FROM feedback_analytics.bug_reports LIMIT 0');
		await client.query('RESET ROLE');
		await client.query(`REVOKE ${role} FROM CURRENT_USER`);
		await client.query('COMMIT');
	} catch (error) {
		await client.query('ROLLBACK');
		throw error;
	}
});
console.log('Restricted importer provisioned. Credentials saved to the specified private file.');
