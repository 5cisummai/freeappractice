import { beforeEach, expect, it, vi } from 'vitest';
import { frqQuestions, mcqQuestions, questionQuality } from '#lib/server/neon/schema.js';

const writes = vi.hoisted(() => ({
	registryRows: [] as Array<{ questionId: string }>,
	inserts: [] as unknown[],
	mcqUpdates: [] as unknown[],
	frqUpdates: [] as unknown[],
	transaction: vi.fn(async (fn: (tx: unknown) => Promise<void>) => {
		await fn({
			insert: (table: unknown) => ({
				values: (values: unknown) => {
					if (table === questionQuality) writes.inserts.push(values);
					return { onConflictDoUpdate: async () => 'upsert' };
				}
			}),
			update: (table: unknown) => ({
				set: (values: unknown) => ({
					where: async () => {
						if (table === mcqQuestions) writes.mcqUpdates.push(values);
						if (table === frqQuestions) writes.frqUpdates.push(values);
						return 'update';
					}
				})
			})
		});
	})
}));

vi.mock('#lib/server/neon/db.js', () => ({
	getNeonDatabase: () => ({
		select: () => ({
			from: () => ({
				where: () => ({
					limit: async () => writes.registryRows
				})
			})
		}),
		transaction: writes.transaction
	})
}));

import { labelQuestion } from '#lib/question-bank/quality/service.server.js';

beforeEach(() => {
	writes.registryRows = [{ questionId: 'question-1' }];
	writes.inserts.length = 0;
	writes.mcqUpdates.length = 0;
	writes.frqUpdates.length = 0;
	writes.transaction.mockClear();
});

it('labels a question bad and deactivates serving rows', async () => {
	await labelQuestion({
		questionId: 'question-1',
		verdict: 'bad',
		notes: 'Wrong answer key',
		reviewerId: 'reviewer-1'
	});

	expect(writes.inserts).toEqual([
		expect.objectContaining({
			questionId: 'question-1',
			finalVerdict: 'bad',
			notes: 'Wrong answer key',
			reviewerId: 'reviewer-1'
		})
	]);
	expect(writes.mcqUpdates).toEqual([{ active: false }]);
	expect(writes.frqUpdates).toEqual([{ active: false }]);
	expect(writes.transaction).toHaveBeenCalledOnce();
});

it('labels a question good and reactivates serving rows', async () => {
	await labelQuestion({
		questionId: 'question-1',
		verdict: 'good',
		notes: '',
		reviewerId: 'reviewer-1'
	});

	expect(writes.inserts).toEqual([
		expect.objectContaining({
			questionId: 'question-1',
			finalVerdict: 'good'
		})
	]);
	expect(writes.mcqUpdates).toEqual([{ active: true }]);
	expect(writes.frqUpdates).toEqual([{ active: true }]);
});

it('rejects labels for questions that are not in the registry', async () => {
	writes.registryRows = [];

	await expect(
		labelQuestion({
			questionId: 'missing',
			verdict: 'bad',
			notes: '',
			reviewerId: 'reviewer-1'
		})
	).rejects.toThrow('Question not found');
	expect(writes.transaction).not.toHaveBeenCalled();
});
