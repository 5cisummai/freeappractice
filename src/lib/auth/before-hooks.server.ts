import { createAuthMiddleware } from 'better-auth/api';
import { assertCheckoutSelection } from './checkout.server.js';
import { assertOAuthConsentEligible } from './oauth-consent.server.js';

/** Shared Better Auth before-hook: checkout slug policy + OAuth consent eligibility. */
export const authBeforeHooks = createAuthMiddleware(async (ctx) => {
	assertCheckoutSelection(ctx);
	await assertOAuthConsentEligible(ctx);
});
