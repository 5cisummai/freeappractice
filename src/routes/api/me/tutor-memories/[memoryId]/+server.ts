import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import {
	deleteTutorMemory,
	isTutorMemoryConfigured,
	resolveTutorMemoryId
} from '#lib/dickie/memory/service.server.js';

export const DELETE = withAuthedHandler(
	async (event, userId) => {
		// Memory deletion stays available without a paid plan so students can always remove their data.
		const memoryId = event.params.memoryId?.trim();
		if (!memoryId || memoryId.length > 200) {
			return Response.json({ error: 'A valid memoryId is required' }, { status: 400 });
		}
		if (!isTutorMemoryConfigured()) {
			return Response.json({ error: 'Dickie memory is not configured' }, { status: 503 });
		}

		try {
			const resolvedMemoryId = await resolveTutorMemoryId(userId, memoryId);
			if (!resolvedMemoryId)
				return Response.json({ error: 'Dickie memory was not found' }, { status: 404 });
			await deleteTutorMemory(userId, resolvedMemoryId);
		} catch (error) {
			if (error instanceof Error && error.message === 'Tutor memory was not found') {
				return Response.json({ error: 'Dickie memory was not found' }, { status: 404 });
			}
			throw error;
		}

		return Response.json({ deleted: true });
	},
	{ logLabel: 'Delete tutor memory error', errorMessage: 'Failed to delete Dickie memory' }
);
