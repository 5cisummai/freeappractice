import { expect, it, vi } from 'vitest';
import { getLayoutFlags, isFrqPracticeEnabled } from '#lib/flags.js';

const getAllFlags = vi.hoisted(() => vi.fn());
vi.mock('posthog-node', () => ({
	PostHog: class {
		getAllFlags = getAllFlags;
	}
}));
vi.mock('$app/env', () => ({ building: false, dev: false }));
vi.mock('$app/env/private', () => ({
	RAILWAY_PUBLIC_DOMAIN: 'v2.freeappractice.org',
	POSTHOG_FLAGS_SECRET: undefined
}));
vi.mock('$app/env/public', () => ({
	PUBLIC_POSTHOG_PROJECT_TOKEN: 'test',
	PUBLIC_POSTHOG_HOST: 'https://posthog.test',
	PUBLIC_POSTHOG_DEPLOYMENT: undefined
}));

it('shares deployment evaluations, preserves values on outage and applies a later disable', async () => {
	vi.useFakeTimers();
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	try {
		getAllFlags
			.mockResolvedValueOnce({ 'frq-practice': true, 'live-quizzes': true })
			.mockResolvedValueOnce({})
			.mockResolvedValueOnce({ 'frq-practice': false });
		const [layout, frq] = await Promise.all([getLayoutFlags(), isFrqPracticeEnabled()]);
		expect(layout).toEqual({ previewBeta: false, supporterCodeOnly: false, liveQuizzes: true });
		expect(frq).toBe(true);
		expect(getAllFlags).toHaveBeenCalledTimes(1);
		expect(getAllFlags).toHaveBeenCalledWith(
			'freeappractice:v2',
			expect.objectContaining({ personProperties: { app_deployment: 'v2' } })
		);
		vi.advanceTimersByTime(30_001);
		expect(await isFrqPracticeEnabled()).toBe(true);
		vi.advanceTimersByTime(30_001);
		expect(await isFrqPracticeEnabled()).toBe(false);
	} finally {
		warn.mockRestore();
		vi.useRealTimers();
	}
});
