import { z } from 'zod';

export const summarySchema = z.object({
	narrative: z.string().max(2400),
	goals: z.array(z.string().max(200)).max(6),
	openThreads: z.array(z.string().max(200)).max(6)
});
export type Summary = z.infer<typeof summarySchema>;
export type Checkpoint = { through: number; messageId: string; summary: Summary };
export type Entry = { id: string; position: number; role: string; content: string };

// Conservative estimate for mixed prose, math and Unicode. Budget is intentionally
// far below the model window so a large final turn and output still fit.
export function estimateTokens(text: string) {
	return Math.ceil(new TextEncoder().encode(text).length / 3);
}

export function fitSection(text: string, budget: number) {
	const bytes = new TextEncoder().encode(text);
	return bytes.length <= budget * 3
		? text
		: new TextDecoder().decode(bytes.slice(0, budget * 3 - 6)) + '…';
}

export async function compactHistory(
	history: Entry[],
	checkpoint: Checkpoint | undefined,
	summarize: (previous: Summary | undefined, older: Entry[]) => Promise<Summary>
) {
	// Proactive messages may stand alone. Keep each student turn with its reply.
	// Leave headroom after compaction to avoid summarizing on every reply.
	const costs = history.map((entry) => estimateTokens(entry.content) + 8);
	if (costs.reduce((sum, cost) => sum + cost, 0) <= 12000) return { recent: history, checkpoint };
	let cut = history.length;
	let tokens = 0;
	while (cut > 0) {
		const size = history[cut - 2]?.role === 'user' ? 2 : 1;
		const cost = costs[cut - 1] + (size === 2 ? costs[cut - 2] : 0);
		if (cut < history.length && tokens + cost > 6000) break;
		tokens += cost;
		cut -= size;
	}
	if (!cut) return { recent: history, checkpoint };
	const recent = history.slice(cut);
	const last = history[cut - 1];
	const summary = await summarize(checkpoint?.summary, history.slice(0, cut));
	return { recent, checkpoint: { through: last.position, messageId: last.id, summary } };
}
