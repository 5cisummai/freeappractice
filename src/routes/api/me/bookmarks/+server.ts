import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { getBookmarkedQuestions, toggleBookmark } from '#lib/users/bookmarks.server.js';
import { capturePostHogServerEvent } from '#lib/server/posthog.js';
import { PracticeAccessError, requirePracticeSession } from '#lib/users/practice-context.server.js';

export const GET = withAuthedHandler(
	async (_event, userId) => {
		const questions = await getBookmarkedQuestions(userId);
		return Response.json({ bookmarks: questions });
	},
	{ logLabel: 'Get bookmarks error', errorMessage: 'Failed to fetch bookmarks' }
);

export const POST = withAuthedHandler(
	async (event, userId) => {
		const body = await event.request.json().catch(() => null);
		const questionId = body && typeof body === 'object' ? body.questionId : null;
		const practiceSessionId =
			body && typeof body === 'object' && typeof body.practiceSessionId === 'string'
				? body.practiceSessionId
				: '';
		if (!questionId || typeof questionId !== 'string') {
			return Response.json({ error: 'questionId is required' }, { status: 400 });
		}

		if (practiceSessionId) {
			try {
				await requirePracticeSession(userId, practiceSessionId);
			} catch (error) {
				if (error instanceof PracticeAccessError) {
					return Response.json({ error: error.message }, { status: 403 });
				}
				throw error;
			}
		}

		const bookmarked = await toggleBookmark(userId, questionId);
		capturePostHogServerEvent(event.request, {
			distinctId: userId,
			event: 'question_bookmark_toggled',
			properties: {
				question_id: questionId,
				bookmarked
			}
		});

		return Response.json({
			message: bookmarked ? 'Bookmark added' : 'Bookmark removed',
			bookmarked
		});
	},
	{ logLabel: 'Bookmark error', errorMessage: 'Failed to bookmark question' }
);