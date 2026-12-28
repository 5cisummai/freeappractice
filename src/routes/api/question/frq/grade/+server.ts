import { checkPractice } from '#lib/dickie/proactive.server.js';
import type { RequestHandler } from './$types';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { PracticeAccessError } from '#lib/users/practice-context.server.js';
import { FrqQuestionNotFoundError } from '#lib/question-bank/frq/model.server.js';
import {
	FrqAttemptInProgressError,
	InvalidFrqResponseError,
	gradeFrqAttempt
} from '#lib/grading/frq/attempts.server.js';
import {
	frqGradeRateLimitedResponse,
	limitFrqGrading
} from '#lib/grading/frq/rate-limit.server.js';
import { requireFrqPracticeEnabled } from '#lib/question-bank/frq/gate.server.js';
import { FrqGradeRequestSchema } from '#lib/question-bank/frq/types.js';
import { capturePostHogServerEvent } from '#lib/server/posthog.js';
export const config = { maxDuration: 60 };

export const POST: RequestHandler = withAuthedHandler(
	async (event, userId) => {
		const startedAt = Date.now();
		const gated = await requireFrqPracticeEnabled();
		if (gated) return gated;
		const parsed = FrqGradeRequestSchema.safeParse(await event.request.json().catch(() => null));
		if (!parsed.success) {
			return Response.json(
				{ error: parsed.error.issues[0]?.message ?? 'Invalid written response' },
				{ status: 400 }
			);
		}
		const rate = await limitFrqGrading(userId, parsed.data.questionId);
		if (!rate.allowed) return frqGradeRateLimitedResponse(rate.retryAt);
		try {
			const attempt = await gradeFrqAttempt(userId, parsed.data);
			checkPractice(userId, 'frq', attempt.id);
			capturePostHogServerEvent(event.request, {
				distinctId: userId,
				event: 'frq_response_graded',
				properties: {
					course: attempt.course,
					unit: attempt.unit,
					grading_latency_ms: Date.now() - startedAt,
					points_earned: attempt.grade.pointsEarned,
					points_available: attempt.grade.pointsAvailable,
					percentage: attempt.grade.percentage
				}
			});
			return Response.json({ attempt });
		} catch (error) {
			if (error instanceof PracticeAccessError) throw error;
			if (error instanceof FrqQuestionNotFoundError) {
				return Response.json({ error: error.message }, { status: 404 });
			}
			if (error instanceof InvalidFrqResponseError) {
				return Response.json({ error: error.message }, { status: 400 });
			}
			if (error instanceof FrqAttemptInProgressError) {
				return Response.json({ error: error.message }, { status: 409 });
			}
			capturePostHogServerEvent(event.request, {
				distinctId: userId,
				event: 'frq_grading_failed',
				properties: {
					grading_latency_ms: Date.now() - startedAt,
					error_type: error instanceof Error ? error.name : 'unknown'
				}
			});
			throw error;
		}
	},
	{ logLabel: 'FRQ grading error', errorMessage: 'Failed to grade written response' }
);
