import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findActiveQuestionsForQuizMock, findCachedQuestionsMock, refillMock } = vi.hoisted(() => ({
	findActiveQuestionsForQuizMock: vi.fn(),
	findCachedQuestionsMock: vi.fn(),
	refillMock: vi.fn()
}));

vi.mock('#lib/question-bank/pool-refill-queue.server.js', () => ({
	requestPoolRefill: refillMock
}));

vi.mock('#lib/server/logger.js', () => ({
	logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }
}));

vi.mock('#lib/question-bank/mcq/repository.server.js', async (importOriginal) => {
	const actual =
		await importOriginal<typeof import('#lib/question-bank/mcq/repository.server.js')>();
	return {
		...actual,
		findActiveQuestionsForQuiz: findActiveQuestionsForQuizMock,
		findCachedQuestions: findCachedQuestionsMock
	};
});

vi.mock('#lib/question-bank/mcq/stimulus-policy.js', () => ({
	isStimulusPolicyEnabledForUnit: (
		policy: { setsEnabled: boolean; enabledUnits?: string[] },
		unit?: string
	) => {
		if (!policy.setsEnabled) return false;
		if (policy.enabledUnits?.length) return policy.enabledUnits.includes(unit ?? '');
		return true;
	},
	getStimulusPolicy: () => ({
		version: 1,
		enabledUnits: ['Unit 1'],
		quizTargetQuestionPercent: 100,
		targetBasis: 'product-calibrated',
		setSizeBasis: 'product-calibrated',
		setsEnabled: true,
		allowDiscreteDiagrams: true,
		allowedDiscreteDiagramTypes: ['data-plot'],
		defaultProfileIds: ['shared'],
		profiles: [
			{
				id: 'shared',
				minChildren: 2,
				targetChildren: 4,
				maxChildren: 4,
				allowedModes: ['text'],
				diagramTypes: ['data-plot'],
				weight: 1
			}
		]
	})
}));

import {
	assembleMcqQuiz,
	requestQuizRefill,
	resolveQuizUnits
} from '#lib/question-bank/mcq/quiz-assembler.server.js';
import { getUnitsForCourse } from '#lib/catalog/courses.js';
import { logger } from '#lib/server/logger.js';

function question(id: string, position?: number) {
	return {
		questionId: id,
		randomKey: 0.1,
		active: true,
		contentHash: id,
		createdAt: new Date(),
		updatedAt: new Date(),
		course: 'AP Biology',
		unit: 'Unit 1',
		mainTopic: 'Topic',
		topicsCovered: 'Topic',
		question: `Question ${id}`,
		diagramSpec: null,
		hasDiagram: false,
		optionA: 'A',
		optionB: 'B',
		optionC: 'C',
		optionD: 'D',
		correctAnswer: 'A' as const,
		explanation: 'Explanation',
		stimulus: {
			text: 'Shared passage',
			diagramSpec: null,
			provenance: 'ai-generated-original' as const
		},
		stimulusId: position === undefined ? null : '00000000-0000-4000-8000-000000000001',
		stimulusPosition: position ?? null,
		stimulusQuestionCount: position === undefined ? null : 4
	};
}

describe('assembleMcqQuiz', () => {
	beforeEach(() => {
		findActiveQuestionsForQuizMock.mockReset();
		findCachedQuestionsMock.mockReset();
		findCachedQuestionsMock.mockResolvedValue([]);
	});

	it('truncates a shared set to the remaining exact quiz capacity', async () => {
		findActiveQuestionsForQuizMock.mockResolvedValue([
			question('q0', 0),
			question('q1', 1),
			question('q2', 2),
			question('q3', 3)
		]);
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const result = await assembleMcqQuiz(
			{ course: 'AP Biology', unit: 'Unit 1', count: 2 },
			{ globalFlagEnabled: true }
		);
		expect(result.questions).toHaveLength(2);
		expect(result.questions.map((item) => item.questionId)).toEqual(['q0', 'q1']);
		expect(result.metrics.truncatedSetCount).toBe(1);
		vi.restoreAllMocks();
	});

	it('keeps a standalone stimulus question independently selectable', async () => {
		findActiveQuestionsForQuizMock.mockResolvedValue([question('standalone')]);
		const result = await assembleMcqQuiz(
			{ course: 'AP Biology', unit: 'Unit 1', count: 1 },
			{ globalFlagEnabled: true }
		);
		expect(result.questions[0]?.hasStimulus).toBe(true);
		expect(result.metrics.stimulusSetCount).toBe(0);
	});

	it.each([
		{ type: 'data-plot', accessibleDescription: 'A legacy graph.' },
		{
			type: 'svg',
			diagramType: 'data-plot',
			accessibleDescription: 'A generated graph.',
			svg: '<svg />',
			width: 400,
			height: 200
		}
	])('serves supported old and new diagram formats', async (diagramSpec) => {
		const base = question('diagram');
		findActiveQuestionsForQuizMock.mockResolvedValue([
			{ ...base, hasDiagram: true, stimulus: { ...base.stimulus, diagramSpec } }
		]);
		const result = await assembleMcqQuiz(
			{ course: 'AP Biology', unit: 'Unit 1', count: 1 },
			{ globalFlagEnabled: true }
		);
		expect(result.questions[0]?.questionId).toBe('diagram');
	});

	it('serves a standalone SVG type outside the shared stimulus profile', async () => {
		const base = question('standalone-svg');
		findActiveQuestionsForQuizMock.mockResolvedValue([
			{
				...base,
				course: 'AP Calculus AB',
				stimulus: null,
				hasDiagram: true,
				diagramSpec: {
					type: 'svg',
					diagramType: 'geometry-diagram',
					accessibleDescription: 'A rectangle under a curve.',
					svg: '<svg />',
					width: 400,
					height: 200
				}
			}
		]);
		const result = await assembleMcqQuiz(
			{ course: 'AP Calculus AB', unit: 'Unit 1', count: 1 },
			{ globalFlagEnabled: true }
		);
		expect(result.questions[0]?.questionId).toBe('standalone-svg');
	});

	it('takes a contiguous ordered slice when a set is truncated', async () => {
		findActiveQuestionsForQuizMock.mockResolvedValue([
			question('q0', 0),
			question('q1', 1),
			question('q2', 2),
			question('q3', 3)
		]);
		vi.spyOn(Math, 'random').mockReturnValue(0.99);
		const result = await assembleMcqQuiz(
			{ course: 'AP Biology', unit: 'Unit 1', count: 2 },
			{ globalFlagEnabled: true }
		);
		expect(result.questions.map((item) => item.questionId)).toEqual(['q2', 'q3']);
		vi.restoreAllMocks();
	});

	it('serves the available pool when it is smaller than the requested count', async () => {
		findActiveQuestionsForQuizMock.mockResolvedValue([question('only')]);
		const result = await assembleMcqQuiz(
			{ course: 'AP Biology', unit: 'Unit 1', count: 10 },
			{ globalFlagEnabled: true }
		);
		expect(result.questions).toHaveLength(1);
		expect(result.questions[0]?.questionId).toBe('only');
		expect(result.metrics).toMatchObject({
			requestedCount: 10,
			selectedCount: 1
		});
	});

	it('throws POOL_WARMING when the unit has no servable questions', async () => {
		findActiveQuestionsForQuizMock.mockResolvedValue([]);
		await expect(
			assembleMcqQuiz(
				{ course: 'AP Biology', unit: 'Unit 1', count: 10 },
				{ globalFlagEnabled: true }
			)
		).rejects.toMatchObject({
			name: 'QuizPoolWarmingError',
			code: 'POOL_WARMING',
			availableCount: 0
		});
	});

	it('reuses missed questions when a follow-up has no unused items in the unit', async () => {
		findCachedQuestionsMock.mockResolvedValue([question('missed')]);
		findActiveQuestionsForQuizMock
			.mockResolvedValueOnce([])
			.mockResolvedValueOnce([question('missed')]);
		const result = await assembleMcqQuiz(
			{
				course: 'AP Biology',
				unit: 'Unit 1',
				count: 5,
				focusQuestionIds: ['missed'],
				excludeQuestionIds: ['missed', 'correct']
			},
			{ globalFlagEnabled: true }
		);
		expect(result.questions.map((item) => item.questionId)).toEqual(['missed']);
		expect(findActiveQuestionsForQuizMock).toHaveBeenCalledTimes(2);
		expect(findActiveQuestionsForQuizMock.mock.calls[1]?.[0]).toMatchObject({
			excludeQuestionIds: ['correct']
		});
	});

	it('throws FOLLOW_UP_EMPTY when a follow-up still has nothing after reusing missed items', async () => {
		findCachedQuestionsMock.mockResolvedValue([question('missed')]);
		findActiveQuestionsForQuizMock.mockResolvedValue([]);
		await expect(
			assembleMcqQuiz(
				{
					course: 'AP Biology',
					unit: 'Unit 1',
					count: 3,
					focusQuestionIds: ['missed'],
					excludeQuestionIds: ['missed']
				},
				{ globalFlagEnabled: true }
			)
		).rejects.toMatchObject({
			name: 'QuizPoolWarmingError',
			code: 'FOLLOW_UP_EMPTY',
			availableCount: 0,
			message: 'No follow-up questions are available from the missed units right now.'
		});
	});

	it('serves existing stimulus questions from units outside the generation allowlist', async () => {
		findActiveQuestionsForQuizMock.mockResolvedValue([{ ...question('u4', 0), unit: 'Unit 4' }]);
		const result = await assembleMcqQuiz(
			{ course: 'AP Biology', unit: 'Unit 4', count: 1 },
			{ globalFlagEnabled: true }
		);
		expect(result.questions[0]?.questionId).toBe('u4');
		expect(result.metrics.stimulusTargetQuestionCount).toBe(0);
		expect(logger.info).toHaveBeenCalledWith(
			'Quiz stimulus target deviation',
			expect.objectContaining({
				course: 'AP Biology',
				unit: 'Unit 4',
				stimulusTargetQuestionCount: 0,
				stimulusQuestionCount: 1,
				stimulusTargetDeviation: 1
			})
		);
	});
});

describe('resolveQuizUnits', () => {
	const biologyUnits = getUnitsForCourse('AP Biology');

	it('expands empty and All Units selections across the catalog', () => {
		expect(resolveQuizUnits('AP Biology', '')).toEqual(biologyUnits);
		expect(resolveQuizUnits('AP Biology', 'All Units')).toEqual(biologyUnits);
	});

	it('keeps a named unit as a single bucket', () => {
		expect(resolveQuizUnits('AP Biology', biologyUnits[0])).toEqual([biologyUnits[0]]);
	});
});

describe('requestQuizRefill', () => {
	it('reports success when at least one refill request succeeds', async () => {
		refillMock
			.mockReset()
			.mockRejectedValueOnce(new Error('queue unavailable'))
			.mockResolvedValue(undefined);
		expect(await requestQuizRefill('AP Biology', '', [0, 1])).toBe(true);
		expect(refillMock).toHaveBeenCalledTimes(2);
	});
});
