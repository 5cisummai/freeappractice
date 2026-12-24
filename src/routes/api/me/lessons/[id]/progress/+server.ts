import { z } from 'zod';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { authorizeFeatureRequest } from '#lib/dickie/access.server.js';
import { readJsonBody } from '#lib/server/request-body.server.js';
import {
	LessonAccessError,
	LessonNotFoundError,
	LessonValidationError,
	saveProgress
} from '#lib/lessons/store.server.js';

const progressBody = z
	.strictObject({
		currentBlockId: z.string().trim().min(1).max(64).optional(),
		completeBlockId: z.string().trim().min(1).max(64).optional(),
		answer: z.string().trim().min(1).max(500).optional()
	})
	.refine(
		(value) =>
			value.currentBlockId !== undefined ||
			value.completeBlockId !== undefined ||
			value.answer !== undefined,
		{ message: 'No progress fields' }
	);

/** Merge lesson progress and grade checkpoint answers against stored keys. */
export const PUT = withAuthedHandler(
	async (event, userId) => {
		const id = event.params.id;
		if (!id) return Response.json({ error: 'Lesson id required' }, { status: 400 });
		if (!event.request.headers.get('content-type')?.startsWith('application/json')) {
			return new Response(null, { status: 415 });
		}

		const body = await readJsonBody(event.request, 8000).catch(() => null);
		const parsed = progressBody.safeParse(body);
		if (!parsed.success) {
			return Response.json({ error: 'Invalid progress payload' }, { status: 400 });
		}

		const dickieAccess = await authorizeFeatureRequest(event, userId, 'dickie');
		try {
			const lesson = await saveProgress(userId, id, parsed.data, {
				canLoadDickie: dickieAccess.allowed
			});
			return Response.json({ lesson });
		} catch (error) {
			if (error instanceof LessonNotFoundError) {
				return Response.json({ error: error.message }, { status: 404 });
			}
			if (error instanceof LessonAccessError) {
				return Response.json({ error: error.message }, { status: 403 });
			}
			if (error instanceof LessonValidationError) {
				return Response.json({ error: error.message }, { status: 400 });
			}
			throw error;
		}
	},
	{ logLabel: 'Save lesson progress error', errorMessage: 'Failed to save lesson progress' }
);
