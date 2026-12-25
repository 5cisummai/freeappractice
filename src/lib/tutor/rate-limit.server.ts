import { hashRedisIdentifier } from '#lib/redis/server.js';
import { limitWithSlidingWindow } from '#lib/server/memory-rate-limit.server.js';

const WINDOW_MS = 10 * 60 * 1_000;

/** The same standard Tutor limit applies to all signed-in users, regardless of plan. */
export function limitGenericTutor(request: Request, userId?: string) {
	return limitRequests(request, userId, { signedIn: 30, anonymous: 12, prefix: 'tutor' });
}

/** Dickie is Supporter-only, so it gets a much higher limit than the generic Tutor. */
export function limitDickie(request: Request, userId: string) {
	return limitRequests(request, userId, { signedIn: 200, anonymous: 12, prefix: 'dickie' });
}

function limitRequests(
	request: Request,
	userId: string | undefined,
	config: { signedIn: number; anonymous: number; prefix: string }
) {
	try {
		const ip =
			request.headers.get('x-real-ip')?.trim() ||
			request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
			'unknown';
		const identifier = userId ? `user:${userId}` : `ip:${hashRedisIdentifier(ip)}`;
		const result = limitWithSlidingWindow({
			prefix: `rate:${config.prefix}`,
			identifier,
			limit: userId ? config.signedIn : config.anonymous,
			windowMs: WINDOW_MS
		});
		return {
			allowed: result.success,
			retryAt: result.success ? null : result.reset,
			degraded: false
		};
	} catch {
		// Identifier hashing can fail if REDIS_IDENTIFIER_SECRET is unset.
		if (!userId) {
			return { allowed: false, retryAt: null, degraded: true };
		}
		return { allowed: true, retryAt: null, degraded: true };
	}
}
