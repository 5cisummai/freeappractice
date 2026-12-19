import { generateAndPersistFrq } from '#lib/question-bank/frq/generation.server.js';
import {
	frqPracticeFor,
	FRQ_ALL_UNITS,
	resolveFrqPoolRequest
} from '#lib/question-bank/frq/practice.js';
import {
	generateQuestionForPool,
	generateStimulusSetForPool
} from '#lib/question-bank/mcq/write.server.js';
import { countActiveMcqDiagramCoverageByBucket } from '#lib/question-bank/mcq/repository.server.js';
import {
	getStimulusPolicy,
	isStimulusPolicyEnabledForUnit,
	preferredDiagramStimulusMode,
	type StimulusPolicy
} from '#lib/question-bank/mcq/stimulus-policy.js';
import { QUESTION_POOL_DIAGRAM_TARGET_PERCENT } from '#lib/question-bank/pool-constants.js';
import { isStimulusQuestionsEnabled } from '#lib/flags.js';
import type { PoolRefillQuestionType } from '#lib/question-bank/pool-refill-types.server.js';
import type { RecentTopicBucket } from '#lib/question-bank/recent-topic.server.js';

type GenerationResult = { skippedDuplicate?: boolean; generatedCount?: number };

async function generateMcqPoolQuestion(
	course: string,
	unit: string,
	target = 0,
	reservedSlots?: number,
	recentTopics?: string[]
): Promise<GenerationResult> {
	const childCount =
		reservedSlots ?? (await estimatePoolGenerationSlots('mcq', course, unit, target));
	if (childCount > 1) {
		const profile = getStimulusPolicy(course).profiles[0]!;
		const diagramMode = preferredDiagramStimulusMode(profile);
		let mode = profile.allowedModes.includes('text') ? 'text' : profile.allowedModes[0]!;
		if (diagramMode) {
			const [coverage] = await countActiveMcqDiagramCoverageByBucket([{ course, unit }]);
			if (
				(coverage?.diagrams ?? 0) < Math.ceil((target * QUESTION_POOL_DIAGRAM_TARGET_PERCENT) / 100)
			) {
				mode = diagramMode;
			}
		}
		const result = await generateStimulusSetForPool({
			course: course,
			unit,
			childCount,
			mode,
			recentTopics
		});
		return {
			skippedDuplicate: result.skippedDuplicate,
			generatedCount: result.questionIds.length
		};
	}
	const result = await generateQuestionForPool(course, unit, recentTopics);
	return { skippedDuplicate: result.skippedDuplicate, generatedCount: 1 };
}

const generationAdapters = {
	mcq: generateMcqPoolQuestion,
	frq: (
		course: string,
		unit: string,
		_target?: number,
		_reservedSlots?: number,
		recentTopics?: string[]
	) =>
		frqPracticeFor(course)?.control === 'task'
			? generateAndPersistFrq(course, FRQ_ALL_UNITS, recentTopics, unit)
			: generateAndPersistFrq(course, unit, recentTopics)
} satisfies Record<
	PoolRefillQuestionType,
	(
		course: string,
		unit: string,
		target?: number,
		reservedSlots?: number,
		recentTopics?: string[]
	) => Promise<GenerationResult>
>;

/** Same bucket `generateAndPersistFrq` / `generateQuestionForPool` would read. */
export function recentTopicBucketForPoolJob(job: {
	questionType: PoolRefillQuestionType;
	course: string;
	unit: string;
}): RecentTopicBucket {
	switch (job.questionType) {
		case 'mcq':
			return { kind: 'mcq', course: job.course, unit: job.unit };
		case 'frq': {
			const practice = frqPracticeFor(job.course);
			if (practice?.control === 'task') {
				return { kind: 'frq', course: job.course, unit: FRQ_ALL_UNITS };
			}
			try {
				return {
					kind: 'frq',
					course: job.course,
					unit: resolveFrqPoolRequest(job.course, job.unit).storedUnit
				};
			} catch {
				return { kind: 'frq', course: job.course, unit: job.unit };
			}
		}
		default: {
			const _exhaustive: never = job.questionType;
			return _exhaustive;
		}
	}
}

/** Worker-only seam. Never import this module from request-path serving code. */
export function generatePoolQuestion(
	questionType: PoolRefillQuestionType,
	course: string,
	unit: string,
	target?: number,
	reservedSlots?: number,
	recentTopics?: string[]
): Promise<GenerationResult> {
	return generationAdapters[questionType](course, unit, target, reservedSlots, recentTopics);
}

export function estimateMcqPoolGenerationSlots(opts: {
	target: number;
	activeCount: number;
	activeDiscreteCount: number;
	activeDiagramCount: number;
	policy: StimulusPolicy;
}): number {
	const profile = opts.policy.profiles[0];
	if (!profile) return 1;
	const deficit = Math.max(0, opts.target - opts.activeCount);
	const targetStimulusCount = Math.round(
		(opts.target * opts.policy.quizTargetQuestionPercent) / 100
	);
	const needsDiagrams =
		preferredDiagramStimulusMode(profile) !== null &&
		opts.activeDiagramCount < Math.ceil((opts.target * QUESTION_POOL_DIAGRAM_TARGET_PERCENT) / 100);
	if (deficit < profile.minChildren) return 1;
	if (!needsDiagrams && opts.activeCount - opts.activeDiscreteCount >= targetStimulusCount) {
		return 1;
	}
	return Math.min(profile.targetChildren, profile.maxChildren, deficit);
}

function needsMcqSlotCounts(course: string, unit: string, stimulusEnabled: boolean): boolean {
	const policy = getStimulusPolicy(course);
	return (
		stimulusEnabled &&
		policy.setsEnabled &&
		isStimulusPolicyEnabledForUnit(policy, unit) &&
		Boolean(policy.profiles[0])
	);
}

/** Estimate child slots to reserve before a refill call. */
export async function estimatePoolGenerationSlots(
	questionType: PoolRefillQuestionType,
	course: string,
	unit: string,
	target: number
): Promise<number> {
	if (questionType !== 'mcq') return 1;
	if (!needsMcqSlotCounts(course, unit, await isStimulusQuestionsEnabled())) return 1;
	const [coverage] = await countActiveMcqDiagramCoverageByBucket([{ course, unit }]);
	return estimateMcqPoolGenerationSlots({
		target,
		activeCount: coverage?.total ?? 0,
		activeDiagramCount: coverage?.diagrams ?? 0,
		activeDiscreteCount: coverage?.discrete ?? 0,
		policy: getStimulusPolicy(course)
	});
}

export async function estimatePoolGenerationSlotsForJobs(
	jobs: Array<{
		id: string;
		questionType: PoolRefillQuestionType;
		course: string;
		unit: string;
		target: number;
	}>
): Promise<Map<string, number>> {
	const slots = new Map<string, number>();
	if (!jobs.length) return slots;

	const stimulusEnabled = await isStimulusQuestionsEnabled();
	const counted: typeof jobs = [];
	for (const job of jobs) {
		if (job.questionType !== 'mcq' || !needsMcqSlotCounts(job.course, job.unit, stimulusEnabled)) {
			slots.set(job.id, 1);
			continue;
		}
		counted.push(job);
	}
	if (!counted.length) return slots;

	const buckets = counted.map(({ course, unit }) => ({ course, unit }));
	const coverage = await countActiveMcqDiagramCoverageByBucket(buckets);
	const coverageByBucket = new Map(coverage.map((row) => [`${row.course}\u0000${row.unit}`, row]));
	for (const job of counted) {
		const key = `${job.course}\u0000${job.unit}`;
		const counts = coverageByBucket.get(key);
		slots.set(
			job.id,
			estimateMcqPoolGenerationSlots({
				target: job.target,
				activeCount: counts?.total ?? 0,
				activeDiagramCount: counts?.diagrams ?? 0,
				activeDiscreteCount: counts?.discrete ?? 0,
				policy: getStimulusPolicy(job.course)
			})
		);
	}
	return slots;
}
