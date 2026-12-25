import { APIError } from 'better-auth/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getSessionFromCtx, getAgeConfirmedAt } = vi.hoisted(() => ({
	getSessionFromCtx: vi.fn(),
	getAgeConfirmedAt: vi.fn()
}));

vi.mock('better-auth/api', async () => {
	const actual = await vi.importActual<typeof import('better-auth/api')>('better-auth/api');
	return { ...actual, getSessionFromCtx };
});

vi.mock('#lib/dickie/personalization/profile.server.js', () => ({
	getAgeConfirmedAt
}));

import { assertOAuthConsentEligible } from '#lib/auth/oauth-consent.server.js';

function ctx(body: unknown) {
	return {
		path: '/oauth2/consent',
		body,
		context: {},
		headers: new Headers()
	} as never;
}

describe('assertOAuthConsentEligible', () => {
	beforeEach(() => {
		getSessionFromCtx.mockReset();
		getAgeConfirmedAt.mockReset();
	});

	it('allows deny without eligibility checks', async () => {
		await expect(assertOAuthConsentEligible(ctx({ accept: false }))).resolves.toBeUndefined();
		expect(getSessionFromCtx).not.toHaveBeenCalled();
	});

	it('rejects accept when email is unverified', async () => {
		getSessionFromCtx.mockResolvedValue({
			user: { id: 'u1', emailVerified: false }
		});
		await expect(assertOAuthConsentEligible(ctx({ accept: true }))).rejects.toBeInstanceOf(
			APIError
		);
	});

	it('rejects accept when age is unconfirmed', async () => {
		getSessionFromCtx.mockResolvedValue({
			user: { id: 'u1', emailVerified: true }
		});
		getAgeConfirmedAt.mockResolvedValue(null);
		await expect(assertOAuthConsentEligible(ctx({ accept: true }))).rejects.toBeInstanceOf(
			APIError
		);
	});

	it('allows accept when verified and age-confirmed', async () => {
		getSessionFromCtx.mockResolvedValue({
			user: { id: 'u1', emailVerified: true }
		});
		getAgeConfirmedAt.mockResolvedValue(new Date());
		await expect(assertOAuthConsentEligible(ctx({ accept: true }))).resolves.toBeUndefined();
	});
});
