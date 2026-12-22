import { expect, it, vi } from 'vitest';
import { compactHistory, fitSection, estimateTokens } from '#lib/dickie/compaction.js';
import { dickieRequest } from '#lib/dickie/context.server.js';

const history = Array.from({ length: 10 }, (_, i) => ({
	id: String(i + 1),
	position: i + 1,
	role: i % 2 ? 'assistant' : 'user',
	content: 'a'.repeat(3900)
}));
const summary = { narrative: 'Review respiration', goals: ['Improve FRQs'], openThreads: [] };

it('summarizes only older pairs and reuses the checkpoint on subsequent short turns', async () => {
	const summarize = vi.fn().mockResolvedValue(summary);
	const result = await compactHistory(history, undefined, summarize);
	expect(summarize).toHaveBeenCalledWith(undefined, history.slice(0, 6));
	expect(result.checkpoint).toEqual({ through: 6, messageId: '6', summary });
	expect(result.recent).toEqual(history.slice(6));
	expect(await compactHistory(result.recent, result.checkpoint, summarize)).toEqual(result);
	expect(summarize).toHaveBeenCalledTimes(1);
});

it('passes earlier summaries forward and leaves originals intact on failure', async () => {
	const checkpoint = { through: 6, messageId: '6', summary };
	const turns = history.map((m) => ({ ...m, position: m.position + 6 }));
	const summarize = vi.fn().mockRejectedValue(new Error('provider unavailable'));
	await expect(compactHistory(turns, checkpoint, summarize)).rejects.toThrow(
		'provider unavailable'
	);
	expect(summarize).toHaveBeenCalledWith(summary, turns.slice(0, 6));
	expect(turns).toHaveLength(10);
	expect(checkpoint.through).toBe(6);
});

it('bounds non-ASCII context and rejects client-supplied conversation state', () => {
	expect(estimateTokens(fitSection('🧪'.repeat(100), 30))).toBeLessThanOrEqual(30);
	const input = { message: 'Help', clientMessageId: 'abc', activity: { page: 'practice' } };
	expect(dickieRequest.safeParse(input).success).toBe(true);
	expect(dickieRequest.safeParse({ ...input, conversationId: 'other' }).success).toBe(false);
	expect(dickieRequest.safeParse({ ...input, message: ' ' }).success).toBe(false);
});
