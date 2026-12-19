import { afterEach, expect, it, vi } from 'vitest';
import { apiFetch } from '#lib/client/api.js';
import { createFrqCore } from '#lib/components/questions/v2/frq-core.svelte.js';
import { createQuestionCore } from '#lib/components/questions/v2/question-core.svelte.js';
import {
	requestFrqQuestionById,
	requestMcqQuestionById
} from '#lib/question-bank/request.client.js';
import type { PublicFrqQuestion } from '#lib/question-bank/frq/types.js';

vi.mock(import('#lib/client/api.js'), async (original) => ({
	...(await original()),
	apiFetch: vi.fn()
}));
vi.mock(import('#lib/question-bank/request.client.js'), async (original) => ({
	...(await original()),
	requestMcqQuestionById: vi.fn(),
	requestFrqQuestionById: vi.fn()
}));

afterEach(() => vi.resetAllMocks());

it('ignores a late MCQ response and checks the current selection once', async () => {
	const requests = vi.mocked(requestMcqQuestionById);
	type Result = Awaited<ReturnType<typeof requestMcqQuestionById>>;
	function result(questionId: string): Result {
		return {
			question: {
				questionId,
				prompt: questionId,
				options: [{ id: 'A', label: 'A', text: 'Choice' }],
				correctAnswer: 'A',
				hasStimulus: false
			},
			source: 'cached',
			latencyMs: 0,
			exclusionsReset: false
		};
	}
	let finishOld!: (value: Result) => void;
	requests
		.mockReturnValueOnce(
			new Promise((resolve) => {
				finishOld = resolve;
			})
		)
		.mockResolvedValueOnce(result('current'));
	const core = createQuestionCore();
	const scope = { course: 'AP Biology', unit: '' };
	const old = core.load({ ...scope, questionId: 'old' });
	await core.load({ ...scope, questionId: 'current' });
	finishOld(result('old'));
	await old;

	core.select('invalid');
	expect(core.check()).toBeNull();
	core.select('A');
	expect(core.check()).toMatchObject({ questionId: 'current', isCorrect: true });
	expect(core.check()).toBeNull();
});

it('retries grading with the same submission after a transport failure', async () => {
	const questionId = 'd183ea1d-b83d-4527-8ca3-a3a314a399ba';
	vi.mocked(requestFrqQuestionById).mockResolvedValueOnce({
		question: { questionId, responseMode: 'parts', parts: [{ id: 'a' }] } as PublicFrqQuestion,
		source: 'cached',
		latencyMs: 0,
		exclusionsReset: false
	});
	const fetch = vi.mocked(apiFetch);
	fetch
		.mockRejectedValueOnce(new Error('Connection lost'))
		.mockResolvedValueOnce(Response.json({ attempt: { id: 'graded-attempt' } }));

	const core = createFrqCore();
	await core.load({ course: 'AP Biology', unit: '', questionId });
	core.setResponse('invalid', 'Ignore this');
	core.setResponse('a', 'My response');
	expect(await core.submit()).toBeNull();
	expect(core.responses).toEqual({ a: 'My response' });
	expect(await core.submit()).toMatchObject({ id: 'graded-attempt' });
	expect(fetch.mock.calls[0]?.[1]?.body).toBe(fetch.mock.calls[1]?.[1]?.body);
});
