import { hashRedisIdentifier } from '#lib/redis/server.js';
import { limitWithSlidingWindow } from '#lib/server/memory-rate-limit.server.js';

const WINDOW_MS = 10 * 60 * 1_000;
const ANONYMOUS_LIMIT = 12;
const SIGNED_IN_LIMIT = 30;

export type SharedPracticeRateLimitDecision = {
	allowed: boolean;
	retryAt: number | null;
	degraded: boolean;
};

function clientIp(request: Request): string {
	return (
		request.headers.get('x-real-ip')?.trim() ||
		request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
		'unknown'
	);
}

export async function limitSharedPracticeSetCreation(
	request: Request,
	userId?: string
): Promise<SharedPracticeRateLimitDecision> {
	try {
		const identifier = userId ? `user:${userId}` : `ip:${hashRedisIdentifier(clientIp(request))}`;
		const result = limitWithSlidingWindow({
			prefix: 'rate:shared-practice-set',
			identifier,
			limit: userId ? SIGNED_IN_LIMIT : ANONYMOUS_LIMIT,
			windowMs: WINDOW_MS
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
