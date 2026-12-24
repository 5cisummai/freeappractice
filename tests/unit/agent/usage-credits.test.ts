import { describe, expect, it } from 'vitest';
import {
	formatCreditsFromMilli,
	millicreditsFromUsd,
	usdFromLanguageModelUsage
} from '#lib/dickie/usage/credits.js';

describe('usage credits', () => {
	it('prices Luna tokens by cache bucket and converts to millicredits', () => {
		const usd = usdFromLanguageModelUsage({
			inputTokens: 300_000,
			outputTokens: 10_000,
			totalTokens: 310_000,
			inputTokenDetails: {
				noCacheTokens: 100_000,
				cacheReadTokens: 100_000,
				cacheWriteTokens: 100_000
			},
			outputTokenDetails: { textTokens: 10_000, reasoningTokens: 0 }
		});
		expect(usd).toBeCloseTo(0.0285);
		expect(millicreditsFromUsd(usd)).toBe(713);
	});

	it.each([
		[200_000, '200'],
		[713, '0.71'],
		[250, '0.25']
	])('formats %i millicredits as %s', (milli, expected) => {
		expect(formatCreditsFromMilli(milli)).toBe(expected);
	});
});
