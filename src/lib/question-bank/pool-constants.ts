/**
 * Question pool fill / serve knobs.
 * MCQ targets: JSON ceilings + demand scaling from generation stats (floor → preferred).
 * Targets are refill floors (generate until ≥ target), not caps — surplus stays active.
 */

import { AP_DATA } from '#lib/catalog/courses.js';

const poolTargets = AP_DATA.questionBank.mcq.poolRules;

export const QUESTION_POOL_DEFAULT_MCQ_TARGET = poolTargets.defaultMcqTarget;
export const QUESTION_POOL_MIN_MCQ_TARGET = poolTargets.minMcqTarget;
export const QUESTION_POOL_FRQ_TARGET = poolTargets.frqTarget;
export const QUESTION_POOL_DIAGRAM_TARGET_PERCENT = 20;

/** Refill enqueue threshold as a fraction of target (e.g. 0.9 → refill below 90%). */
const QUESTION_POOL_LOW_WATER_RATIO = 0.9;
const QUESTION_POOL_LEASE_TTL_MS = 120_000;
const QUESTION_POOL_RETRY_DELAY_MS = 60_000;
/**
 * Hard daily LLM generation cap (UTC day).
 * ~5k output tokens/MCQ → 1000 gens ≈ 5M output tokens/day.
 */
const QUESTION_POOL_DAILY_LLM_GENERATION_BUDGET = 1000;
/** Retry-After seconds on `503 POOL_WARMING`. */
const QUESTION_POOL_WARMING_RETRY_AFTER_SECONDS = 15;
/** Soft wall-clock budget for one worker run (keep under Vercel maxDuration). */
const QUESTION_POOL_WORKER_TIME_BUDGET_MS = 120_000;

export type QuestionPoolConfig = {
	/** Default MCQ ceiling when a class is not listed in the JSON map. */
	mcqTarget: number;
	frqTarget: number;
	lowWaterRatio: number;
	leaseTtlMs: number;
	retryDelayMs: number;
	dailyLlmGenerationBudget: number;
	warmingRetryAfterSeconds: number;
	workerTimeBudgetMs: number;
};

/** Frozen worker/config object; tests may pass a custom `QuestionPoolConfig` instead. */
export const QUESTION_POOL_CONFIG: QuestionPoolConfig = {
	mcqTarget: QUESTION_POOL_DEFAULT_MCQ_TARGET,
	frqTarget: QUESTION_POOL_FRQ_TARGET,
	lowWaterRatio: QUESTION_POOL_LOW_WATER_RATIO,
	leaseTtlMs: QUESTION_POOL_LEASE_TTL_MS,
	retryDelayMs: QUESTION_POOL_RETRY_DELAY_MS,
	dailyLlmGenerationBudget: QUESTION_POOL_DAILY_LLM_GENERATION_BUDGET,
	warmingRetryAfterSeconds: QUESTION_POOL_WARMING_RETRY_AFTER_SECONDS,
	workerTimeBudgetMs: QUESTION_POOL_WORKER_TIME_BUDGET_MS
};

/** Preferred (max) MCQ target for a class before demand scaling. */
export function preferredMcqTarget(course: string): number {
	const mapped = (poolTargets.mcqTargetsByCourse as Record<string, number | undefined>)[course];
	return mapped ?? QUESTION_POOL_DEFAULT_MCQ_TARGET;
}

/**
 * Demand-scaled MCQ target for a class.
 * Scales between `minMcqTarget` and the class preferred ceiling using
 * generation-stats share vs the hottest class (1.0 → preferred, 0 → min).
 * With empty stats, returns the preferred ceiling (cold-start fill).
 */
export function resolveMcqTarget(
	course: string,
	generationCountsByCourse: Record<string, number>
): number {
	const preferred = preferredMcqTarget(course);
	const min = QUESTION_POOL_MIN_MCQ_TARGET;
	if (preferred <= min) return preferred;

	const counts = Object.values(generationCountsByCourse).map((n) =>
		typeof n === 'number' && Number.isFinite(n) ? Math.max(0, n) : 0
	);
	const maxCount = counts.length > 0 ? Math.max(0, ...counts) : 0;
	if (maxCount <= 0) return preferred;

	const rawCourseCount = generationCountsByCourse[course];
	const courseCount =
		typeof rawCourseCount === 'number' && Number.isFinite(rawCourseCount)
			? Math.max(0, rawCourseCount)
			: 0;
	const ratio = Math.min(1, courseCount / maxCount);
	return Math.round(min + (preferred - min) * ratio);
}

export function poolTargetForBucket(opts: {
	questionType: 'mcq' | 'frq';
	course: string;
	generationCountsByCourse?: Record<string, number>;
	config?: QuestionPoolConfig;
}): number {
	const config = opts.config ?? QUESTION_POOL_CONFIG;
	switch (opts.questionType) {
		case 'mcq':
			return resolveMcqTarget(opts.course, opts.generationCountsByCourse ?? {});
		case 'frq':
			return config.frqTarget;
		default: {
			const _exhaustive: never = opts.questionType;
			return _exhaustive;
		}
	}
}

export function isBelowLowWater(
	activeCount: number,
	target: number,
	lowWaterRatio: number = QUESTION_POOL_LOW_WATER_RATIO
): boolean {
	if (target <= 0) return false;
	return activeCount < Math.ceil(target * lowWaterRatio);
}

/** Admin bulk action: retire this share of the oldest active questions per bucket. */
export const POOL_RETIRE_OLDEST_PERCENT = 30;

export function poolRetireQuantityForBucket(
	activeCount: number,
	percent: number = POOL_RETIRE_OLDEST_PERCENT
): number {
	if (activeCount <= 0 || percent <= 0) return 0;
	return Math.floor(activeCount * (percent / 100));
}
