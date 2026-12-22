import { getPlanAccessForRequest } from '#lib/agent/access.server.js';
import { planAllows } from '#lib/billing/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { plan } = await getPlanAccessForRequest(locals, locals.userId!);
	return { dickieIncluded: planAllows(plan, 'dickie') };
};
