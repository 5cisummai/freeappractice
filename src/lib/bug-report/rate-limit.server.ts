import { hashRedisIdentifier } from '#lib/redis/server.js';
import { limitWithSlidingWindow } from '#lib/server/memory-rate-limit.server.js';

export type BugReportRateLimitDecision = {
	allowed: boolean;
	retryAt: number | null;
	degraded: boolean;
};

/** Limit bug reports without storing raw IP addresses. */
export async function limitBugReports(clientIp: string): Promise<BugReportRateLimitDecision> {
	try {
		const result = limitWithSlidingWindow({
			prefix: 'rate:bug-report',
			identifier: hashRedisIdentifier(clientIp),
			limit: 1,
			windowMs: 60 * 1_000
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
