import { matchesPublicMarketingPath } from '#lib/routes/public-marketing.js';
import { isEmailDeliveryId } from '#lib/auth/email-delivery.js';

const RESEND_WEBHOOK_PATH = '/api/webhooks/resend';
/** Exact Better Auth Polar webhook endpoint (`@polar-sh/better-auth` → `/polar/webhooks`). */
const POLAR_WEBHOOK_PATH = '/api/auth/polar/webhooks';
const EMAIL_DELIVERY_STATUS_PREFIX = '/api/email-delivery/';

/** Hot anonymous MCQ pool fetches — skip session lookup and global Redis rate limiting. */
export function isAnonymousMcqFetch(method: string, pathname: string): boolean {
	return method === 'POST' && (pathname === '/api/question' || pathname === '/api/questions/batch');
}

/** Resend cannot provide an app session, and webhook retries must not be rate limited. */
export function isResendWebhook(method: string, pathname: string): boolean {
	return method === 'POST' && pathname === RESEND_WEBHOOK_PATH;
}

/**
 * Polar cannot provide an app session; retries must not hit the anonymous API throttle.
 * Signature verification remains in the Polar Better Auth webhook handler.
 */
export function isPolarWebhook(method: string, pathname: string): boolean {
	return method === 'POST' && pathname === POLAR_WEBHOOK_PATH;
}

export function isEmailDeliveryStatus(method: string, pathname: string): boolean {
	return (
		method === 'GET' &&
		pathname.startsWith(EMAIL_DELIVERY_STATUS_PREFIX) &&
		isEmailDeliveryId(pathname.slice(EMAIL_DELIVERY_STATUS_PREFIX.length))
	);
}

export function shouldSkipSessionLookup(method: string, pathname: string): boolean {
	if (
		isAnonymousMcqFetch(method, pathname) ||
		isResendWebhook(method, pathname) ||
		isPolarWebhook(method, pathname) ||
		isEmailDeliveryStatus(method, pathname)
	)
		return true;
	return method === 'GET' && matchesPublicMarketingPath(pathname);
}

export function shouldSkipGlobalApiRateLimit(method: string, pathname: string): boolean {
	return (
		// Room handlers allow classroom bursts from one IP and limit individual players.
		(method === 'POST' && pathname === '/api/live') ||
		(method === 'GET' && /^\/api\/live\/[A-Z0-9]{6}$/.test(pathname)) ||
		isAnonymousMcqFetch(method, pathname) ||
		isResendWebhook(method, pathname) ||
		isPolarWebhook(method, pathname)
	);
}
