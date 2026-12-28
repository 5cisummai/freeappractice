import { expect, it, vi } from 'vitest';
import { respondToDickie } from '#lib/dickie/agent.server.js';
import type { TutorProfileView } from '#lib/dickie/personalization/types.js';

let complete = false;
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
		finishReason: Promise.resolve('stop'),
		fullStream: (async function* () {
			yield { type: 'text-delta', text: 'First, consider' };
			if (complete) {
				await new Promise((resolve) => setTimeout(resolve, 500));
				yield { type: 'text-delta', text: ' the graph.' };
				return;
			}
			await new Promise((resolve) =>
				abortSignal.addEventListener('abort', resolve, { once: true })
			);
			yield { type: 'abort' };
		})()
	})
}));

it.each([
	{ disconnect: false, steered: true },
	{ disconnect: true, steered: false }
])(
	'saves the reply with disconnect=$disconnect and steering=$steered',
	async ({ disconnect, steered }) => {
		complete = !steered;
		commit.mockClear();
		vi.useFakeTimers();
		try {
			const response = await respondToDickie(
				'u',
				{} as TutorProfileView,
				{ clientMessageId: 'turn', message: 'Explain limits' },
				'2026-12',
				'super'
			);
			const body = disconnect ? response.body!.cancel() : response.text();
			await vi.advanceTimersByTimeAsync(2000);
			if (!disconnect) expect(await body).toContain('"finishReason":"stop"');
			expect(commit.mock.calls[0].slice(1, 3)).toEqual([
				'Explain limits',
				steered ? 'First, consider' : 'First, consider the graph.'
			]);
		} finally {
			vi.useRealTimers();
		}
	}
);
