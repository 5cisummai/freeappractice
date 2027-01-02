import { expect, it, vi } from 'vitest';
import { simulationTools, simulationModel } from '#lib/dickie/simulation.server.js';
import { usdFromLanguageModelUsage } from '#lib/dickie/usage/credits.js';

const generate = vi.hoisted(() => vi.fn());
vi.mock('ai', async (original) => ({
	...(await original<typeof import('ai')>()),
	generateText: generate
}));

const brief = { title: 'Slope', description: 'Explore slope with a slider.' };
const options = {
	toolCallId: 'sim',
	messages: [],
	context: {},
	abortSignal: new AbortController().signal
};

it.each(['openPhysicsSim', 'openMathExplorer'] as const)(
	'%s uses Terra medium and bills generation separately',
	async (name) => {
		const record = vi.fn();
		const html = '<!doctype html><html><body><script>let slope = 1;</script></body></html>';
		generate.mockResolvedValueOnce({
			text: html,
			finishReason: 'stop',
			totalUsage: { inputTokens: 1000, outputTokens: 1000 }
		});
		const tool = simulationTools(record)[name];
		const output = await tool.execute!(brief, options);
		expect(generate).toHaveBeenLastCalledWith(
			expect.objectContaining({
				model: expect.objectContaining({ modelId: 'openai/gpt-6.1-terra' }),
				providerOptions: { openai: { reasoningEffort: 'medium' } },
				abortSignal: options.abortSignal
			})
		);
		expect(output).toMatchObject({ widget: { kind: 'simulation', html } });
		expect(usdFromLanguageModelUsage(record.mock.calls[0][0], simulationModel)).toBeCloseTo(
			0.006,
			6
		);
	}
);

it('rejects truncated simulations while accounting for usage', async () => {
	const record = vi.fn();
	generate.mockResolvedValueOnce({
		text: '<!doctype html><html>',
		finishReason: 'length',
		totalUsage: { outputTokens: 8000 }
	});
	expect(await simulationTools(record).openPhysicsSim.execute!(brief, options)).toHaveProperty(
		'error'
	);
	expect(record).toHaveBeenCalledWith({ outputTokens: 8000 });
});
