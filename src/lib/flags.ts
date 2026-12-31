import { building, dev } from '$app/env';
import { POSTHOG_FLAGS_SECRET, RAILWAY_PUBLIC_DOMAIN } from '$app/env/private';
import {
	PUBLIC_POSTHOG_DEPLOYMENT,
	PUBLIC_POSTHOG_HOST,
	PUBLIC_POSTHOG_PROJECT_TOKEN
} from '$app/env/public';
import { PostHog } from 'posthog-node';

// These switches apply to an entire deployment, including anonymous traffic and jobs.
const deployment = dev
	? 'development'
	: PUBLIC_POSTHOG_DEPLOYMENT?.trim() ||
		(RAILWAY_PUBLIC_DOMAIN === 'v2.freeappractice.org' ? 'v2' : 'prod');
const keys = [
	'preview-beta',
	'supporter-code-only',
	'live-quizzes',
	'frq-practice',
	'full-length-exams',
	'stimulus-questions'
] as const;

let client: PostHog | undefined;
let refresh: Promise<void> | undefined;
let expires = 0;
let snapshot: Record<string, boolean> = {};

async function refreshFlags() {
	try {
		client ??= new PostHog(PUBLIC_POSTHOG_PROJECT_TOKEN, {
			host: PUBLIC_POSTHOG_HOST,
			secretKey: POSTHOG_FLAGS_SECRET || undefined,
			featureFlagsRequestTimeoutMs: 1000,
			fetchRetryCount: 0
		});
		const flags = await client.getAllFlags(`freeappractice:${deployment}`, {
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
