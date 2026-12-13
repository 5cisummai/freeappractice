import { beforeEach, describe, expect, it, vi } from 'vitest';

const { countActivePoolRows } = vi.hoisted(() => ({ countActivePoolRows: vi.fn() }));

vi.mock('#lib/question-bank/pool-counts.server.js', () => ({ countActivePoolRows }));
vi.mock('#lib/server/logger.js', () => ({
	logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }
}));

import { QuestionBank, selectRandomActiveDoc } from '#lib/question-bank/runtime.server.js';
import { QUESTION_POOL_CONFIG } from '#lib/question-bank/pool-constants.js';
import { resetPoolReadCache } from '#lib/question-bank/pool-read-cache.server.js';

type FakeDoc = { questionId: string; randomKey: number };

function createFindRandom(docs: FakeDoc[]) {
	return async (input: {
		excludeQuestionIds: string[];
		pivot: number;
		fromPivot: 'after' | 'before';
	}) => {
		const matched = docs
			.filter((doc) => !input.excludeQuestionIds.includes(doc.questionId))
			.filter((doc) =>
				input.fromPivot === 'after' ? doc.randomKey >= input.pivot : doc.randomKey < input.pivot
			)
			.sort((a, b) => a.randomKey - b.randomKey);
		return matched[0] ?? null;
	};
}

describe('selectRandomActiveDoc', () => {
	const docs: FakeDoc[] = [
		{ questionId: 'a', randomKey: 0.1 },
		{ questionId: 'b', randomKey: 0.4 },
		{ questionId: 'c', randomKey: 0.8 }
	];

	it('selects the first doc with randomKey >= pivot', async () => {
		const hit = await selectRandomActiveDoc({
			findRandom: createFindRandom(docs),
			course: 'AP Biology',
			unit: 'Unit 1',
			excludeQuestionIds: [],
			pivot: 0.35
		});
		expect(hit?.questionId).toBe('b');
	});

	it('wraps around when no doc has randomKey >= pivot', async () => {
		const hit = await selectRandomActiveDoc({
			findRandom: createFindRandom(docs),
			course: 'AP Biology',
			unit: 'Unit 1',
			excludeQuestionIds: [],
			pivot: 0.95
		});
		expect(hit?.questionId).toBe('a');
	});

	it('honors exclusion list on both pivot passes', async () => {
		const hit = await selectRandomActiveDoc({
			findRandom: createFindRandom(docs),
			course: 'AP Biology',
			unit: 'Unit 1',
			excludeQuestionIds: ['a', 'b'],
			pivot: 0.95
		});
		expect(hit?.questionId).toBe('c');
	});

	it('returns null when every active id is excluded', async () => {
		const hit = await selectRandomActiveDoc({
			findRandom: createFindRandom(docs),
			course: 'AP Biology',
			unit: 'Unit 1',
			excludeQuestionIds: ['a', 'b', 'c'],
			pivot: 0.2
		});
		expect(hit).toBeNull();
	});
});

describe('QuestionBank selection boundary', () => {
	beforeEach(() => {
		countActivePoolRows.mockReset();
		countActivePoolRows.mockResolvedValue(0);
		resetPoolReadCache();
	});

	it('returns warming for an empty bucket and requests refill', async () => {
		const requestRefill = vi.fn(async () => {});
		const bank = new QuestionBank({
			logScope: 'test',
			countActive: async (course, unit) => countActivePoolRows('mcq', course, unit),
			findRandom: async () => null,
			serveCached: async (doc) => ({ cached: true, questionId: doc.questionId }),
			requestRefill
		});

		const outcome = await bank.get('AP Biology', 'Unit 1', { allowRefill: true });
		expect(outcome).toEqual({
			status: 'warming',
			retryAfterSeconds: QUESTION_POOL_CONFIG.warmingRetryAfterSeconds
		});
		expect(requestRefill).toHaveBeenCalledWith('AP Biology', 'Unit 1');
	});

	it('schedules refill after the response when a background scheduler is configured', async () => {
		let releaseRefill!: () => void;
		const requestRefill = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					releaseRefill = resolve;
				})
		);
		const scheduleBackgroundTask = vi.fn();
		const bank = new QuestionBank({
			logScope: 'test',
			countActive: async () => 0,
			findRandom: async () => null,
			serveCached: async (doc) => ({ cached: true, questionId: doc.questionId }),
			requestRefill,
			scheduleBackgroundTask
		});

		await expect(bank.get('AP Biology', 'Unit 1', { allowRefill: true })).resolves.toMatchObject({
			status: 'warming'
		});
		expect(requestRefill).toHaveBeenCalledWith('AP Biology', 'Unit 1');
		expect(scheduleBackgroundTask).toHaveBeenCalledOnce();
		releaseRefill();
	});

	it('does not request refill unless the caller explicitly allows it', async () => {
		const requestRefill = vi.fn(async () => {});
		const bank = new QuestionBank({
			logScope: 'test',
			countActive: async () => 0,
			findRandom: async () => null,
			serveCached: async (doc) => ({ cached: true, questionId: doc.questionId }),
			requestRefill
		});

		await expect(bank.get('AP Biology', 'Unit 1')).resolves.toMatchObject({ status: 'warming' });
		expect(requestRefill).not.toHaveBeenCalled();
	});

	it('resets exclusions when the bucket still has active rows', async () => {
		const docs: FakeDoc[] = [{ questionId: 'keep', randomKey: 0.5 }];
		countActivePoolRows.mockResolvedValue(1);
		const bank = new QuestionBank({
			logScope: 'test',
			countActive: async (course, unit) => countActivePoolRows('mcq', course, unit),
			findRandom: createFindRandom(docs),
			serveCached: async (doc) => ({ cached: true, questionId: doc.questionId })
		});

		const outcome = await bank.get('AP Biology', 'Unit 1', {
			excludeQuestionIds: ['keep']
		});
		expect(outcome.status).toBe('found');
		if (outcome.status === 'found') {
			expect(outcome.exclusionsReset).toBe(true);
			expect(outcome.result.questionId).toBe('keep');
		}
	});

	it('returns failed when the pool query is unavailable', async () => {
		const bank = new QuestionBank({
			logScope: 'test',
			countActive: async () => 0,
			findRandom: async () => {
				throw new Error('db down');
			},
			serveCached: async () => ({ cached: true, questionId: '' })
		});

		const outcome = await bank.get('AP Biology', 'Unit 1');
		expect(outcome.status).toBe('failed');
	});

	it('records Neon client initialization separately from pool query time', async () => {
		const metrics = {
			questionType: 'mcq' as const,
			dbConnectMs: 0,
			poolQueryMs: 0
		};
		const bank = new QuestionBank({
			logScope: 'test',
			countActive: async () => 0,
			findRandom: async (input) => {
				input.onDatabaseInit?.(7);
				return { questionId: 'hit' };
			},
			serveCached: async (doc) => ({ cached: true, questionId: doc.questionId })
		});

		const outcome = await bank.get('AP Biology', 'Unit 1', { metrics });

		expect(outcome.status).toBe('found');
		expect(metrics.dbConnectMs).toBe(7);
		expect(metrics.poolQueryMs).toBeGreaterThanOrEqual(0);
	});

	it('serves a batch through the batch selector and preserves exclusions metadata', async () => {
		const findRandomBatch = vi.fn(async () => [
			{ questionId: 'q-1', randomKey: 0.2 },
			{ questionId: 'q-2', randomKey: 0.8 }
		]);
		const bank = new QuestionBank({
			logScope: 'test',
			countActive: async () => 2,
			findRandom: async () => null,
			findRandomBatch,
			serveCached: (doc) => ({ cached: true, questionId: doc.questionId })
		});

		const outcome = await bank.getMany('AP Biology', 'Unit 1', 2, {
			excludeQuestionIds: ['old']
		});

		expect(outcome).toEqual({
			status: 'found',
			results: [
				{ cached: true, questionId: 'q-1' },
				{ cached: true, questionId: 'q-2' }
			],
			exclusionsReset: false
		});
		expect(findRandomBatch).toHaveBeenCalledOnce();
	});

	it('reuses a cached pool slice across consecutive get() calls', async () => {
		const findRandomBatch = vi.fn(async () => [
			{ questionId: 'q-1', randomKey: 0.2 },
			{ questionId: 'q-2', randomKey: 0.8 }
		]);
		const findRandom = vi.fn(async () => null);
		const bank = new QuestionBank({
			logScope: 'cache-test',
			countActive: async () => 2,
			findRandom,
			findRandomBatch,
			serveCached: (doc) => ({ cached: true, questionId: doc.questionId })
		});

		const first = await bank.get('AP Biology', 'Unit 1');
		const second = await bank.get('AP Biology', 'Unit 1');

		expect(first.status).toBe('found');
		expect(second.status).toBe('found');
		expect(findRandomBatch).toHaveBeenCalledOnce();
		expect(findRandom).not.toHaveBeenCalled();
	});

	it('falls back to the live lookup when every cached id is excluded', async () => {
		const findRandomBatch = vi.fn(async () => [{ questionId: 'cached', randomKey: 0.2 }]);
		const findRandom = vi.fn(async (input: { excludeQuestionIds: string[] }) =>
			input.excludeQuestionIds.includes('fresh') ? null : { questionId: 'fresh', randomKey: 0.9 }
		);
		const bank = new QuestionBank({
			logScope: 'cache-fallback',
			countActive: async () => 2,
			findRandom,
			findRandomBatch,
			serveCached: (doc) => ({ cached: true, questionId: doc.questionId })
		});

		const warmed = await bank.get('AP Biology', 'Unit 1');
		expect(warmed.status).toBe('found');
		if (warmed.status === 'found') expect(warmed.result.questionId).toBe('cached');

		const outcome = await bank.get('AP Biology', 'Unit 1', {
			excludeQuestionIds: ['cached']
		});
		expect(outcome.status).toBe('found');
		if (outcome.status === 'found') {
			expect(outcome.exclusionsReset).toBe(false);
			expect(outcome.result.questionId).toBe('fresh');
		}
		expect(findRandomBatch).toHaveBeenCalledOnce();
		expect(findRandom).toHaveBeenCalled();
	});

	it('does not issue a follow-up lookup when the batch slice is empty', async () => {
		const findRandomBatch = vi.fn(async (): Promise<FakeDoc[]> => []);
		const findRandom = vi.fn(async () => null);
		const bank = new QuestionBank({
			logScope: 'empty-slice',
			countActive: async () => 0,
			findRandom,
			findRandomBatch,
			serveCached: (doc) => ({ cached: true, questionId: doc.questionId })
		});

		await expect(bank.get('AP Biology', 'Unit 1')).resolves.toMatchObject({ status: 'warming' });
		expect(findRandomBatch).toHaveBeenCalledOnce();
		expect(findRandom).not.toHaveBeenCalled();
	});
});
