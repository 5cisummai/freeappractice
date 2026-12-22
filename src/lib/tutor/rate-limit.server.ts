import { Ratelimit } from '@upstash/ratelimit';
import {
	getRedisClient,
	hashRedisIdentifier,
	redisNamespace,
	withRedisTimeout
} from '#lib/redis/server.js';

/** The same standard Tutor limit applies to all signed-in users, regardless of plan. */
export function limitGenericTutor(request: Request, userId?: string) {
	return limitRequests(request, userId, { signedIn: 30, anonymous: 12, prefix: 'tutor' });
}

/** Dickie is Supporter-only, so it gets a much higher limit than the generic Tutor. */
export function limitDickie(request: Request, userId: string) {
	return limitRequests(request, userId, { signedIn: 200, anonymous: 12, prefix: 'dickie' });
}

async function limitRequests(
	request: Request,
	userId: string | undefined,
	config: { signedIn: number; anonymous: number; prefix: string }
) {
	try {
		const redis = getRedisClient();
		if (!redis) throw new Error('Redis unavailable');
		const ip =
			request.headers.get('x-real-ip')?.trim() ||
			request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
			'unknown';
		const identifier = userId ? `user:${userId}` : `ip:${hashRedisIdentifier(ip)}`;
		const limiter = new Ratelimit({
			redis,
			limiter: Ratelimit.slidingWindow(userId ? config.signedIn : config.anonymous, '10 m'),
			prefix: `${redisNamespace()}:rate:${config.prefix}`,
			analytics: false,
			timeout: 500
		});
		const result = await withRedisTimeout(limiter.limit(identifier), 750);
		if (result.reason === 'timeout') throw new Error('Redis timeout');
		return {
			allowed: result.success,
			retryAt: result.success ? null : result.reset,
			degraded: false
		};
	} catch {
		// Anonymous traffic must fail closed during Redis incidents; signed-in can degrade open.
		if (!userId) {
			return { allowed: false, retryAt: null, degraded: true };
		}
		return { allowed: true, retryAt: null, degraded: true };
	}
}
