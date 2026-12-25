import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	hashRedisIdentifier: vi.fn(),
	limitWithSlidingWindow: vi.fn()
}));

vi.mock('#lib/server/memory-rate-limit.server.js', () => ({
	limitWithSlidingWindow: mocks.limitWithSlidingWindow
}));

vi.mock('#lib/redis/server.js', () => ({
	hashRedisIdentifier: mocks.hashRedisIdentifier
}));

import { limitBugReports } from '#lib/bug-report/rate-limit.server.js';

describe('bug-report rate limit', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.hashRedisIdentifier.mockReturnValue('hashed-ip');
	});

	it('uses a hashed client identifier in the in-memory limiter', async () => {
		mocks.limitWithSlidingWindow.mockReturnValue({ success: false, reset: 123_000 });

		await expect(limitBugReports('203.0.113.8')).resolves.toEqual({
			allowed: false,
			retryAt: 123_000,
			degraded: false
		});
		expect(mocks.hashRedisIdentifier).toHaveBeenCalledWith('203.0.113.8');
		expect(mocks.limitWithSlidingWindow).toHaveBeenCalledWith(
			expect.objectContaining({ identifier: 'hashed-ip', prefix: 'rate:bug-report' })
		);
	});

	it('fails open when identifier hashing is unavailable', async () => {
		mocks.hashRedisIdentifier.mockImplementation(() => {
			throw new Error('REDIS_IDENTIFIER_SECRET is not set');
		});

		await expect(limitBugReports('203.0.113.8')).resolves.toEqual({
			allowed: true,
			retryAt: null,
			degraded: true
		});
	});
});
