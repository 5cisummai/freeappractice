import { beforeEach, describe, expect, it } from 'vitest';
import {
	limitWithSlidingWindow,
	resetMemoryRateLimitsForTests
} from '#lib/server/memory-rate-limit.server.js';

describe('limitWithSlidingWindow (in-memory)', () => {
	beforeEach(() => {
		resetMemoryRateLimitsForTests();
	});

	it('allows up to the limit within the window then blocks', () => {
		const options = {
			prefix: 'rate:test',
			identifier: 'user:1',
			limit: 2,
			windowMs: 60_000
		};

		expect(limitWithSlidingWindow(options).success).toBe(true);
		expect(limitWithSlidingWindow(options).success).toBe(true);
		const blocked = limitWithSlidingWindow(options);
		expect(blocked.success).toBe(false);
		expect(blocked.reset).toBeGreaterThan(Date.now());
	});
});
