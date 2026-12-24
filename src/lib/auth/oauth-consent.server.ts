import { APIError, getSessionFromCtx } from 'better-auth/api';
import { getAgeConfirmedAt } from '#lib/dickie/personalization/profile.server.js';

/** Reject oauth2 consent accept when the account is not verified and age-confirmed. */
export async function assertOAuthConsentEligible(
	ctx: Parameters<typeof getSessionFromCtx>[0] & { path: string; body?: unknown }
): Promise<void> {
	if (ctx.path !== '/oauth2/consent' || !ctx.body || typeof ctx.body !== 'object') return;
	if ((ctx.body as { accept?: unknown }).accept !== true) return;

	const session = await getSessionFromCtx(ctx);
	if (!session?.user.emailVerified) {
		throw new APIError('FORBIDDEN', { message: 'Verify your email before connecting.' });
	}
	if (!(await getAgeConfirmedAt(session.user.id))) {
		throw new APIError('FORBIDDEN', { message: 'Finish onboarding before connecting.' });
	}
}
