import { expect, it, vi } from 'vitest';
import { POST } from '../../../src/routes/api/dickie/live/summary/+server.js';
import { recapToken } from '#lib/dickie/live.server.js';

const mocks = vi.hoisted(() => ({ commit: vi.fn(), generate: vi.fn(), release: vi.fn() }));
vi.mock('$app/env/private', () => ({ OPENAI_API_KEY: 'test', DICKIE_VOICE_IDS: '' }));
vi.mock('ai', () => ({ generateText: mocks.generate }));
vi.mock('#lib/auth/route-helpers.server.js', () => ({
	withAuthedHandler:
		(handler: (event: unknown, userId: string) => Promise<Response>) => (event: unknown) =>
			handler(event, 'student')
}));
vi.mock('#lib/dickie/access.server.js', () => ({
	authorizeFeatureRequest: async () => ({ allowed: true })
}));
vi.mock('#lib/tutor/rate-limit.server.js', () => ({
	limitDickie: async () => ({ allowed: true })
}));
vi.mock('#lib/dickie/conversation.server.js', () => ({
	beginTurn: async () => ({
		load: async () => [{ position: 8 }],
		commit: mocks.commit,
		release: mocks.release
	})
}));

function recap() {
	const request = new Request('https://example.org/api/dickie/live/summary', {
		method: 'POST',
		body: JSON.stringify({ token: recapToken('student'), transcript: 'You: Explain mitosis' })
	});
	return POST({ request } as Parameters<typeof POST>[0]);
}
it('appends the recap to the current conversation without saving the transcript', async () => {
	mocks.generate.mockResolvedValueOnce({ text: 'Reviewed cell division.' });
	expect((await recap()).status).toBe(204);
	expect(mocks.commit).toHaveBeenCalledWith(
		8,
		expect.any(String),
		expect.stringContaining('Reviewed cell division.'),
		expect.any(String),
		undefined
	);
	expect(JSON.stringify(mocks.commit.mock.calls)).not.toContain('Explain mitosis');
});
it('releases the conversation for retry when summarization fails', async () => {
	mocks.generate.mockRejectedValueOnce(new Error());
	expect((await recap()).status).toBe(502);
	expect(mocks.release).toHaveBeenCalledOnce();
});
