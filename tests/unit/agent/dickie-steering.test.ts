import { expect, it, vi } from 'vitest';
import { respondToDickie } from '#lib/dickie/agent.server.js';
import type { TutorProfileView } from '#lib/dickie/personalization/types.js';

const commit = vi.hoisted(() => vi.fn());
vi.mock('#lib/dickie/conversation.server.js', () => ({
	beginTurn: async () => ({
		load: async () => [],
		steeringRequested: async () => true,
		commit,
		release: vi.fn()
	})
}));
vi.mock('#lib/dickie/context.server.js', () => ({ buildDickieContext: async () => ({}) }));
vi.mock('#lib/dickie/usage/credits.server.js', () => ({ chargeCredits: async () => {} }));
vi.mock('ai', async (original) => ({
	...(await original<typeof import('ai')>()),
	streamText: ({ abortSignal }: { abortSignal: AbortSignal }) => ({
		fullStream: (async function* () {
			yield { type: 'text-delta', text: 'First, consider' };
			await new Promise((resolve) =>
				abortSignal.addEventListener('abort', resolve, { once: true })
			);
			yield { type: 'abort' };
		})()
	})
}));

it('commits the visible partial reply and finishes normally when steered', async () => {
	vi.useFakeTimers();
	try {
		const response = await respondToDickie(
			'u',
			{} as TutorProfileView,
			{ clientMessageId: 'turn', message: 'Explain limits' },
			new AbortController().signal,
			'2026-12',
			'super'
		);
		const body = response.text();
		await vi.advanceTimersByTimeAsync(2000);
		expect(await body).toContain('"finishReason":"stop"');
		expect(commit.mock.calls[0].slice(1, 3)).toEqual(['Explain limits', 'First, consider']);
	} finally {
		vi.useRealTimers();
	}
});
