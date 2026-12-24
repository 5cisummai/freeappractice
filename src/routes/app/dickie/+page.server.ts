import { liveVoices } from '#lib/dickie/live.server.js';
import { getPlanAccessForRequest } from '#lib/dickie/access.server.js';
import { planHasFeature } from '#lib/billing/plans.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { plan } = await getPlanAccessForRequest(locals, locals.userId!);
	return {
		liveVoices: liveVoices().map(({ name }) => name),
		dickieIncluded: planHasFeature(plan, 'dickie')
	};
};
