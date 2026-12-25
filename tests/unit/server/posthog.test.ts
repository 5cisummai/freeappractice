import { beforeEach, describe, expect, it, vi } from 'vitest';

const { captureImmediate, posthogOptions, scheduleBackgroundTask } = vi.hoisted(() => ({
	captureImmediate: vi.fn(() => Promise.resolve()),
	posthogOptions: vi.fn(),
	scheduleBackgroundTask: vi.fn()
}));

vi.mock('posthog-node', () => ({
	PostHog: class MockPostHog {
		constructor(_token: string, options: Record<string, unknown>) {
			posthogOptions(options);
		}

		captureImmediate() {
			return captureImmediate();
		}
	}
}));
vi.mock('#lib/server/background-task.server.js', () => ({ scheduleBackgroundTask }));
vi.mock('$app/env', () => ({ building: false, dev: false }));
vi.mock('$app/env/public', () => ({
	PUBLIC_POSTHOG_PROJECT_TOKEN: 'test-token',
	PUBLIC_POSTHOG_HOST: 'https://posthog.test'
}));

import { captureAnonymousServerMetric } from '#lib/server/posthog.js';

describe('server PostHog capture', () => {
	beforeEach(() => {
		captureImmediate.mockClear();
		posthogOptions.mockClear();
		scheduleBackgroundTask.mockClear();
	});

	it('schedules captures as background tasks with a short request timeout', () => {
		captureAnonymousServerMetric('question_request', { http_status: 200 });

		expect(posthogOptions).toHaveBeenCalledWith(
			expect.objectContaining({
				requestTimeout: 1000,
				fetchRetryCount: 0
			})
		);
		expect(captureImmediate).toHaveBeenCalledOnce();
		expect(scheduleBackgroundTask).toHaveBeenCalledOnce();
	});
});
