import * as Sentry from '@sentry/sveltekit';
import { sequence, type Handle, type HandleServerError } from '@sveltejs/kit/hooks';
import { auth } from '#lib/auth/server.js';
import { logger } from '#lib/server/logger.js';
import { getAllowedOrigins } from '#lib/auth/trusted-origins.server.js';
import { capturePostHogServerEvent } from '#lib/server/posthog.js';
import { createPostHogProxyRequestInit } from '#lib/server/posthog-proxy.js';
import { FLAGS_SECRET } from '$app/env/private';
import { building, dev } from '$app/env';
import { createHandle } from 'flags/sveltekit';
import {
	stimulusQuestionsEnabled,
	frqPracticeEnabled,
	fullLengthExamsEnabled,
	isSuperFreeBetaEnabled,
	isSuperCheckoutEnabled,
	superCheckoutEnabled,
	superFreeBetaEnabled
} from '#lib/flags.js';
import { isSuperStripeConfigured } from '#lib/billing/subscriptions.server.js';
import { isIgnoredSentryError } from '#lib/sentry-ignore.js';
import { isAccountSurface, isAgeGateExempt } from '#lib/auth/account-surface.server.js';
import { getAgeConfirmedAtForRequest } from '#lib/agent/access.server.js';
import { limitApiRequests } from '#lib/server/api-rate-limit.server.js';
import {
	shouldSkipGlobalApiRateLimit,
	shouldSkipSessionLookup
} from '#lib/server/request-policy.server.js';

// ── Security headers ────────────────────────────────────────
const SECURITY_HEADERS: Record<string, string> = {
	'X-Frame-Options': 'DENY',
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Permissions-Policy':
		'camera=(), microphone=(self), geolocation=(), identity-credentials-get=(self)',
	'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload'
};

const CORS_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
const CORS_HEADERS = 'Content-Type, Authorization';
const ALLOWED_ORIGINS = getAllowedOrigins();

function applyCorsHeaders(response: Response, origin: string | null): Response {
	if (!origin || !ALLOWED_ORIGINS.has(origin)) {
		return response;
	}
	response.headers.set('Access-Control-Allow-Origin', origin);
	response.headers.set('Access-Control-Allow-Credentials', 'true');
	response.headers.set('Access-Control-Allow-Methods', CORS_METHODS);
	response.headers.set('Access-Control-Allow-Headers', CORS_HEADERS);
	const vary = response.headers.get('Vary');
	response.headers.set('Vary', vary ? `${vary}, Origin` : 'Origin');

	return response;
}

function postProcessResponse(
	response: Response,
	event: Parameters<Handle>[0]['event'],
	origin: string | null
): Response {
	for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
		response.headers.set(key, value);
	}

	if (event.url.pathname === '/' || event.url.pathname === '') {
		// The homepage is public and identical for authenticated and anonymous users;
		// authentication only redirects client-side. Cache it at Vercel's CDN.
		if (event.request.method === 'GET' && response.status === 200) {
			response.headers.set('Cache-Control', 'public, max-age=0');
			response.headers.set(
				'Vercel-CDN-Cache-Control',
				'public, s-maxage=60, stale-while-revalidate=60'
			);
		}
	}

	if (event.url.pathname.startsWith('/desmos-sandbox')) {
		const csp = response.headers.get('Content-Security-Policy');
		if (csp) {
			const patched = csp
				.replace(/(script-src\s)/, "$1'unsafe-eval' ")
				.replace(/frame-ancestors\s+'none'/, "frame-ancestors 'self'");
			response.headers.set('Content-Security-Policy', patched);
		}
		response.headers.set('X-Frame-Options', 'SAMEORIGIN');
	}

	if (event.url.pathname.startsWith('/api/')) {
		response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
		response.headers.set('Pragma', 'no-cache');
	}

	return applyCorsHeaders(response, origin);
}

const posthogProxyHandle: Handle = async ({ event, resolve }) => {
	const { pathname } = event.url;

	if (!dev && !building && pathname.startsWith('/ingest')) {
		const useAssetHost =
			pathname.startsWith('/ingest/static/') || pathname.startsWith('/ingest/array/');
		const hostname = useAssetHost ? 'us-assets.i.posthog.com' : 'us.i.posthog.com';

		const url = new URL(event.request.url);
		url.protocol = 'https:';
		url.hostname = hostname;
		url.port = '443';
		url.pathname = pathname.replace(/^\/ingest/, '');

		const clientIp = event.getClientAddress();
		const response = await fetch(
			url.toString(),
			createPostHogProxyRequestInit(event.request, clientIp)
		);

		return response;
	}

	return resolve(event);
};

const appHandle: Handle = async ({ event, resolve }) => {
	const origin = event.request.headers.get('origin');
	const isAllowedOrigin = origin !== null && ALLOWED_ORIGINS.has(origin);

	if (event.url.pathname === '/favicon.ico') {
		return new Response(null, {
			status: 308,
			headers: {
				Location: '/favicon.png'
			}
		});
	}

	if (event.request.method === 'OPTIONS') {
		if (!isAllowedOrigin) {
			return new Response(null, { status: 403 });
		}

		return applyCorsHeaders(
			new Response(null, {
				status: 204,
				headers: {
					'Access-Control-Max-Age': '86400'
				}
			}),
			origin
		);
	}

	event.locals.userId = undefined;
	event.locals.user = undefined;
	event.locals.session = undefined;
	event.locals.sessionResolved = undefined;
	event.locals.planAccess = undefined;
	event.locals.ageConfirmedAt = undefined;
	event.locals.tutorProfileView = undefined;
	event.locals.assistantFeaturesEnabled = undefined;

	// Public MCQ serve path: skip Better Auth session I/O to keep pool-hit latency low.
	// Logging, CORS, and security headers still run. FRQ and /api/me/* keep full auth.
	const skipSessionLookup = shouldSkipSessionLookup(event.request.method, event.url.pathname);

	if (!skipSessionLookup) {
		try {
			const session = await auth.api.getSession({ headers: event.request.headers });
			event.locals.sessionResolved = true;
			if (session) {
				event.locals.session = session.session;
				event.locals.user = session.user;
				event.locals.userId = session.user.id;
			}
		} catch (err) {
			logger.error('Session lookup failed', { error: err, path: event.url.pathname });
		}
	}

	if (
		event.url.pathname.startsWith('/api/') &&
		!shouldSkipGlobalApiRateLimit(event.request.method, event.url.pathname)
	) {
		const rateLimit = await limitApiRequests(event.request, event.locals.userId);
		if (!rateLimit.allowed) {
			const now = Date.now();
			const retryAfterSeconds = Math.max(
				1,
				Math.ceil(Math.max(0, (rateLimit.retryAt ?? now) - now) / 1000)
			);
			return postProcessResponse(
				new Response(JSON.stringify({ error: 'Too many requests', retryAfterSeconds }), {
					status: 429,
					headers: {
						'Content-Type': 'application/json',
						'RateLimit-Limit': String(rateLimit.limit),
						'RateLimit-Remaining': '0',
						'RateLimit-Reset': String(retryAfterSeconds),
						'Retry-After': String(retryAfterSeconds)
					}
				}),
				event,
				origin
			);
		}
	}

	if (event.request.method === 'POST' && event.url.pathname === '/api/auth/subscription/upgrade') {
		if (await isSuperFreeBetaEnabled()) {
			return new Response(
				JSON.stringify({
					error: 'Super checkout is paused while the free beta offer is available.'
				}),
				{
					status: 410,
					headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
				}
			);
		}

		if (!(await isSuperCheckoutEnabled())) {
			return new Response(
				JSON.stringify({ error: 'New Super checkout is temporarily unavailable.' }),
				{
					status: 503,
					headers: {
						'Content-Type': 'application/json',
						'Cache-Control': 'no-store'
					}
				}
			);
		}
		if (!isSuperStripeConfigured()) {
			return new Response(JSON.stringify({ error: 'Super checkout is not configured.' }), {
				status: 503,
				headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
			});
		}
		if (!event.locals.userId) {
			return new Response(JSON.stringify({ error: 'Authentication required' }), {
				status: 401,
				headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
			});
		}
		if (!(await getAgeConfirmedAtForRequest(event.locals, event.locals.userId))) {
			return new Response(
				JSON.stringify({ error: 'Confirm that you are at least 13 before choosing Super.' }),
				{
					status: 403,
					headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
				}
			);
		}
	}

	const ageGateExempt = isAgeGateExempt(event.url.pathname);
	if (event.locals.userId && isAccountSurface(event.url.pathname) && !ageGateExempt) {
		const ageConfirmedAt = await getAgeConfirmedAtForRequest(event.locals, event.locals.userId);
		if (!ageConfirmedAt) {
			if (event.url.pathname.startsWith('/api/')) {
				return new Response(
					JSON.stringify({ error: 'Confirm that you are at least 13 before using your account.' }),
					{
						status: 403,
						headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
					}
				);
			}
			if (event.url.pathname.startsWith('/app')) {
				return new Response(null, {
					status: 303,
					headers: { Location: '/app/onboarding', 'Cache-Control': 'no-store' }
				});
			}
		}
	}

	const requestStart = Date.now();

	const resolved = await resolve(event);
	const response = postProcessResponse(resolved, event, origin);

	const requestTimeMs = Date.now() - requestStart;
	const requestMeta = {
		method: event.request.method,
		url: event.url.pathname,
		status: response.status,
		requestTimeMs
	};
	if (event.url.pathname !== '/json/version') {
		if (response.status >= 500) {
			logger.error('http request failed', requestMeta);
		} else {
			logger.info('http request', requestMeta);
		}
	}

	return response;
};

export const handle = sequence(
	Sentry.sentryHandle(),
	...(!building && FLAGS_SECRET
		? [
				createHandle({
					secret: FLAGS_SECRET,
					flags: {
						frqPracticeEnabled,
						fullLengthExamsEnabled,
						stimulusQuestionsEnabled,
						superFreeBetaEnabled,
						superCheckoutEnabled
					}
				}) as Handle
			]
		: []),
	posthogProxyHandle,
	appHandle
);

export const handleError: HandleServerError = Sentry.handleErrorWithSentry(
	async ({ kind, error, event }) => {
		if (kind !== 'unknown') return;
		if (isIgnoredSentryError(error)) return;

		logger.error('Unhandled server error', {
			error,
			method: event.request.method,
			path: event.url.pathname
		});

		capturePostHogServerEvent(event.request, {
			distinctId: 'server',
			event: 'server_error',
			properties: {
				error_type: error instanceof Error ? error.name : 'UnknownError',
				status: 500,
				path: event.url.pathname
			}
		});
	}
);
