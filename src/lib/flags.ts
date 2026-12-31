import { building, dev } from '$app/env';
import { POSTHOG_FLAGS_SECRET, RAILWAY_PUBLIC_DOMAIN } from '$app/env/private';
import {
	PUBLIC_POSTHOG_DEPLOYMENT,
	PUBLIC_POSTHOG_HOST,
	PUBLIC_POSTHOG_PROJECT_TOKEN
} from '$app/env/public';
import { PostHog } from 'posthog-node';

import { deploymentKeys as keys, flagDeployment } from '#lib/flag-scope.js';
import { hasAnalyticsConsent } from '#lib/server/analytics-consent.js';
import type { RequestEvent } from '@sveltejs/kit';

const deployment = dev
	? 'development'
	: flagDeployment(PUBLIC_POSTHOG_DEPLOYMENT, RAILWAY_PUBLIC_DOMAIN);
let client: PostHog | undefined;
let refresh: Promise<void> | undefined;
let expires = 0;
let snapshot: Record<string, boolean> = {};

function getClient() {
	return (client ??= new PostHog(PUBLIC_POSTHOG_PROJECT_TOKEN, {
		host: PUBLIC_POSTHOG_HOST,
		secretKey: POSTHOG_FLAGS_SECRET || undefined,
		featureFlagsRequestTimeoutMs: 1000,
		fetchRetryCount: 0,
		flushAt: 1
	}));
}

// Only the SDK's flag definitions are shared across people. A request owns its decisions.
const evaluations = new WeakMap<Request, ReturnType<PostHog['evaluateFlags']>>();

export async function getUserFlag(
	{ request, locals }: Pick<RequestEvent, 'request' | 'locals'>,
	key: string
): Promise<boolean | string | undefined> {
	if (
		building ||
		!PUBLIC_POSTHOG_PROJECT_TOKEN ||
		!locals.userId ||
		!hasAnalyticsConsent(request) ||
		keys.some((global) => global === key)
	)
		return undefined;

	try {
		let pending = evaluations.get(request);
		if (!pending) {
			pending = getClient().evaluateFlags(locals.userId, {
				personProperties: { app_deployment: deployment },
				disableGeoip: true
			});
			evaluations.set(request, pending);
		}
		const flags = await pending;
		// Reading a flag records exposure. Fetching the snapshot alone does not.
		return flags.getFlag(key, { sendFeatureFlagEvents: !dev });
	} catch (error) {
		console.warn('PostHog user flag unavailable', error);
		return undefined;
	}
}

async function refreshFlags() {
	try {
		const flags = await getClient().getAllFlags(`freeappractice:${deployment}`, {
			personProperties: { app_deployment: deployment },
			disableGeoip: true,
			flagKeys: [...keys]
		});
		// An SDK timeout can return an empty result. Keep explicit false values.
		const next: Record<string, boolean> = {};
		for (const key of keys) {
			const value = flags[key];
			if (typeof value === 'boolean') next[key] = value;
		}
		if (!Object.keys(next).length) throw new Error('No flag values returned');
		snapshot = next;
	} catch (error) {
		console.warn('PostHog flags unavailable, using last known values', error);
	} finally {
		expires = Date.now() + 30_000;
	}
}

async function enabled(key: (typeof keys)[number]) {
	if (building || !PUBLIC_POSTHOG_PROJECT_TOKEN) return false;
	if (Date.now() >= expires) {
		refresh ??= refreshFlags().finally(() => {
			refresh = undefined;
		});
		await refresh;
	}
	return snapshot[key] ?? false;
}

export const isSupporterCodeOnly = () => enabled('supporter-code-only');
export const isPreviewBeta = () => enabled('preview-beta');
export const isLiveQuizzesEnabled = () => enabled('live-quizzes');
export const isFrqPracticeEnabled = () => enabled('frq-practice');
export const isFullLengthExamsEnabled = () => enabled('full-length-exams');
export const isStimulusQuestionsEnabled = () => enabled('stimulus-questions');

export async function getLayoutFlags() {
	return {
		previewBeta: await isPreviewBeta(),
		supporterCodeOnly: await isSupporterCodeOnly(),
		liveQuizzes: await isLiveQuizzesEnabled()
	};
}
