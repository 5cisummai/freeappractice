import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { getTutorProfileViewForRequest } from '#lib/dickie/access.server.js';
import { getUserSettings } from '#lib/users/settings.server.js';

export const GET = withAuthedHandler(
	async (event, userId) => {
		const profile = await getTutorProfileViewForRequest(event.locals, userId);
		return Response.json(await getUserSettings(userId, profile));
	},
	{ logLabel: 'Settings error', errorMessage: 'Failed to load settings' }
);
