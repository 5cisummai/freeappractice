import { beforeEach, describe, expect, it, vi } from 'vitest';

const { createCanonicalMcqQuestion, generateAPQuestion, getRecentTopics } = vi.hoisted(() => ({
	createCanonicalMcqQuestion: vi.fn(),
	generateAPQuestion: vi.fn(),
	getRecentTopics: vi.fn(async () => [])
}));

vi.mock('#lib/question-bank/mcq/repository.server.js', () => ({
	createCanonicalMcqQuestion,
	newPoolRandomKey: () => 0.42
}));

vi.mock('#lib/question-bank/mcq/generation.server.js', () => ({
	generateAPQuestion
}));

vi.mock('#lib/question-bank/recent-topic.server.js', () => ({
	getRecentTopics
}));

vi.mock('#lib/server/logger.js', () => ({
	logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }
}));

vi.mock('#lib/flags.js', () => ({
	isStimulusQuestionsEnabled: vi.fn()
}));

import { isStimulusQuestionsEnabled } from '#lib/flags.js';
import { generateQuestionForPool } from '#lib/question-bank/mcq/write.server.js';

const sampleAnswer = {
	question: 'What is photosynthesis?',
	optionA: 'A',
	optionB: 'B',
	optionC: 'C',
	optionD: 'D',
	correctAnswer: 'A' as const,
	explanation: 'Because light.',
	topicsCovered: 'energy'
};

describe('generateQuestionForPool duplicate insertion', () => {
	beforeEach(() => {
		createCanonicalMcqQuestion.mockReset();
		generateAPQuestion.mockReset();
		getRecentTopics.mockClear();
	});

	it('marks skippedDuplicate when Postgres reports a unique violation', async () => {
		generateAPQuestion.mockResolvedValueOnce({
			answer: sampleAnswer,
			questionId: 'q-dup-1',
			provider: 'openai',
			model: 'test',
			timing: { generationMs: 10, persistenceMs: 5 }
		});
		createCanonicalMcqQuestion.mockRejectedValueOnce({ code: '23505' });

		const result = await generateQuestionForPool('AP Biology', 'Unit 1');

		expect(result.skippedDuplicate).toBe(true);
		expect(result.questionId).toBe('q-dup-1');
		expect(createCanonicalMcqQuestion).toHaveBeenCalledOnce();
	});

	it('rethrows non-duplicate insert failures', async () => {
		generateAPQuestion.mockResolvedValueOnce({
			answer: sampleAnswer,
			questionId: 'q-fail-1',
			provider: 'openai',
			model: 'test',
			timing: { generationMs: 10, persistenceMs: 5 }
		});
		createCanonicalMcqQuestion.mockRejectedValueOnce(new Error('pool write failed'));

		await expect(generateQuestionForPool('AP Biology', 'Unit 1')).rejects.toThrow(
			'pool write failed'
		);
	});

	it.each([true, false])('uses the SVG flag (%s) outside the stimulus pilot', async (enabled) => {
		vi.mocked(isStimulusQuestionsEnabled).mockResolvedValueOnce(enabled);
		generateAPQuestion.mockResolvedValueOnce({
			answer: sampleAnswer,
			questionId: 'q-calculus',
			provider: 'openai',
			model: 'test',
			timing: { generationMs: 10, persistenceMs: 5 }
		});
		createCanonicalMcqQuestion.mockResolvedValueOnce({ questionId: 'q-calculus' });

		await generateQuestionForPool('AP Calculus AB', 'Unit 1', []);

		expect(generateAPQuestion).toHaveBeenCalledWith(
			expect.objectContaining({ diagramsEnabled: enabled })
		);
	});

	it('does not fetch recent topics when a preloaded list is provided', async () => {
		generateAPQuestion.mockResolvedValueOnce({
			answer: sampleAnswer,
			questionId: 'q-preload-1',
			provider: 'openai',
			model: 'test',
			timing: { generationMs: 10, persistenceMs: 5 }
		});
		createCanonicalMcqQuestion.mockResolvedValueOnce({ questionId: 'q-preload-1' });

		await generateQuestionForPool('AP Biology', 'Unit 1', []);

		expect(getRecentTopics).not.toHaveBeenCalled();
		expect(generateAPQuestion).toHaveBeenCalledWith(expect.objectContaining({ recentTopics: [] }));
	});
});
