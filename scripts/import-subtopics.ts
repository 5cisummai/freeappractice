import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { findSubtopic } from '../src/lib/catalog/subtopics';
import { sourceFingerprint, type PilotQuestion } from './lib/mcq-enrichment-pilot';
import { withScriptPool } from './pg-client.ts';

const approval = z
	.object({
		questionId: z.string().min(1),
		fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
		subtopicId: z.string().min(1)
	})
	.strict();

const { values } = parseArgs({ options: { file: { type: 'string' }, apply: { type: 'boolean' } } });
if (!values.file)
	throw new Error('Usage: tsx scripts/import-subtopics.ts --file reviewed.json [--apply]');
const approvals = z
	.array(approval)
	.min(1)
	.parse(JSON.parse(await readFile(values.file, 'utf8')));
const ids = approvals.map((row) => row.questionId);
if (new Set(ids).size !== ids.length) throw new Error('Duplicate question ID');

await withScriptPool(async (pool) => {
	const rows = (
		await pool.query<PilotQuestion>(
			`select question_id as "questionId", data from content.mcq_questions where active and question_id = any($1::text[])`,
			[ids]
		)
	).rows;
	const questions = new Map(rows.map((row) => [row.questionId, row]));
	const changes = approvals.map(({ questionId, fingerprint, subtopicId }) => {
		const row = questions.get(questionId);
		if (!row || row.data.subtopicId || sourceFingerprint(row) !== fingerprint)
			throw new Error(`Missing, already tagged or stale question: ${questionId}`);
		if (!findSubtopic(String(row.data.course), String(row.data.unit), subtopicId))
			throw new Error(`Invalid subtopic for ${questionId}`);
		return { id: questionId, topic: subtopicId, original: row.data };
	});
	if (values.apply) {
		// Lock in stable order and apply only if the entire reviewed batch is still current.
		const updated = (
			await pool.query<{ question_id: string }>(
				`
 with changes as (
 select * from jsonb_to_recordset($1::jsonb) as x(id text,topic text,original jsonb)
 ), current_rows as materialized (
 select q.question_id, c.topic from content.mcq_questions q join changes c on q.question_id=c.id
 where q.active and q.data=c.original order by q.question_id for update of q
 )
 update content.mcq_questions q set data=jsonb_set(q.data,'{subtopicId}',to_jsonb(r.topic)), updated_at=now()
 from current_rows r where q.question_id=r.question_id and (select count(*) from current_rows)=$2
 returning q.question_id`,
				[JSON.stringify(changes), changes.length]
			)
		).rows;
		if (updated.length !== changes.length)
			throw new Error('Library changed during import. No tags applied.');
	}
	console.log(
		`${values.apply ? 'Applied' : 'Dry run validated'} ${changes.length} reviewed MCQ tags.`
	);
});
