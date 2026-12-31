import * as Sentry from '@sentry/sveltekit';
import { sequence, type Handle, type HandleServerError } from '@sveltejs/kit/hooks';
import { auth } from '#lib/auth/server.js';
import { logger } from '#lib/server/logger.js';
import { getAllowedOrigins } from '#lib/auth/trusted-origins.server.js';
import { capturePostHogServerEvent } from '#lib/server/posthog.js';
import { normalizeClientIp } from '#lib/server/client-ip.server.js';
import { createPostHogProxyRequestInit } from '#lib/server/posthog-proxy.js';
import { building, dev } from '$app/env';
import { isLiveQuizzesEnabled } from '#lib/flags.js';
import { isIgnoredSentryError } from '#lib/sentry-ignore.js';
import { isAccountSurface, isAgeGateExempt } from '#lib/auth/account-surface.server.js';
import { getAgeConfirmedAtForRequest } from '#lib/dickie/access.server.js';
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

	if (
		event.url.pathname === '/mcp-consent' ||
		// Prerender has no query string; reading searchParams throws during `building`.
		(!building && event.url.pathname === '/login' && event.url.searchParams.has('sig'))
	) {
		response.headers.set('Referrer-Policy', 'no-referrer');
		response.headers.set('Cache-Control', 'no-store');
	}

	if (event.url.pathname === '/' || event.url.pathname === '') {
		// The homepage is public and identical for authenticated and anonymous users;
		// authentication only redirects client-side. Cache at the edge/CDN.
		if (event.request.method === 'GET' && response.status === 200) {
			response.headers.set(
				'Cache-Control',
				'public, max-age=0, s-maxage=60, stale-while-revalidate=60'
			);
		}
	}

	if (event.url.pathname === '/dickie-sandbox' && response.status === 200) {
		response.headers.set('X-Frame-Options', 'SAMEORIGIN');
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

const clientIpHandle: Handle = async ({ event, resolve }) => {
	if (!building) {
		normalizeClientIp(
			event.request.headers,
			event.getClientAddress,
			!dev && Boolean(process.env.RAILWAY_ENVIRONMENT_ID)
		);
	}
	return resolve(event);
};

const posthogProxyHandle: Handle = async ({ event, resolve }) => {
	const { pathname } = event.url;

	if (!dev && !building && pathname.startsWith('/ingest/')) {
		const useAssetHost =
			pathname.startsWith('/ingest/static/') || pathname.startsWith('/ingest/array/');
		const hostname = useAssetHost ? 'us-assets.i.posthog.com' : 'us.i.posthog.com';

		const url = new URL(event.request.url);
		url.protocol = 'https:';
		url.hostname = hostname;
		url.port = '443';
		url.pathname = pathname.replace(/^\/ingest/, '');

		const clientIp = event.request.headers.get('x-real-ip');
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
		(event.url.pathname.startsWith('/api/') || event.route.id === '/mcp') &&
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

export function init() {
	if (building) return;
	let running = false;
	const timer = setInterval(async () => {
		if (running) return;
		running = true;
		try {
			if (!(await isLiveQuizzesEnabled())) return;
			const { maintainRooms } = await import('#lib/practice/live/room.server.js');
			await maintainRooms();
		} catch (error) {
			logger.error('Live quiz maintenance failed', { error });
		} finally {
			running = false;
		}
	}, 60_000);
	timer.unref();
	import.meta.hot?.dispose(() => clearInterval(timer));
}

export const handle = sequence(
	clientIpHandle,
	Sentry.sentryHandle(),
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
