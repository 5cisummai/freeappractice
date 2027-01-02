import { beforeEach, expect, it, vi } from 'vitest';
import { POST } from '../../../src/routes/api/dickie/live/summary/+server.js';
import { recapToken, recapId } from '#lib/dickie/live.server.js';
import { millicreditsFromUsd, usdFromLanguageModelUsage } from '#lib/dickie/usage/credits.js';

const mocks = vi.hoisted(() => ({
	commit: vi.fn(),
	generate: vi.fn(),
	release: vi.fn(),
	settleSuccess: vi.fn(),
	settleFailure: vi.fn(),
	releaseHold: vi.fn()
}));
vi.mock('$app/env/private', () => ({
	OPENAI_API_KEY: 'test',
	DICKIE_VOICE_IDS: '',
	AI_GATEWAY_BASE_URL: undefined
}));
vi.mock('ai', async (original) => ({
	...(await original<typeof import('ai')>()),
	generateText: mocks.generate
}));
vi.mock('#lib/auth/route-helpers.server.js', () => ({
	withAuthedHandler:
		(handler: (event: unknown, userId: string) => Promise<Response>) => (event: unknown) =>
			handler(event, 'student')
}));
vi.mock('#lib/dickie/access.server.js', () => ({
	authorizeFeatureRequest: async () => ({ allowed: true, plan: 'super' })
}));
vi.mock('#lib/tutor/rate-limit.server.js', () => ({
	limitDickie: async () => ({ allowed: true })
}));
vi.mock('#lib/dickie/conversation.server.js', () => ({
	beginTurn: async () => ({
		load: async () => [{ position: 8 }],
		commit: mocks.commit,
		release: mocks.release
	}),
	readHistory: async () => ({ messages: [] })
}));
vi.mock('#lib/dickie/live-hold.server.js', () => ({
	settleLiveHoldSuccess: mocks.settleSuccess,
	settleLiveHoldFailure: mocks.settleFailure,
	releaseLiveHold: mocks.releaseHold
}));

beforeEach(() => {
	vi.clearAllMocks();
});

function recap(body: Record<string, unknown> = {}) {
	const token = recapToken('student');
	const request = new Request('https://example.org/api/dickie/live/summary', {
		method: 'POST',
		body: JSON.stringify({ token, transcript: 'You: Explain mitosis', ...body })
	});
	return { token, response: POST({ request } as Parameters<typeof POST>[0]) };
}

it('appends the recap to the current conversation without saving the transcript', async () => {
	const usage = {
		inputTokens: 1200,
		outputTokens: 80,
		totalTokens: 1280,
		inputTokenDetails: { noCacheTokens: 1200, cacheReadTokens: 0, cacheWriteTokens: 0 },
		outputTokenDetails: { textTokens: 80, reasoningTokens: 0 }
	};
	mocks.generate.mockResolvedValueOnce({ text: 'Reviewed cell division.', usage });
	const { token, response } = recap();
	expect((await response).status).toBe(204);
	expect(mocks.commit).toHaveBeenCalledWith(
		8,
		expect.any(String),
		expect.stringContaining('Reviewed cell division.'),
		expect.any(String),
		undefined
	);
	expect(JSON.stringify(mocks.commit.mock.calls)).not.toContain('Explain mitosis');
	expect(mocks.settleSuccess).toHaveBeenCalledWith(
		'student',
		recapId('student', token),
		millicreditsFromUsd(usdFromLanguageModelUsage(usage)),
		'pip:student'
	);
});
it('releases the conversation for retry when summarization fails', async () => {
	mocks.generate.mockRejectedValueOnce(new Error());
	const { token, response } = recap();
	expect((await response).status).toBe(502);
	expect(mocks.release).toHaveBeenCalledOnce();
	expect(mocks.settleFailure).toHaveBeenCalledWith(
		'student',
		recapId('student', token),
		'pip:student'
	);
	expect(mocks.settleSuccess).not.toHaveBeenCalled();
});
it('releases leftover live credits when the call ends without a recap', async () => {
	const { token, response } = recap({ release: true, transcript: undefined });
	expect((await response).status).toBe(204);
	expect(mocks.releaseHold).toHaveBeenCalledWith(
		'student',
		recapId('student', token),
		'pip:student'
	);
	expect(mocks.generate).not.toHaveBeenCalled();
});

it('binds a paid recap to the original student and conversation', () => {
	const token = recapToken('student', 'chat-a');
	expect(recapId('student', token, 'chat-a')).toMatch(/^live:/);
	expect(recapId('student', token, 'chat-b')).toBeNull();
	expect(recapId('student', token)).toBeNull();
	expect(recapId('another', token, 'chat-a')).toBeNull();
});
