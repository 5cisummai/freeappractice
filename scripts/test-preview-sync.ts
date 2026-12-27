// Run with TEST_DATABASE_URL pointing to a local PostgreSQL 15+ cluster with CREATEDB.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { withScriptClient } from './pg-client.js';

const admin = new URL(process.env.TEST_DATABASE_URL ?? '');
assert(['localhost', '127.0.0.1'].includes(admin.hostname));
const prefix = 'sync_test_' + randomUUID().replaceAll('-', '');
const created: string[] = [];
const migrations = readdirSync('drizzle')
	.filter((file) => file.endsWith('.sql'))
	.sort();

await withScriptClient(async (db) => {
	async function database(suffix: string, last: number) {
		const name = prefix + suffix;
		await db.query('CREATE DATABASE ' + name);
		created.push(name);
		const url = new URL(admin);
		url.pathname = '/' + name;
		await withScriptClient(async (client) => {
			for (const file of migrations) {
				const number = Number(file.slice(0, 4));
				// The isolated tutor vector tables aren't part of preview sync.
				if (number === 1 || number > last) continue;
				await client.query(readFileSync('drizzle/' + file, 'utf8'));
			}
		}, url.href);
		return url.href;
	}

	try {
		const source = await database('_source', 9);
		const target = await database('_target', 12);
		function sync(apply = true) {
			execFileSync(
				process.execPath,
				['--import', 'tsx', 'scripts/sync-prod-to-v2.ts', ...(apply ? ['--apply'] : [])],
				{
					env: {
						...process.env,
						SOURCE_DATABASE_URL: source,
						V2_DATABASE_URL: target,
						FLAG_PREVIEW_BETA: 'true'
					}
				}
			);
		}
		await withScriptClient(async (prod) => {
			await prod.query(`
				INSERT INTO auth.users(id,name,email) VALUES ('a','Original','a@example.com'), ('b','Original','b@example.com');
				INSERT INTO app.user_profiles(user_id) VALUES ('a');
				INSERT INTO app.bookmarks(user_id,question_id) VALUES ('a','local-remove'),('a','prod-remove'),('a','recreate');
				INSERT INTO app.super_billing_access(id,user_id,plan,status) VALUES ('s','a','super','active');
				INSERT INTO app.mcq_attempts(id,user_id,question_id,course,unit,was_correct,attempted_at)
					VALUES ('prod','a','q','calc','1',true,now())`);
			await withScriptClient(async (preview) => {
				sync(false);
				assert.equal((await preview.query('SELECT FROM auth.users')).rowCount, 0);
				sync();
				await preview.query(`
					UPDATE auth.users SET name='Local' WHERE id='a';
					UPDATE app.user_profiles SET bio='Local';
					DELETE FROM app.bookmarks WHERE question_id <> 'prod-remove';
					INSERT INTO app.bookmarks(user_id,question_id) VALUES ('a','recreate'),('a','new');
					INSERT INTO app.plan_subscriptions(id,user_id,provider,plan,status) VALUES ('p','a','polar','super','active');
					INSERT INTO app.mcq_attempts(id,user_id,question_id,course,unit,was_correct,attempted_at)
						VALUES ('local','a','q','calc','1',false,now())`);
				await prod.query(`
					UPDATE auth.users SET name='Remote';
					UPDATE app.user_profiles SET assistant_features_enabled=false;
					UPDATE app.super_billing_access SET status='canceled';
					DELETE FROM app.bookmarks WHERE question_id <> 'local-remove'`);
				sync();
				sync();
				async function rows(sql: string) {
					return (await preview.query({ text: sql, rowMode: 'array' })).rows;
				}
				assert.deepEqual(await rows('SELECT name FROM auth.users ORDER BY id'), [
					['Local'],
					['Remote']
				]);
				assert.deepEqual(
					await rows('SELECT conflict FROM ops.prod_sync_state WHERE conflict IS NOT NULL'),
					[['diverged']]
				);
				assert.deepEqual(
					await rows('SELECT bio,assistant_features_enabled FROM app.user_profiles'),
					[['Local', false]]
				);
				assert.deepEqual(await rows('SELECT question_id FROM app.bookmarks ORDER BY question_id'), [
					['new'],
					['recreate']
				]);
				assert.deepEqual(
					await rows('SELECT total_attempts,correct_attempts,mastery FROM app.user_progress'),
					[[2, 1, 50]]
				);
				assert.deepEqual(
					await rows('SELECT provider,status FROM app.plan_subscriptions ORDER BY provider'),
					[
						['polar', 'active'],
						['stripe', 'canceled']
					]
				);
			}, target);
		}, source);
	} finally {
		for (const name of created) await db.query('DROP DATABASE ' + name);
	}
}, admin.href);
