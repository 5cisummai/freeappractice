import { getRedisClient, redisNamespace, withRedisTimeout } from '#lib/redis/server.js';
function currentUtcMonth(now = new Date()): string {
	return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function previousUtcMonth(now = new Date()): string {
	return currentUtcMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)));
}

/** Millicredit counters use a versioned key so legacy message-count values are not reused. */
function usageKey(userId: string, month: string): string {
	return `${redisNamespace()}:usage:milli:v1:${month}:${userId}`;
}

/**
 * Best-effort removal of the user-scoped Redis controls whose keys are known without scanning.
 * Session authorization and idempotency keys remain disposable and expire on their own TTLs.
 */
export async function purgeKnownRedisControlsForUser(
	userId: string,
	now = new Date()
): Promise<void> {
	const redis = getRedisClient();
	if (!redis) return;
	const namespace = redisNamespace();
	const keys = [
		usageKey(userId, currentUtcMonth(now)),
		usageKey(userId, previousUtcMonth(now)),
		`${namespace}:lock:coach:${userId}`,
		`${namespace}:rate:super-ai:user:${userId}`
	];
	try {
		await withRedisTimeout(redis.del(...keys), 750);
	} catch {
		// Redis controls are intentionally non-durable; their explicit TTLs are the fallback cleanup.
	}
}
