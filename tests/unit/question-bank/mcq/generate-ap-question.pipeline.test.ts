import { beforeEach, describe, expect, it, vi } from 'vitest';

const { aiCallMock, generateMock, generateSvgMock, infoMock, ToolLoopAgentMock } = vi.hoisted(
	() => {
		const aiCallMock = vi.fn(() => () => {});
		const generateMock = vi.fn();
		const generateSvgMock = vi.fn();
		const infoMock = vi.fn();
		const ToolLoopAgentMock = vi.fn(function (settings: unknown) {
			const model = (settings as { model: { modelId: string } }).model.modelId;
			return { generate: model === 'google/gemini-helium' ? generateMock : generateSvgMock };
		});
		return { aiCallMock, generateMock, generateSvgMock, infoMock, ToolLoopAgentMock };
	}
);

vi.mock('$app/env/private', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	AI_GATEWAY_API_KEY: 'test-key'
}));

vi.mock('ai', async (importOriginal) => {
	const actual = await importOriginal<typeof import('ai')>();
	return {
		...actual,
		ToolLoopAgent: ToolLoopAgentMock
	};
});

vi.mock('#lib/server/logger.js', () => ({
	logger: {
		aiCall: aiCallMock,
		error: vi.fn(),
		info: infoMock,
		warn: vi.fn()
	}
}));

import { createSvgTools } from '#lib/question-bank/mcq/diagram-tools.server.js';
import {
	generateAPQuestion,
	generateAPStimulusSet
} from '#lib/question-bank/mcq/generation.server.js';

const validGeneratedQuestion = {
	question: 'Which agricultural practice is most associated with intensive subsistence farming?',
	optionA: 'Nomadic herding across arid steppes',
	optionB: 'Wet-rice cultivation on small plots',
	optionC: 'Ranching on extensive grasslands',
	optionD: 'Plantation monoculture for export',
	correctAnswer: 'B' as const,
	explanation: 'Intensive subsistence farming often centers on wet-rice cultivation.',
	mainTopic: 'Intensive subsistence agriculture',
	topicsCovered: 'Intensive subsistence agriculture and wet-rice farming patterns',
	diagram: null
};

describe('MCQ live generation pipeline', () => {
	beforeEach(() => {
		aiCallMock.mockClear();
		generateMock.mockReset();
		generateSvgMock.mockReset();
		infoMock.mockClear();
		ToolLoopAgentMock.mockClear();
	});

	it('runs generateAPQuestion end-to-end without S3 persistence', async () => {
		generateMock.mockResolvedValue({
			output: validGeneratedQuestion,
			usage: { inputTokens: 10, outputTokens: 20 }
		});

		const result = await generateAPQuestion({
			course: 'AP Human Geography',
			unit: 'Unit 5: Agriculture and Rural Land-Use Patterns and Processes'
		});

		expect(generateMock).toHaveBeenCalledTimes(1);
		expect(result.questionId).toEqual(expect.any(String));
		expect(result.answer.mainTopic).toBe(validGeneratedQuestion.mainTopic);
		expect(result.provider).toBe('ai');
		expect(result.model).toBe('google/gemini-helium');
		expect(ToolLoopAgentMock.mock.calls[0][0]).toMatchObject({
			providerOptions: { google: { thinkingConfig: { thinkingLevel: 'minimal' } } }
		});
		expect(result.timing?.generationMs).toBeGreaterThanOrEqual(0);
		expect(result.timing?.persistenceMs).toBeGreaterThanOrEqual(0);
	});

	it('returns a generated id without persisting the question', async () => {
		generateMock.mockResolvedValue({
			output: validGeneratedQuestion,
			usage: { inputTokens: 1, outputTokens: 1 }
		});

		const result = await generateAPQuestion({
			course: 'AP Biology',
			unit: 'Unit 1'
		});

		expect(result).toMatchObject({ answer: validGeneratedQuestion });
		expect(result.questionId).toEqual(expect.any(String));
		expect(result.timing?.persistenceMs).toBe(0);
	});

	it('generates and attaches a sanitized SVG to a shared stimulus', async () => {
		const child = {
			question: 'Which condition has the greater rate?',
			optionA: 'A',
			optionB: 'B',
			optionC: 'Equal',
			optionD: 'Unknown',
			correctAnswer: 'B' as const,
			explanation: 'B has a greater rate.',
			mainTopic: 'Reaction rates',
			topicsCovered: 'Comparing reaction rates'
		};
		generateSvgMock.mockResolvedValue({
			text: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200"><text x="20" y="30">Rate</text></svg>'
		});
		generateMock.mockImplementation(async () => {
			const settings = ToolLoopAgentMock.mock.calls[0][0] as {
				tools: { describe_svg: { execute: (input: unknown) => Promise<{ reference: string }> } };
			};
			const { reference } = await settings.tools.describe_svg.execute({
				description: 'Graph of rate.',
				accessibleDescription: 'A graph of rate.',
				diagramType: 'data-plot'
			});
			return {
				output: {
					stimulus: { text: 'Compare the rates.', diagram: reference },
					questions: [child, child, child]
				},
				usage: { inputTokens: 10, outputTokens: 20 }
			};
		});
		const result = await generateAPStimulusSet({
			course: 'AP Chemistry',
			unit: 'Unit 1: Atomic Structure and Properties',
			childCount: 3,
			mode: 'diagram',
			stimulusQuestionsEnabled: true
		});
		expect(result.answer.diagram).toMatchObject({
			type: 'svg',
			diagramType: 'data-plot',
			accessibleDescription: 'A graph of rate.'
		});
		expect(ToolLoopAgentMock).toHaveBeenCalledWith(
			expect.objectContaining({
				model: expect.objectContaining({ modelId: 'openai/gpt-6.1-terra' }),
				providerOptions: {
					openai: { reasoningEffort: 'low', promptCacheOptions: { mode: 'explicit' } },
					gateway: { only: ['openai'] }
				}
			})
		);
	});

	it('fails without falling back to another model when SVG generation fails', async () => {
		generateSvgMock.mockResolvedValue({ text: '<script />' });
		const registry = createSvgTools(['data-plot']);
		const result = await registry.tools.describe_svg.execute({
			description: 'Graph of rate.',
			accessibleDescription: 'A graph.',
			diagramType: 'data-plot'
		});
		expect(result).toHaveProperty('error');
		expect(generateSvgMock).toHaveBeenCalledTimes(1);
	});

	it('rejects a stimulus when Examfig cannot render its diagram', async () => {
		const child = {
			question: 'Which region is represented?',
			optionA: 'Region A',
			optionB: 'Region B',
			optionC: 'Region C',
			optionD: 'Region D',
			correctAnswer: 'A' as const,
			explanation: 'The diagram identifies Region A.',
			mainTopic: 'Maps',
			topicsCovered: 'Map interpretation'
		};
		generateMock.mockResolvedValue({
			output: {
				stimulus: {
					text: null,
					diagram: JSON.stringify({
						type: 'map',
						accessibleDescription: 'A map with no region definitions.'
					})
				},
				questions: [child, child, child]
			},
			usage: { inputTokens: 10, outputTokens: 20 }
		});

		await expect(
			generateAPStimulusSet({
				course: 'AP Human Geography',
				unit: 'Unit 1: Thinking Geographically',
				childCount: 3,
				mode: 'diagram',
				stimulusQuestionsEnabled: true
			})
		).rejects.toThrow('Unknown generated stimulus diagram reference');
	});
});
