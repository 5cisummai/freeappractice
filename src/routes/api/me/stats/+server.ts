import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { loadUserDashboardData } from '#lib/users/dashboard.server.js';
import { timezoneFromRequest } from '#lib/users/timezone.js';

export const GET = withAuthedHandler(
	async (event, userId) => {
		const timeZone = timezoneFromRequest(event.request, event.cookies);
		const { stats } = await loadUserDashboardData(userId, timeZone);
		return Response.json(stats);
	},
	{ logLabel: 'Stats error', errorMessage: 'Failed to fetch statistics' }
);
