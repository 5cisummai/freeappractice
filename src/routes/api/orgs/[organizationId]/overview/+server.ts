import { capturePostHogServerEvent } from '#lib/server/posthog.js';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { getGroupOverview } from '#lib/auth/group-views.server.js';
import { timezoneFromRequest } from '#lib/users/timezone.js';

export const GET = withAuthedHandler(
	async (event, userId) => {
		const organizationId = event.params.organizationId?.trim();
		if (!organizationId)
			return Response.json({ error: 'Organization is required.' }, { status: 400 });
		const timeZone = timezoneFromRequest(event.request, event.cookies);
		const overview = await getGroupOverview(userId, organizationId, timeZone);
		capturePostHogServerEvent(event.request, {
			distinctId: userId,
			event: 'study_group_overview_loaded',
			properties: { group_id: organizationId }
		});
		return Response.json(overview);
	},
	{ logLabel: 'Group overview error', errorMessage: 'Failed to load study group' }
);
