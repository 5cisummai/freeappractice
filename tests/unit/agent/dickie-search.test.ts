import { expect, it, vi } from 'vitest';
import { createSearchTools } from '#lib/dickie/search.server.js';

const search = vi.hoisted(() => vi.fn());
vi.mock('$app/env/private', () => ({ PARALLEL_API_KEY: 'test' }));
vi.mock('parallel-web', () => ({
	default: class {
		search = search;
	}
}));
vi.mock('#lib/dickie/usage/credits.server.js', () => ({
	getCreditUsage: async () => ({ used: 750, limit: 1000 })
}));

it('charges only successful searches and respects the remaining balance within a turn', async () => {
	const turn = createSearchTools('u', 'super');
	const run = () =>
		turn.tools.search_web!.execute!(
			{ objective: 'Verify AP dates', search_queries: ['AP dates'] },
			{ toolCallId: 'test', messages: [], context: {} }
		);
	const url = 'https://apcentral.collegeboard.org/';
	search
		.mockRejectedValueOnce(new Error())
		.mockResolvedValueOnce({
			results: [
				{ url },
				{ url },
				{ url: url + 'dates', title: 'Exam dates' },
				{ url: 'javascript:void(0)' }
			]
		});
	expect(await run()).toHaveProperty('error');
	expect(turn.cost).toBe(0);
	expect(await run()).toHaveProperty('results');
	expect(turn.context).toEqual({
		kind: 'search',
		count: 2,
		domains: ['apcentral.collegeboard.org'],
		sources: [
			{ domain: 'apcentral.collegeboard.org', url, title: url },
			{ domain: 'apcentral.collegeboard.org', url: url + 'dates', title: 'Exam dates' }
		]
	});
	expect(turn.cost).toBe(250);
	expect(await run()).toHaveProperty('error');
	expect(search).toHaveBeenCalledTimes(2);
});
