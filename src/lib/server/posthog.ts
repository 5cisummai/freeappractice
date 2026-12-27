import { isIP } from 'node:net';
import { PostHog } from 'posthog-node';
import { building, dev } from '$app/env';

import { POSTHOG_PERSONAL_API_KEY, POSTHOG_PROJECT_ID, POSTHOG_API_HOST } from '$app/env/private';

import {
	PUBLIC_POSTHOG_DEPLOYMENT,
	PUBLIC_POSTHOG_PROJECT_TOKEN,
	PUBLIC_POSTHOG_HOST
} from '$app/env/public';
import { hasAnalyticsConsent } from '#lib/server/analytics-consent.js';
import { scheduleBackgroundTask } from '#lib/server/background-task.server.js';

const posthogEnabled = !dev && !building;
const appDeployment = PUBLIC_POSTHOG_DEPLOYMENT?.trim() || 'prod';
let posthogClient: PostHog | null = null;

type ServerCaptureEvent = {
	distinctId: string;
	event: string;
	properties?: Record<string, unknown>;
};

/** Anonymous ops metrics — never include user IDs or request bodies. */
const ANONYMOUS_SERVER_DISTINCT_ID = 'server';

function getPostHogClient() {
	if (!posthogClient) {
		posthogClient = new PostHog(PUBLIC_POSTHOG_PROJECT_TOKEN, {
			host: PUBLIC_POSTHOG_HOST,
			flushAt: 1,
			flushInterval: 0,
			// Keep a provider outage from stalling request handling.
			requestTimeout: 1000,
			fetchRetryCount: 0
		});
	}
	return posthogClient;
}

function scheduleCapture(capture: Promise<void>) {
	scheduleBackgroundTask(capture.catch(() => undefined));
}
export function capturePostHogServerEvent(request: Request, event: ServerCaptureEvent) {
	if (!posthogEnabled || !hasAnalyticsConsent(request)) return;

	const ip = request.headers.get('x-real-ip');
	const hasIp = ip && isIP(ip);
	scheduleCapture(
		getPostHogClient().captureImmediate({
			...event,
			disableGeoip: !hasIp,
			properties: {
				...event.properties,
				app_deployment: appDeployment,
				...(hasIp ? { $ip: ip } : {})
			}
		})
	);
}

/**
 * Capture a privacy-safe operational metric (no user identifiers).
 * Does not require analytics consent — properties must never include PII,
 * question bodies, or user IDs.
 */
export function captureAnonymousServerMetric(event: string, properties?: Record<string, unknown>) {
	if (!posthogEnabled) return;

	scheduleCapture(
		getPostHogClient().captureImmediate({
			distinctId: ANONYMOUS_SERVER_DISTINCT_ID,
			event,
			properties: { ...properties, app_deployment: appDeployment },
			options: { process_person_profile: false }
		})
	);
}

/**
 * Delete a user's PostHog person and queue deletion of their historical events and recordings.
 * This is intentionally separate from posthog-node because the SDK does not expose the
 * provider's person-deletion endpoint.
 */
export async function deletePostHogUser(distinctId: string): Promise<void> {
	if (!posthogEnabled || !PUBLIC_POSTHOG_PROJECT_TOKEN) return;

	const personalApiKey = POSTHOG_PERSONAL_API_KEY;
	const projectId = POSTHOG_PROJECT_ID;
	if (!personalApiKey || !projectId) {
		throw new Error('PostHog deletion is not configured');
	}

	const apiHost = (POSTHOG_API_HOST ?? 'https://us.posthog.com').replace(/\/+$/, '');
	const endpoint = new URL(
		`/api/projects/${encodeURIComponent(projectId)}/persons/bulk_delete/`,
		`${apiHost}/`
	);

	endpoint.searchParams.set('delete_events', 'true');
	endpoint.searchParams.set('delete_recordings', 'true');
	endpoint.searchParams.set('distinct_ids', JSON.stringify([distinctId]));

	const response = await fetch(endpoint, {
		method: 'POST',
		headers: {
			Accept: 'application/json',
			Authorization: `Bearer ${personalApiKey}`
		}
	});
	if (!response.ok) {
		throw new Error(`PostHog deletion failed with status ${response.status}`);
	}
}
