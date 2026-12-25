import { hashRedisIdentifier } from '#lib/redis/server.js';
import { limitWithSlidingWindow } from '#lib/server/memory-rate-limit.server.js';

const WINDOW_MS = 1_000;
const ANONYMOUS_LIMIT = 10;
const AUTHENTICATED_LIMIT = 20;
const QUESTION_POOL_LIMIT = 20;

export type ApiRateLimitDecision = {
	allowed: boolean;
	retryAt: number | null;
	limit: number;
	degraded: boolean;
};

function clientIp(request: Request): string {
	return (
		request.headers.get('x-real-ip')?.trim() ||
		request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
		'unknown'
	);
}

/** Global API backstop. Endpoint-specific limits remain responsible for sensitive operations. */
export async function limitApiRequests(
	request: Request,
	userId?: string
): Promise<ApiRateLimitDecision> {
	const limit = userId ? AUTHENTICATED_LIMIT : ANONYMOUS_LIMIT;
	try {
		const identifier = userId ? `user:${userId}` : `ip:${hashRedisIdentifier(clientIp(request))}`;
		const prefix = userId ? 'rate:api-global:auth' : 'rate:api-global:anon';
		const result = limitWithSlidingWindow({
			prefix,
			identifier,
			limit,
			windowMs: WINDOW_MS
		});
		return {
			allowed: result.success,
			retryAt: result.success ? null : result.reset,
			limit,
			degraded: false
		};
	} catch {
		return { allowed: true, retryAt: null, limit, degraded: true };
	}
}

/** IP limiter for the anonymous MCQ pool fetch that skips the global API limiter. */
export async function limitQuestionPoolRequests(request: Request): Promise<ApiRateLimitDecision> {
	try {
		const identifier = `ip:${hashRedisIdentifier(clientIp(request))}`;
		const result = limitWithSlidingWindow({
			prefix: 'rate:api-question',
			identifier,
			limit: QUESTION_POOL_LIMIT,
			windowMs: WINDOW_MS
		});
		return {
			allowed: result.success,
			retryAt: result.success ? null : result.reset,
			limit: QUESTION_POOL_LIMIT,
			degraded: false
		};
	} catch {
		return { allowed: true, retryAt: null, limit: QUESTION_POOL_LIMIT, degraded: true };
	}
}
