import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import {
	deleteAllTutorMemories,
	getMemoryDisclosureDenial,
	publicTutorMemory,
	isTutorMemoryConfigured,
	listTutorMemories
} from '#lib/dickie/memory/service.server.js';
import { authorizeFeatureRequest } from '#lib/dickie/access.server.js';
import {
	getTutorProfileView,
	markMemoryDisclosureSeen
} from '#lib/dickie/personalization/profile.server.js';
import { getTutorProfileViewForRequest } from '#lib/dickie/access.server.js';

async function requireMemoryAccess(
	event: Parameters<typeof GET>[0],
	userId: string
): Promise<Response | null> {
	const access = await authorizeFeatureRequest(event, userId, 'memory');
	return access.allowed
		? null
		: Response.json({ error: access.message }, { status: access.status });
}

export const GET = withAuthedHandler(
	async (event, userId) => {
		const denial = await requireMemoryAccess(event, userId);
		if (denial) return denial;
		const profile = await getTutorProfileViewForRequest(event.locals, userId);
		const memories = await listTutorMemories(userId);
		return Response.json({
			memories: await Promise.all(memories.map((memory) => publicTutorMemory(userId, memory))),
			memory: {
				enabled: profile.memoryEnabled,
				configured: isTutorMemoryConfigured(),
				disclosureAcknowledged: Boolean(profile.memoryDisclosureSeenAt)
			}
		});
	},
	{ logLabel: 'List tutor memories error', errorMessage: 'Failed to list Dickie memories' }
);

export const POST = withAuthedHandler(
	async (event, userId) => {
		const planDenial = await requireMemoryAccess(event, userId);
		if (planDenial) return planDenial;
		const denial = await getMemoryDisclosureDenial(userId);
		if (denial) return Response.json({ error: denial.error }, { status: 403 });
		await markMemoryDisclosureSeen(userId);
		const profile = await getTutorProfileView(userId);
		return Response.json({
			acknowledged: true,
			memoryDisclosureSeenAt: profile.memoryDisclosureSeenAt,
			memoryEnabled: profile.memoryEnabled,
			configured: isTutorMemoryConfigured()
		});
	},
	{
		logLabel: 'Acknowledge tutor memory error',
		errorMessage: 'Failed to acknowledge Dickie memory'
	}
);

export const DELETE = withAuthedHandler(
	async (_event, userId) => {
		// Memory deletion stays available without a paid plan so students can always remove their data.
		if (!isTutorMemoryConfigured()) {
			return Response.json({ error: 'Dickie memory is not configured' }, { status: 503 });
		}

		await deleteAllTutorMemories(userId);
		return Response.json({ deleted: true });
	},
	{
		logLabel: 'Delete all tutor memories error',
		errorMessage: 'Failed to delete Dickie memories'
	}
);
