// Report coverage with no arguments. Draft one set for review with --draft <file>.
// Add a reviewed set to the configured database with --publish <file>.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { stimulusQuestionsEnabled } from '#lib/flags.js';
import {
	generateAPStimulusSet,
	parseGeneratedApStimulusSet
} from '#lib/question-bank/mcq/generation.server.js';
import { countActiveMcqDiagramCoverageByBucket } from '#lib/question-bank/mcq/repository.server.js';
import {
	getStimulusPolicy,
	isStimulusPolicyEnabledForUnit,
	preferredDiagramStimulusMode
} from '#lib/question-bank/mcq/stimulus-policy.js';
import { persistStimulusSetToPool } from '#lib/question-bank/mcq/write.server.js';
import { QUESTION_POOL_DIAGRAM_TARGET_PERCENT } from '#lib/question-bank/pool-constants.js';
import { getPoolKindAdapter } from '#lib/question-bank/pool-kinds.server.js';
import { getRecentTopics } from '#lib/question-bank/recent-topic.server.js';
import { PRODUCTION_SITE_URL } from '#lib/site-url.js';

const draftSchema = z.object({ course: z.string(), unit: z.string(), answer: z.unknown() });

async function main() {
	const args = process.argv.slice(2).filter((arg) => arg !== '--');
	const [action, file] = args;
	if (action === '--help') {
		console.log('Usage: bun run pool:diagrams [--draft <new file> | --publish <reviewed file>]');
		return;
	}
	if (
		args.length !== 0 &&
		(args.length !== 2 || !file || !['--draft', '--publish'].includes(action))
	) {
		throw new Error(
			'Usage: bun run pool:diagrams [--draft <new file> | --publish <reviewed file>]'
		);
	}
	const [coverage, frqCounts] = await Promise.all([
		countActiveMcqDiagramCoverageByBucket(),
		getPoolKindAdapter('frq').countActiveByBucket()
	]);
	const total =
		coverage.reduce((sum, row) => sum + row.total, 0) +
		Array.from(frqCounts.values()).reduce((sum, count) => sum + count, 0);
	const diagrams = coverage.reduce((sum, row) => sum + row.diagrams, 0);
	const deficit = Math.max(
		0,
		Math.ceil(
			(total * QUESTION_POOL_DIAGRAM_TARGET_PERCENT - diagrams * 100) /
				(100 - QUESTION_POOL_DIAGRAM_TARGET_PERCENT)
		)
	);
	const percent = total === 0 ? '0.00' : ((diagrams / total) * 100).toFixed(2);
	console.log(
		`Diagram coverage: ${diagrams}/${total} (${percent}%). Add ${deficit} diagram MCQs to reach ${QUESTION_POOL_DIAGRAM_TARGET_PERCENT}%.`
	);
	if (!action || deficit === 0) return;
	if (!(await stimulusQuestionsEnabled(new Request(PRODUCTION_SITE_URL)))) {
		throw new Error('Enable the stimulus-questions Vercel flag in the target environment.');
	}

	const candidates = getPoolKindAdapter('mcq')
		.listBuckets()
		.flatMap(({ course, unit }) => {
			const policy = getStimulusPolicy(course);
			const profile = policy.profiles[0];
			if (!profile || !policy.setsEnabled || !isStimulusPolicyEnabledForUnit(policy, unit))
				return [];
			const mode = preferredDiagramStimulusMode(profile);
			if (!mode) return [];
			const row = coverage.find((entry) => entry.course === course && entry.unit === unit);
			if (!row) return [];
			return [{ ...row, profile, mode }];
		});

	if (action === '--publish') {
		const { course, unit, answer } = draftSchema.parse(JSON.parse(await readFile(file, 'utf8')));
		const bucket = candidates.find((entry) => entry.course === course && entry.unit === unit);
		if (!bucket) throw new Error('The draft course and unit are ineligible for diagram sets.');
		const parsed = parseGeneratedApStimulusSet(answer);
		const count = parsed.questions.length;
		if (
			parsed.diagram?.type !== 'svg' ||
			typeof parsed.diagram.diagramType !== 'string' ||
			!bucket.profile.diagramTypes.includes(parsed.diagram.diagramType) ||
			(bucket.mode === 'mixed' && !parsed.stimulus.text) ||
			count < bucket.profile.minChildren ||
			count > bucket.profile.maxChildren
		) {
			throw new Error('The reviewed set does not match the course diagram policy.');
		}
		const result = await persistStimulusSetToPool(course, unit, parsed);
		console.log(
			result.skippedDuplicate ? 'Skipped duplicate set.' : 'Published question IDs:',
			result.questionIds
		);
		return;
	}

	const bucket = candidates.sort(
		(a, b) => a.diagrams / a.total - b.diagrams / b.total || b.total - a.total
	)[0];
	if (!bucket) throw new Error('No eligible MCQ buckets support diagram sets.');
	const { course, unit, profile, mode } = bucket;
	const childCount = Math.max(profile.minChildren, Math.min(deficit, profile.targetChildren));
	// Check the output path before incurring generation costs.
	if (existsSync(file)) throw new Error('Choose a new draft file.');
	const { answer } = await generateAPStimulusSet({
		course,
		unit,
		mode,
		childCount,
		stimulusQuestionsEnabled: true,
		recentTopics: await getRecentTopics({ kind: 'mcq', course, unit })
	});
	await writeFile(file, JSON.stringify({ course, unit, answer }, null, 2) + '\n', { flag: 'wx' });
	console.log(
		`Drafted ${childCount} questions for ${course}, ${unit} in ${file}. Review before publishing.`
	);
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
