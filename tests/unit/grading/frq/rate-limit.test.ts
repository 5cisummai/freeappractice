import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	limitWithSlidingWindow: vi.fn()
}));

vi.mock('#lib/server/memory-rate-limit.server.js', () => ({
	limitWithSlidingWindow: mocks.limitWithSlidingWindow
}));

import { limitFrqGrading } from '#lib/grading/frq/rate-limit.server.js';

describe('limitFrqGrading', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.limitWithSlidingWindow.mockReturnValue({ success: true, reset: 0 });
	});

	it('enforces the per-user window before the per-question cooldown', async () => {
		mocks.limitWithSlidingWindow.mockReturnValueOnce({ success: false, reset: 123_000 });
		await expect(limitFrqGrading('user-1', 'question-1')).resolves.toEqual({
			allowed: false,
			retryAt: 123_000,
			degraded: false
		});
		expect(mocks.limitWithSlidingWindow).toHaveBeenCalledTimes(1);
		expect(mocks.limitWithSlidingWindow).toHaveBeenCalledWith(
			expect.objectContaining({ identifier: 'user:user-1' })
		);

		mocks.limitWithSlidingWindow.mockReset();
		mocks.limitWithSlidingWindow
			.mockReturnValueOnce({ success: true, reset: 0 })
			.mockReturnValueOnce({ success: false, reset: 456_000 });
		await expect(limitFrqGrading('user-1', 'question-1')).resolves.toEqual({
			allowed: false,
			retryAt: 456_000,
			degraded: false
		});
		expect(mocks.limitWithSlidingWindow).toHaveBeenNthCalledWith(
			2,
			expect.objectContaining({ identifier: 'user:user-1:q:question-1' })
		);
	});
});
