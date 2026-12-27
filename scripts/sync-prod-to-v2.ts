import { readFileSync } from 'node:fs';
import type { PoolClient } from 'pg';
import { withScriptClient } from './pg-client.js';

// Pin the production projection so new columns never enter preview implicitly.
type Table = {
	columns: Record<string, { primaryKey: boolean }>;
	foreignKeys: Record<
		string,
		{ schemaTo: string; tableTo: string; columnsFrom: string[]; columnsTo: string[] }
	>;
	compositePrimaryKeys: Record<string, { columns: string[] }>;
};
const snapshot = new URL('../drizzle/meta/0009_snapshot.json', import.meta.url);
const { tables }: { tables: Record<string, Table> } = JSON.parse(readFileSync(snapshot, 'utf8'));

// Parents precede children. Exclude sessions, verification codes, jobs and webhook queues.
const sources = [
	'auth.users',
	'auth.accounts',
	'auth.organizations',
	'auth.members',
	'content.question_registry',
	'content.mcq_questions',
	'content.frq_questions',
	'content.question_quality',
	'app.user_profiles',
	'app.user_courses',
	'app.tutor_profiles',
	'app.tutor_profile_classes',
	'app.tutor_target_dates',
	'app.classroom_courses',
	'app.shared_practice_sets',
	'app.shared_practice_set_items',
	'app.practice_sessions',
	'app.mcq_attempts',
	'app.frq_attempts',
	'app.exam_attempts',
	'app.quiz_attempts',
	'app.quiz_attempt_questions',
	'app.seen_questions',
	'app.bookmarks',
	'app.user_progress',
	'app.study_plans',
	'app.study_tasks',
	'app.super_grants',
	'app.super_billing_access',
	'app.super_usage_rollups'
];
const destinations: Record<string, string> = {
	'app.super_grants': 'app.plan_grants',
	'app.super_billing_access': 'app.plan_subscriptions',
	'app.super_usage_rollups': 'app.usage_rollups'
};
const stripeColumns: Record<string, string> = {
	stripe_customer_id: 'provider_customer_id',
	stripe_subscription_id: 'provider_subscription_id',
	super_ended_at: 'ended_at'
};
const accountSecrets = new Set([
	'access_token',
	'refresh_token',
	'id_token',
	'access_token_expires_at',
	'refresh_token_expires_at'
]);
const naturalKeys: Record<string, string[]> = {
	'app.bookmarks': ['user_id', 'question_id'],
	'app.user_progress': ['user_id', 'course', 'unit']
};

function quote(name: string) {
	return '"' + name.replaceAll('"', '""') + '"';
}

async function copyTable(source: PoolClient, target: PoolClient, name: string) {
	const table = tables[name];
	const destination = destinations[name] ?? name;
	const stripe = name === 'app.super_billing_access';
	const keys =
		Object.values(table.compositePrimaryKeys)[0]?.columns ??
		Object.keys(table.columns).filter((key) => table.columns[key].primaryKey);
	if (!keys.length) throw new Error('Missing key');
	const fields = Object.keys(table.columns)
		.filter((key) => name !== 'auth.accounts' || !accountSecrets.has(key))
		.map((key) => ({ expression: quote(key), column: stripe ? (stripeColumns[key] ?? key) : key }));
	if (stripe) fields.push({ expression: "'stripe'::text", column: 'provider' });
	if (name === 'app.super_grants') fields.push({ expression: "'super'::text", column: 'plan' });

	const projection = fields.map((f) => f.expression + ' AS ' + quote(f.column)).join(', ');
	const columns = fields.map((f) => quote(f.column));
	const derived =
		name === 'app.user_progress'
			? ['total_attempts', 'correct_attempts', 'mastery', 'last_attempt_at', 'updated_at']
			: [];
	const shared = fields.filter((f) => !derived.includes(f.column));
	const updates = shared.filter((f) => !keys.includes(f.column)).map((f) => quote(f.column));
	const identity = naturalKeys[name] ?? keys;
	const match = identity.map((key) => `t.${quote(key)} = s.${quote(key)}`);
	if (naturalKeys[name]) match.push('t.organization_id IS NOT DISTINCT FROM s.organization_id');
	if (stripe) match.push("t.provider = 'stripe'");
	const join = match.join(' AND ');
	const values = (alias: string, names: string[]) => names.map((c) => alias + '.' + c).join(', ');
	const digest = (alias: string, names: string[]) =>
		`encode(sha256(convert_to(to_jsonb(ROW(${values(alias, names)}))::text, 'UTF8')), 'hex')`;
	const keyColumns = naturalKeys[name] ? [...identity, 'organization_id'] : keys;
	const stateKey = (alias: string) => `'${name}:' || ${digest(alias, keyColumns.map(quote))}`;
	const fingerprint = (alias: string) =>
		digest(
			alias,
			shared
				.filter((f) => name !== 'app.user_progress' || f.column !== 'id')
				.map((f) => quote(f.column))
		);

	// A deleted preview parent must not be recreated by importing its children.
	const parents =
		Object.values(table.foreignKeys)
			.map((fk) => {
				const column = quote(fk.columnsFrom[0]);
				return `(s.${column} IS NULL OR EXISTS (SELECT 1 FROM ${quote(fk.schemaTo)}.${quote(fk.tableTo)} p
			WHERE p.${quote(fk.columnsTo[0])} = s.${column}))`;
			})
			.join(' AND ') || 'true';
	await target.query(`CREATE TEMP TABLE incoming ON COMMIT DROP AS
		SELECT ${columns.join(', ')} FROM ${destination} WITH NO DATA`);

	// Keep raw JSON in Postgres format to preserve microseconds and large integers.
	await source.query(`DECLARE batch NO SCROLL CURSOR FOR SELECT row_to_json(r)::text AS payload
		FROM (SELECT ${projection} FROM ${name}) r`);
	let scanned = 0;
	while (true) {
		const { rows } = await source.query<{ payload: string }>('FETCH 250 FROM batch');
		if (!rows.length) break;
		await target.query(
			`INSERT INTO incoming SELECT ${columns.join(', ')}
			FROM jsonb_populate_recordset(NULL::${destination}, $1::jsonb)`,
			['[' + rows.map((row) => row.payload).join(',') + ']']
		);
		scanned += rows.length;
	}
	await source.query('CLOSE batch');
	if (name === 'app.mcq_attempts') {
		await target.query(`CREATE TEMP TABLE synced_units ON COMMIT DROP AS
			SELECT DISTINCT user_id, organization_id, course, unit FROM incoming`);
	}
	await target.query('ANALYZE incoming');

	// A previously tracked row missing in preview is a local deletion. A competing
	// unique key (e.g. a second signup for the same email) must never link identities.
	const inserted = await target.query(`
		INSERT INTO ${destination} (${columns.join(', ')})
		SELECT ${values('s', columns)} FROM incoming s
		WHERE NOT EXISTS (SELECT FROM ops.prod_sync_state b WHERE b.key = ${stateKey('s')})
			AND NOT EXISTS (SELECT FROM ${destination} t WHERE ${join})
			AND ${parents}
		ON CONFLICT DO NOTHING`);

	// Only a preview row still identical to the previous production snapshot is writable.
	const updated = await target.query(`
		UPDATE ${destination} t SET ${updates.map((c) => c + ' = s.' + c).join(', ')}
		FROM incoming s JOIN ops.prod_sync_state b ON b.key = ${stateKey('s')}
		WHERE ${join} AND b.conflict IS NULL AND ${parents}
			AND b.fingerprint = ${fingerprint('t')}
			AND b.fingerprint <> ${fingerprint('s')}`);

	if (name === 'app.bookmarks') {
		// Never remove a bookmark recreated locally (its id is part of the fingerprint).
		await target.query(`DELETE FROM app.bookmarks t USING ops.prod_sync_state b
			WHERE b.key = ${stateKey('t')} AND b.conflict IS NULL
				AND b.fingerprint = ${fingerprint('t')}
				AND NOT EXISTS (SELECT FROM incoming s WHERE ${join})`);
		await target.query(`DELETE FROM ops.prod_sync_state b WHERE b.key LIKE 'app.bookmarks:%'
			AND NOT EXISTS (SELECT FROM incoming s WHERE b.key = ${stateKey('s')})`);
	}

	// Keep a conflict until both versions agree. Local-only edits need no conflict
	// until production also changes. Store hashes, never source payloads.
	await target.query(`
		INSERT INTO ops.prod_sync_state AS previous (key, fingerprint, conflict)
		SELECT ${stateKey('s')}, ${fingerprint('s')},
			CASE WHEN t.${quote(keys[0])} IS NULL THEN 'missing'
				WHEN ${fingerprint('s')} <> ${fingerprint('t')} THEN 'diverged' END
		FROM incoming s LEFT JOIN ${destination} t ON ${join}
		ON CONFLICT (key) DO UPDATE SET fingerprint = excluded.fingerprint, conflict = excluded.conflict
		WHERE previous.fingerprint <> excluded.fingerprint
			OR (previous.conflict IS NOT NULL AND excluded.conflict IS NULL)`);
	await target.query('DROP TABLE pg_temp.incoming');
	console.log(
		`${name}: ${scanned} scanned, ${inserted.rowCount} inserted, ${updated.rowCount} updated`
	);
}

async function rebuildProgress(target: PoolClient) {
	// Match attempt-write.server.ts: ungraded answers count only toward recency.
	await target.query(`
		WITH totals AS (
			SELECT user_id, organization_id, course, unit, count(was_correct)::int AS attempts,
				count(*) FILTER (WHERE was_correct)::int AS correct, max(attempted_at) AS latest
			FROM app.mcq_attempts a
			WHERE EXISTS (SELECT FROM synced_units u WHERE u.user_id=a.user_id
				AND u.organization_id IS NOT DISTINCT FROM a.organization_id
				AND u.course=a.course AND u.unit=a.unit)
			GROUP BY user_id, organization_id, course, unit
		), scores AS (
			SELECT *, coalesce(round(100.0 * correct / nullif(attempts,0)),0) AS mastery FROM totals
		)
		MERGE INTO app.user_progress t USING scores s
		ON t.user_id=s.user_id AND t.organization_id IS NOT DISTINCT FROM s.organization_id
			AND t.course=s.course AND t.unit=s.unit
		WHEN MATCHED AND (t.total_attempts,t.correct_attempts,t.mastery,t.last_attempt_at)
			IS DISTINCT FROM (s.attempts,s.correct,s.mastery,s.latest)
		THEN UPDATE SET total_attempts=s.attempts, correct_attempts=s.correct, mastery=s.mastery,
			last_attempt_at=s.latest, updated_at=greatest(t.updated_at,s.latest)
		WHEN NOT MATCHED THEN INSERT (user_id,organization_id,course,unit,total_attempts,
			correct_attempts,mastery,last_attempt_at,updated_at)
			VALUES (s.user_id,s.organization_id,s.course,s.unit,s.attempts,s.correct,s.mastery,s.latest,s.latest)`);
}

async function run() {
	const args = process.argv.slice(2);
	if (args.length && (args.length !== 1 || args[0] !== '--apply'))
		throw new Error('Expected only --apply');
	const apply = args.includes('--apply');
	const sourceUrl = process.env.SOURCE_DATABASE_URL?.trim();
	const targetUrl = process.env.V2_DATABASE_URL?.trim();
	if (!sourceUrl || !targetUrl || sourceUrl === targetUrl)
		throw new Error('Set distinct SOURCE_DATABASE_URL and V2_DATABASE_URL');
	if (apply && !['1', 'true'].includes(process.env.FLAG_PREVIEW_BETA?.trim().toLowerCase() ?? '')) {
		throw new Error('Apply requires FLAG_PREVIEW_BETA=true on the preview job');
	}
	await withScriptClient(async (source) => {
		await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
		try {
			await source.query('SELECT 1 FROM app.super_billing_access LIMIT 0');
			await withScriptClient(async (target) => {
				await target.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
				try {
					await target.query("SET LOCAL TIME ZONE 'UTC'");
					await target.query("SET LOCAL lock_timeout = '5s'");
					await target.query('SELECT 1 FROM app.plan_subscriptions LIMIT 0');
					const lock = await target.query(
						"SELECT pg_try_advisory_xact_lock(hashtext('prod-to-v2')) AS acquired"
					);
					if (!lock.rows[0].acquired) throw new Error('Preview sync already running');
					for (const name of sources) {
						try {
							await copyTable(source, target, name);
						} catch (error) {
							console.error('Failed to sync', name);
							throw error;
						}
					}
					await rebuildProgress(target);
					const conflicts = await target.query(`
						SELECT split_part(key, ':', 1) AS source, conflict, count(*) AS rows
						FROM ops.prod_sync_state WHERE conflict IS NOT NULL GROUP BY 1, 2`);
					if (conflicts.rowCount) console.table(conflicts.rows);
					await target.query(apply ? 'COMMIT' : 'ROLLBACK');
					console.log(apply ? 'Preview sync committed' : 'Dry run rolled back');
				} catch (error) {
					await target.query('ROLLBACK');
					throw error;
				}
			}, targetUrl);
		} finally {
			await source.query('ROLLBACK');
		}
	}, sourceUrl);
}

run().catch((error) => {
	// Database errors can contain student records or connection strings.
	console.error(
		'Sync failed:',
		error.code ?? (error.constructor === Error ? error.message : 'database error'),
		error.constraint ?? ''
	);
	process.exitCode = 1;
});
