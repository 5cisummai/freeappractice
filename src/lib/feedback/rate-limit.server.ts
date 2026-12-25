import { hashRedisIdentifier } from '#lib/redis/server.js';
import { limitWithSlidingWindow } from '#lib/server/memory-rate-limit.server.js';

export type FeedbackRateLimitDecision = {
	allowed: boolean;
	retryAt: number | null;
	degraded: boolean;
};

/** Limit app feedback submissions without storing raw IP addresses. */
export async function limitFeedback(clientIp: string): Promise<FeedbackRateLimitDecision> {
	try {
		const result = limitWithSlidingWindow({
			prefix: 'rate:app-feedback',
			identifier: hashRedisIdentifier(clientIp),
			limit: 3,
			windowMs: 10 * 60 * 1_000
		});
		return {
			allowed: result.success,
			retryAt: result.success ? null : result.reset,
			degraded: false
		};
	} catch {
		return { allowed: true, retryAt: null, degraded: true };
	}
}
