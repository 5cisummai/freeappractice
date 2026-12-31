import { checkout, polar } from '@polar-sh/better-auth';
import { createAppPolarClient } from '#lib/billing/polar.server.js';
import { betterAuth } from 'better-auth';
import { describe, expect, it, vi } from 'vitest';
import { isSupporterCodeOnly } from '#lib/flags.js';
import { restrictCheckout } from '#lib/auth/checkout.server.js';

vi.mock('#lib/flags.js', () => ({ isSupporterCodeOnly: vi.fn(async () => false) }));
vi.mock('#lib/server/neon/db.js', () => ({ getNeonDatabase: vi.fn() }));

const baseURL = 'http://localhost:3000';
const auth = betterAuth({
	baseURL,
	secret: 'local-test-only-checkout-integration-secret',
	hooks: { before: restrictCheckout },
	plugins: [
		polar({
			client: createAppPolarClient('test', 'sandbox'),
			use: [
				checkout({
					authenticatedUsersOnly: true,
					products: [
						{ slug: 'super-monthly', productId: 'monthly' },
						{ slug: 'super-yearly', productId: 'yearly' }
					]
				})
			]
		})
	]
});

function submit(body: unknown) {
	return auth.handler(
		new Request(`${baseURL}/api/auth/checkout`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Origin: baseURL },
			body: JSON.stringify(body)
		})
	);
}

describe('Polar checkout policy', () => {
	it('blocks direct checkout in code-only mode', async () => {
		vi.mocked(isSupporterCodeOnly).mockResolvedValueOnce(true);
		expect((await submit({ slug: 'super-monthly' })).status).toBe(403);
	});

	it.each(['super-monthly', 'super-yearly'])('requires authentication for %s', async (slug) => {
		expect((await submit({ slug })).status).toBe(401);
	});

	it.each([
		{ products: ['other'] },
		{ slug: 'unknown' },
		{ slug: 'super-monthly', trial_interval: 'month' },
		{ slug: 'super-yearly', discount_id: 'discount' },
		{ slug: 'super-monthly', success_url: '/other' }
	])('rejects invalid checkout selections: %j', async (body) => {
		const response = await submit(body);
		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({ message: 'Invalid checkout selection' });
	});
});
