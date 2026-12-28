import { getPolarBillingSummary } from '#lib/billing/polar.server.js';
import { getPlanAccessForRequest } from '#lib/dickie/access.server.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, parent }) => {
	await parent();
	const access = await getPlanAccessForRequest(locals, locals.userId!);
	const billing = await getPolarBillingSummary(locals.userId!, access.accessReason);
	return {
		plan: access.plan,
		polarAvailable: billing.polarAvailable,
		canCheckout: billing.polarAvailable && !billing.hasPolarSubscription && access.plan === 'free'
	};
};
