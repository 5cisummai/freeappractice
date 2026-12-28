import { describe, expect, it } from 'vitest';
import {
	isAnonymousMcqFetch,
	isEmailDeliveryStatus,
	isPolarWebhook,
	isResendWebhook,
	shouldSkipGlobalApiRateLimit,
	shouldSkipSessionLookup
} from '#lib/server/request-policy.server.js';

describe('request policy', () => {
	it('keeps session lookup for live routes with their own classroom limits', () => {
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/live')).toBe(true);
		expect(shouldSkipGlobalApiRateLimit('GET', '/api/live/A23BCD')).toBe(true);
		expect(shouldSkipSessionLookup('POST', '/api/live')).toBe(false);
		expect(shouldSkipSessionLookup('GET', '/api/live/A23BCD')).toBe(false);
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/live/A23BCD')).toBe(false);
		expect(shouldSkipGlobalApiRateLimit('GET', '/api/live/A23BCD/other')).toBe(false);
	});

	it('treats anonymous MCQ fetch as one hot path', () => {
		expect(isAnonymousMcqFetch('POST', '/api/question')).toBe(true);
		expect(shouldSkipSessionLookup('POST', '/api/question')).toBe(true);
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/question')).toBe(true);
		expect(shouldSkipSessionLookup('GET', '/api/question')).toBe(false);
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/question/feedback')).toBe(false);
	});

	it('exempts the Resend webhook from session and global API policy', () => {
		expect(isResendWebhook('POST', '/api/webhooks/resend')).toBe(true);
		expect(shouldSkipSessionLookup('POST', '/api/webhooks/resend')).toBe(true);
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/webhooks/resend')).toBe(true);
		expect(isResendWebhook('GET', '/api/webhooks/resend')).toBe(false);
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/webhooks/resend/')).toBe(false);
	});

	it('exempts the exact Polar webhook from session and anonymous API throttle', () => {
		expect(isPolarWebhook('POST', '/api/auth/polar/webhooks')).toBe(true);
		expect(shouldSkipSessionLookup('POST', '/api/auth/polar/webhooks')).toBe(true);
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/auth/polar/webhooks')).toBe(true);
		expect(isPolarWebhook('GET', '/api/auth/polar/webhooks')).toBe(false);
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/auth/polar/webhooks/')).toBe(false);
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/auth/polar')).toBe(false);
		expect(shouldSkipGlobalApiRateLimit('POST', '/api/auth/checkout')).toBe(false);
	});

	it('skips session lookup for an opaque email delivery status ID', () => {
		expect(
			isEmailDeliveryStatus('GET', '/api/email-delivery/123e4567-e89b-12d3-a456-426614174000')
		).toBe(true);
		expect(
			shouldSkipSessionLookup('GET', '/api/email-delivery/123e4567-e89b-12d3-a456-426614174000')
		).toBe(true);
		expect(shouldSkipGlobalApiRateLimit('GET', '/api/email-delivery/not-a-uuid')).toBe(false);
	});

	it('skips session lookup for public marketing GET routes', () => {
		expect(shouldSkipSessionLookup('GET', '/')).toBe(true);
		expect(shouldSkipSessionLookup('GET', '/practice/ap-biology')).toBe(true);
		expect(shouldSkipSessionLookup('GET', '/blog')).toBe(true);
		expect(shouldSkipSessionLookup('GET', '/blog/ap-biology-tips')).toBe(true);
		expect(shouldSkipSessionLookup('GET', '/subjects')).toBe(true);
		expect(shouldSkipSessionLookup('GET', '/app')).toBe(false);
		expect(shouldSkipSessionLookup('GET', '/login')).toBe(false);
	});
});
