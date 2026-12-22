import type { LanguageModelUsage } from 'ai';

/** Display/API: 25 credits per USD. */
export const CREDITS_PER_USD = 25;
export const SUPER_MONTHLY_USD = 8;
export const SUPER_MONTHLY_CREDITS = SUPER_MONTHLY_USD * CREDITS_PER_USD;

/** One credit = 1000 millicredits. */
export const MILLICREDITS_PER_CREDIT = 1000;
export const SUPER_MONTHLY_CREDITS_MILLI = SUPER_MONTHLY_CREDITS * MILLICREDITS_PER_CREDIT;

/** `openai/gpt-6-luna` standard per-token rates from AI Gateway's model catalog. */
const LUNA_PRICING = {
	input: 0.000_000_1,
	cacheRead: 0.000_000_01,
	cacheWrite: 0.000_000_125,
	output: 0.000_000_5
} as const;

export type CreditUsage = { month: string; used: number; limit: number };

export function formatCreditsFromMilli(millicredits: number): string {
	const credits = millicredits / MILLICREDITS_PER_CREDIT;
	if (Math.abs(credits - Math.round(credits)) < 0.001) return String(Math.round(credits));
	return credits.toFixed(2).replace(/\.?0+$/, '');
}

export function usdFromLanguageModelUsage(usage: LanguageModelUsage): number {
	const inputTokens = usage.inputTokens ?? 0;
	const details = usage.inputTokenDetails;
	const cacheRead = details?.cacheReadTokens ?? 0;
	const cacheWrite = details?.cacheWriteTokens ?? 0;
	const noCache = details?.noCacheTokens ?? Math.max(0, inputTokens - cacheRead - cacheWrite);
	return (
		noCache * LUNA_PRICING.input +
		cacheRead * LUNA_PRICING.cacheRead +
		cacheWrite * LUNA_PRICING.cacheWrite +
		(usage.outputTokens ?? 0) * LUNA_PRICING.output
	);
}

export function millicreditsFromUsd(usd: number): number {
	return Math.max(0, Math.round(usd * CREDITS_PER_USD * MILLICREDITS_PER_CREDIT));
}
