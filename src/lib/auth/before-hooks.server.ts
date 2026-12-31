import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import { getAgeConfirmedAt } from '#lib/dickie/personalization/profile.server.js';
import { assertCheckoutSelection } from './checkout.server.js';
import { assertOAuthConsentEligible } from './oauth-consent.server.js';

/** Shared Better Auth before-hook: billing eligibility + OAuth consent eligibility. */
export const authBeforeHooks = createAuthMiddleware(async (ctx) => {
	await assertCheckoutSelection(ctx);
	if (ctx.path === '/checkout' || ctx.path === '/customer/portal') {
		const session = await getSessionFromCtx(ctx);
		if (!session) throw new APIError('UNAUTHORIZED', { message: 'Authentication required' });
		if (!(await getAgeConfirmedAt(session.user.id))) {
			throw new APIError('FORBIDDEN', { message: 'Confirm your age before using billing.' });
		}
	}
	await assertOAuthConsentEligible(ctx);
});
