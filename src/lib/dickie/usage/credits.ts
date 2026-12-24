import type { LanguageModelUsage } from 'ai';

/** Display/API: 25 credits per USD. */
export const CREDITS_PER_USD = 25;

/** One credit = 1000 millicredits. */
export const MILLICREDITS_PER_CREDIT = 1000;

/** `openai/gpt-6-luna` standard per-token rates from AI Gateway's model catalog. */
const LUNA_PRICING = {
	input: 0.000_000_1,
	cacheRead: 0.000_000_01,
	cacheWrite: 0.000_000_125,
	output: 0.000_000_5
} as const;

const TERRA_PRICING = {
	input: 0.000_001,
	cacheRead: 0.000_000_05,
	cacheWrite: 0.000_001_25,
	output: 0.000_005
} as const;

export type CreditUsage = { month: string; used: number; limit: number | null };

export function formatCreditsFromMilli(millicredits: number): string {
	const credits = millicredits / MILLICREDITS_PER_CREDIT;
	if (Math.abs(credits - Math.round(credits)) < 0.001) return String(Math.round(credits));
	return credits.toFixed(2).replace(/\.?0+$/, '');
}

export function usdFromLanguageModelUsage(
	usage: LanguageModelUsage,
	model: 'openai/gpt-6-luna' | 'openai/gpt-6.1-terra' = 'openai/gpt-6-luna'
): number {
	const pricing = model === 'openai/gpt-6.1-terra' ? TERRA_PRICING : LUNA_PRICING;
	const inputTokens = usage.inputTokens ?? 0;
	const details = usage.inputTokenDetails;
	const cacheRead = details?.cacheReadTokens ?? 0;
	const cacheWrite = details?.cacheWriteTokens ?? 0;
	const noCache = details?.noCacheTokens ?? Math.max(0, inputTokens - cacheRead - cacheWrite);
	return (
		noCache * pricing.input +
		cacheRead * pricing.cacheRead +
		cacheWrite * pricing.cacheWrite +
		(usage.outputTokens ?? 0) * pricing.output
	);
}

export function millicreditsFromUsd(usd: number): number {
	return Math.max(0, Math.round(usd * CREDITS_PER_USD * MILLICREDITS_PER_CREDIT));
}

/** Convert a plan credit limit to millicredits; null stays unlimited. */
export function millicreditsFromCredits(credits: number | null): number | null {
	if (credits === null) return null;
	return credits * MILLICREDITS_PER_CREDIT;
}
