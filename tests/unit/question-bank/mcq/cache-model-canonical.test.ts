import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	database: {
		insert: vi.fn(),
		transaction: vi.fn()
	},
	tx: {
		insert: vi.fn()
	}
}));

vi.mock('#lib/server/neon/db.js', () => ({
	getNeonDatabase: () => mocks.database
}));

vi.mock('#lib/server/neon/schema.js', () => ({
	mcqQuestions: { name: 'mcqQuestions' },
	questionRecentTopics: { name: 'questionRecentTopics' },
	questionRegistry: { questionId: 'questionRegistry.questionId', name: 'questionRegistry' }
}));

import { createCanonicalMcqQuestion } from '#lib/question-bank/mcq/repository.server.js';

const sampleQuestion = {
	questionId: 'mcq-1',
	course: 'AP Biology',
	unit: 'Unit 1',
	contentHash: 'hash-1',
	topicsCovered: ' Cell signaling ',
	question: 'What is a receptor? ',
	optionA: 'A',
	optionB: 'B',
	optionC: 'C',
	optionD: 'D',
	correctAnswer: 'A' as const,
	explanation: 'Because.',
	randomKey: 0.42,
	active: true
};

function makeInsertBuilder(table: unknown) {
	const builder = {
		table,
		values: vi.fn(),
		onConflictDoUpdate: vi.fn(),
		returning: vi.fn()
	};
	builder.values.mockReturnValue(builder);
	builder.onConflictDoUpdate.mockReturnValue(builder);
	builder.returning.mockResolvedValue([
		{
			questionId: sampleQuestion.questionId,
			data: {
				course: sampleQuestion.course,
				unit: sampleQuestion.unit,
				topicsCovered: 'Cell signaling',
				question: sampleQuestion.question,
				diagramSpec: null,
				hasDiagram: false,
				optionA: sampleQuestion.optionA,
				optionB: sampleQuestion.optionB,
				optionC: sampleQuestion.optionC,
				optionD: sampleQuestion.optionD,
				correctAnswer: sampleQuestion.correctAnswer,
				explanation: sampleQuestion.explanation
			},
			contentHash: sampleQuestion.contentHash,
			randomKey: sampleQuestion.randomKey,
			active: sampleQuestion.active,
			createdAt: new Date('2026-01-01T00:00:00.000Z'),
			updatedAt: new Date('2026-01-01T00:00:00.000Z')
		}
	]);
	return builder;
}

describe('canonical MCQ persistence', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.tx.insert.mockImplementation((table: unknown) => makeInsertBuilder(table));
		mocks.database.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
			fn(mocks.tx)
		);
	});

	it('writes registry, MCQ, and non-empty recent topic in one transaction', async () => {
		const result = await createCanonicalMcqQuestion(sampleQuestion);

		expect(mocks.database.transaction).toHaveBeenCalledOnce();
		expect(mocks.tx.insert).toHaveBeenCalledTimes(3);

		const registry = mocks.tx.insert.mock.results[0]?.value as ReturnType<typeof makeInsertBuilder>;
		const mcq = mocks.tx.insert.mock.results[1]?.value as ReturnType<typeof makeInsertBuilder>;
		const recentTopic = mocks.tx.insert.mock.results[2]?.value as ReturnType<
			typeof makeInsertBuilder
		>;

		expect(registry.table).toEqual({
			name: 'questionRegistry',
			questionId: 'questionRegistry.questionId'
		});
		expect(registry.values).toHaveBeenCalledWith(
			expect.objectContaining({ questionId: 'mcq-1', kind: 'mcq', contentLength: 20 })
		);
		expect(mcq.values).toHaveBeenCalledWith(
			expect.objectContaining({
				questionId: 'mcq-1',
				data: expect.objectContaining({
					course: 'AP Biology',
					unit: 'Unit 1',
					topicsCovered: 'Cell signaling'
				})
			})
		);
		expect(recentTopic.values).toHaveBeenCalledWith(
			expect.objectContaining({
				kind: 'mcq',
				course: 'AP Biology',
				unit: 'Unit 1',
				topicsCovered: 'Cell signaling',
				questionId: 'mcq-1'
			})
		);
		expect(result).toMatchObject({ questionId: 'mcq-1' });
	});

	it('keeps blank recent topics out of the transaction', async () => {
		await createCanonicalMcqQuestion({ ...sampleQuestion, topicsCovered: '   ' });

		expect(mocks.tx.insert).toHaveBeenCalledTimes(2);
	});

	it('propagates a duplicate failure from the atomic transaction', async () => {
		const duplicate = { code: '23505' };
		mocks.database.transaction.mockRejectedValueOnce(duplicate);

		await expect(createCanonicalMcqQuestion(sampleQuestion)).rejects.toBe(duplicate);
		expect(mocks.database.transaction).toHaveBeenCalledOnce();
	});
});
