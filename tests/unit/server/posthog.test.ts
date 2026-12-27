import { beforeEach, describe, expect, it, vi } from 'vitest';

const { captureImmediate, posthogOptions, scheduleBackgroundTask } = vi.hoisted(() => ({
	captureImmediate: vi.fn((_event: unknown) => Promise.resolve()),
	posthogOptions: vi.fn(),
	scheduleBackgroundTask: vi.fn()
}));

vi.mock('posthog-node', () => ({
	PostHog: class MockPostHog {
		constructor(_token: string, options: Record<string, unknown>) {
			posthogOptions(options);
		}

		captureImmediate(event: unknown) {
			return captureImmediate(event);
		}
	}
}));
vi.mock('#lib/server/background-task.server.js', () => ({ scheduleBackgroundTask }));
vi.mock('$app/env', () => ({ building: false, dev: false }));
vi.mock('$app/env/public', () => ({
	PUBLIC_POSTHOG_DEPLOYMENT: 'v2',
	PUBLIC_POSTHOG_PROJECT_TOKEN: 'test-token',
	PUBLIC_POSTHOG_HOST: 'https://posthog.test'
}));

import { captureAnonymousServerMetric, capturePostHogServerEvent } from '#lib/server/posthog.js';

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
		expect(captureImmediate).toHaveBeenCalledWith(
			expect.objectContaining({
				properties: { http_status: 200, app_deployment: 'v2' }
			})
		);
		expect(scheduleBackgroundTask).toHaveBeenCalledOnce();
	});

	it('includes the resolved IP only with analytics consent', () => {
		const headers = new Headers({ 'x-real-ip': '203.0.113.7' });
		const event = { distinctId: 'student', event: 'practice' };
		capturePostHogServerEvent(new Request('https://example.com', { headers }), event);
		expect(captureImmediate).not.toHaveBeenCalled();
		headers.set('cookie', 'fap_analytics_consent=granted');
		capturePostHogServerEvent(new Request('https://example.com', { headers }), event);
		expect(captureImmediate).toHaveBeenCalledWith(
			expect.objectContaining({
				properties: { $ip: '203.0.113.7', app_deployment: 'v2' },
				disableGeoip: false
			})
		);
	});
});
