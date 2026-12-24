import { APIError, createAuthMiddleware } from 'better-auth/api';
import { z } from 'zod';
import { POLAR_CHECKOUT_PRODUCTS } from '#lib/billing/polar.server.js';

// Polar's products option maps slugs but does not restrict checkout overrides.
const checkoutSelection = z.strictObject({
	slug: z.enum(POLAR_CHECKOUT_PRODUCTS.map(({ slug }) => slug))
});

export function assertCheckoutSelection(ctx: { path: string; body?: unknown }): void {
	if (ctx.path === '/checkout' && !checkoutSelection.safeParse(ctx.body).success) {
		throw new APIError('BAD_REQUEST', { message: 'Invalid checkout selection' });
	}
}

export const restrictCheckout = createAuthMiddleware(async (ctx) => {
	assertCheckoutSelection(ctx);
});
