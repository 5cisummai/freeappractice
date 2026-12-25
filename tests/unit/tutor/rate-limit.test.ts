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

import { limitGenericTutor } from '#lib/tutor/rate-limit.server.js';

describe('limitGenericTutor', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.hashRedisIdentifier.mockReturnValue('hashed-ip');
		mocks.limitWithSlidingWindow.mockReturnValue({ success: true, reset: 0 });
	});

	it('fails closed for anonymous callers when IP hashing is unavailable', () => {
		mocks.hashRedisIdentifier.mockImplementation(() => {
			throw new Error('REDIS_IDENTIFIER_SECRET is not set');
		});
		const request = new Request('https://app.test/api/tutor/chat');

		expect(limitGenericTutor(request, undefined)).toEqual({
			allowed: false,
			retryAt: null,
			degraded: true
		});
		// Signed-in identifiers do not hash the IP, so the limiter still runs.
		expect(limitGenericTutor(request, 'user-1')).toEqual({
			allowed: true,
			retryAt: null,
			degraded: false
		});
	});

	it('applies the anonymous IP window when signed out', () => {
		mocks.limitWithSlidingWindow.mockReturnValue({ success: false, reset: 99_000 });

		expect(limitGenericTutor(new Request('https://app.test/api/tutor/chat'), undefined)).toEqual({
			allowed: false,
			retryAt: 99_000,
			degraded: false
		});
		expect(mocks.limitWithSlidingWindow).toHaveBeenCalledWith(
			expect.objectContaining({
				prefix: 'rate:tutor',
				identifier: 'ip:hashed-ip',
				limit: 12
			})
		);
	});
});
