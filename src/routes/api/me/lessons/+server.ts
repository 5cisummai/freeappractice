import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { authorizeFeatureRequest, getPlanAccessForRequest } from '#lib/dickie/access.server.js';
import { planHasFeature } from '#lib/billing/plans.js';
import { listLessons } from '#lib/lessons/store.server.js';

/**
 * List published handcrafted lessons plus this user's Dickie lessons when Super dickie is available.
 */
export const GET = withAuthedHandler(
	async (event, userId) => {
		const course = event.url.searchParams.get('course')?.trim() || undefined;
		const [dickieAccess, access] = await Promise.all([
			authorizeFeatureRequest(event, userId, 'dickie'),
			getPlanAccessForRequest(event.locals, userId)
		]);
		const lessons = await listLessons(userId, {
			course,
			canLoadDickie: dickieAccess.allowed
		});
		return Response.json({
			lessons,
			dickie: {
				allowed: dickieAccess.allowed,
				planIncludesDickie: planHasFeature(access.plan, 'dickie'),
				...(dickieAccess.allowed
					? {}
					: { code: dickieAccess.code, message: dickieAccess.message })
			}
		});
	},
	{ logLabel: 'List lessons error', errorMessage: 'Failed to load lessons' }
);
