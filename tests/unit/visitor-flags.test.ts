import { expect, it, vi } from 'vitest';
import {
	applyPostHogConsent,
	identifyPostHogUser,
	initPostHogAnalytics,
	resetPostHogUser,
	visitorFlag
} from '#lib/client/posthog-analytics.js';

const sdk = vi.hoisted(() => {
	let identity = 'anon';
	let loaded: (() => void) | undefined;
	return {
		init: vi.fn(),
		opt_in_capturing: vi.fn(),
		opt_out_capturing: vi.fn(),
		identify: (id: string) => {
			identity = id;
		},
		reset: () => {
			identity = 'next';
		},
		get_distinct_id: () => identity,
		onFeatureFlags: (cb: () => void) => {
			cb();
			loaded = cb;
			return () => {
				loaded = undefined;
			};
		},
		loaded: () => loaded?.(),
		getFeatureFlag: vi.fn(() => (identity === 'anon' ? 'control' : 'test')),
		setPersonPropertiesForFlags: vi.fn(),
		reloadFeatureFlags: vi.fn()
	};
});
vi.mock('posthog-js', () => ({ default: sdk }));
vi.mock('$app/env', () => ({ building: false, dev: false }));
vi.mock('$app/env/public', () => ({
	PUBLIC_POSTHOG_PROJECT_TOKEN: 'test',
	PUBLIC_POSTHOG_DEPLOYMENT: undefined
}));
vi.mock('#lib/client/analytics-consent.js', () => ({ readAnalyticsConsent: () => 'granted' }));

it('waits for fresh assignments across consent, login and logout', () => {
	vi.stubGlobal('window', { location: { hostname: 'v2.freeappractice.org' } });
	const seen: unknown[] = [];
	const stop = visitorFlag('copy').subscribe((value) => seen.push(value));
	try {
		initPostHogAnalytics();
		expect(sdk.getFeatureFlag).not.toHaveBeenCalled();
		expect(sdk.setPersonPropertiesForFlags).toHaveBeenCalledWith({ app_deployment: 'v2' }, false);
		sdk.loaded();
		identifyPostHogUser('student');
		expect(seen).toEqual([undefined, 'control', undefined]);
		sdk.loaded();
		expect(seen.at(-1)).toBe('test');
		resetPostHogUser();
		expect(seen.at(-1)).toBeUndefined();
		applyPostHogConsent('denied');
		sdk.loaded();
		expect(sdk.getFeatureFlag).toHaveBeenCalledTimes(2);
	} finally {
		stop();
		vi.unstubAllGlobals();
	}
});
