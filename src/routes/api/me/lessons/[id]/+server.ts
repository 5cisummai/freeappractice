import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { authorizeFeatureRequest } from '#lib/agent/access.server.js';
import {
	getLessonForUser,
	LessonAccessError,
	LessonNotFoundError
} from '#lib/lessons/store.server.js';

/** Load one lesson as a student view with progress. */
export const GET = withAuthedHandler(
	async (event, userId) => {
		const id = event.params.id;
		if (!id) return Response.json({ error: 'Lesson id required' }, { status: 400 });

		const pipAccess = await authorizeFeatureRequest(event, userId, 'pip');
		try {
			const lesson = await getLessonForUser(userId, id, {
				canLoadPip: pipAccess.allowed
			});
			return Response.json({ lesson });
		} catch (error) {
			if (error instanceof LessonNotFoundError) {
				return Response.json({ error: error.message }, { status: 404 });
			}
			if (error instanceof LessonAccessError) {
				return Response.json({ error: error.message }, { status: 403 });
			}
			throw error;
		}
	},
	{ logLabel: 'Get lesson error', errorMessage: 'Failed to load lesson' }
);
