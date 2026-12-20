import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { authorizeFeatureRequest } from '#lib/agent/access.server.js';
import { listLessons } from '#lib/lessons/store.server.js';

/**
 * List published handcrafted lessons plus this user's Pip lessons when Super pip is available.
 */
export const GET = withAuthedHandler(
	async (event, userId) => {
		const course = event.url.searchParams.get('course')?.trim() || undefined;
		const pipAccess = await authorizeFeatureRequest(event, userId, 'pip');
		const lessons = await listLessons(userId, {
			course,
			canLoadPip: pipAccess.allowed
		});
		return Response.json({
			lessons,
			pip: {
				allowed: pipAccess.allowed,
				...(pipAccess.allowed
					? {}
					: { code: pipAccess.code, message: pipAccess.message })
			}
		});
	},
	{ logLabel: 'List lessons error', errorMessage: 'Failed to load lessons' }
);
