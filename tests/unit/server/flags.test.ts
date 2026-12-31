import { expect, it, vi } from 'vitest';
import { getUserFlag, getLayoutFlags, isFrqPracticeEnabled } from '#lib/flags.js';

const { getAllFlags, evaluateFlags } = vi.hoisted(() => ({
	getAllFlags: vi.fn(),
	evaluateFlags: vi.fn()
}));
vi.mock('posthog-node', () => ({
	PostHog: class {
		getAllFlags = getAllFlags;
		evaluateFlags = evaluateFlags;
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

function event(userId?: string, cookie = 'fap_analytics_consent=granted') {
	return {
		locals: { userId },
		request: new Request('https://example.com', { headers: { cookie } })
	};
}

it('keeps assignments request-local and only tracks flags used for a decision', async () => {
	const read = vi.fn((key: string) => (key === 'new-ui' ? true : 'control'));
	evaluateFlags
		.mockResolvedValueOnce({ getFlag: read })
		.mockResolvedValueOnce({ getFlag: () => 'test' });
	const first = event('one');
	expect(await Promise.all([getUserFlag(first, 'new-ui'), getUserFlag(first, 'copy')])).toEqual([
		true,
		'control'
	]);
	expect(evaluateFlags).toHaveBeenCalledTimes(1);
	expect(evaluateFlags).toHaveBeenCalledWith('one', {
		personProperties: { app_deployment: 'v2' },
		disableGeoip: true
	});
	expect(read).toHaveBeenCalledWith('copy', { sendFeatureFlagEvents: true });
	expect(await getUserFlag(event('two'), 'copy')).toBe('test');
});

it('skips anonymous, nonconsenting and global lookups', async () => {
	evaluateFlags.mockClear();
	for (const input of [
		event(),
		event('one', 'fap_analytics_consent=denied'),
		event('one', 'other_fap_analytics_consent=granted')
	]) {
		expect(await getUserFlag(input, 'copy')).toBeUndefined();
	}
	expect(await getUserFlag(event('one'), 'live-quizzes')).toBeUndefined();
	expect(evaluateFlags).not.toHaveBeenCalled();
});
