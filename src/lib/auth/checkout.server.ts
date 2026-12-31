import { APIError, createAuthMiddleware } from 'better-auth/api';
import { isSupporterCodeOnly } from '#lib/flags.js';
import { z } from 'zod';
import { POLAR_CHECKOUT_PRODUCTS } from '#lib/billing/polar.server.js';

// Polar's products option maps slugs but does not restrict checkout overrides.
const checkoutSelection = z.strictObject({
	slug: z.enum(POLAR_CHECKOUT_PRODUCTS.map(({ slug }) => slug))
});

export async function assertCheckoutSelection(ctx: {
	path: string;
	body?: unknown;
}): Promise<void> {
	if (ctx.path !== '/checkout') return;
	if (await isSupporterCodeOnly()) {
		throw new APIError('FORBIDDEN', { message: 'Redeem a code to access Supporter.' });
	}
	if (!checkoutSelection.safeParse(ctx.body).success) {
		throw new APIError('BAD_REQUEST', { message: 'Invalid checkout selection' });
	}
}

export const restrictCheckout = createAuthMiddleware(async (ctx) => {
	await assertCheckoutSelection(ctx);
});
