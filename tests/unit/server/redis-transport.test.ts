import { afterEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({
	REDIS_URL: undefined as string | undefined
}));

vi.mock('$app/env/private', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	get REDIS_URL() {
		return env.REDIS_URL;
	}
}));

afterEach(() => {
	vi.resetModules();
	env.REDIS_URL = undefined;
});

describe('shared Redis transport', () => {
	it('returns null when REDIS_URL is unset', async () => {
		env.REDIS_URL = undefined;
		const { getRedisClient } = await import('#lib/redis/server.js');
		expect(getRedisClient()).toBeNull();
	});

	it('creates a reusable ioredis client from REDIS_URL', async () => {
		env.REDIS_URL = 'redis://127.0.0.1:6379';
		const { getRedisClient } = await import('#lib/redis/server.js');
		const redis = getRedisClient();
		expect(redis).not.toBeNull();
		expect(getRedisClient()).toBe(redis);
		redis?.disconnect();
	});
});
