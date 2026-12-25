import { limitWithSlidingWindow } from '#lib/server/memory-rate-limit.server.js';

const USER_WINDOW_MS = 10 * 60 * 1_000;
const USER_LIMIT = 8;
const QUESTION_WINDOW_MS = 5 * 60 * 1_000;
const QUESTION_LIMIT = 2;

export type FrqGradeRateLimitDecision = {
	allowed: boolean;
	retryAt: number | null;
	degraded: boolean;
};

/**
 * Cap expensive FRQ grading calls per user, with a short per-question cooldown
 * so new submissionIds cannot bypass the limit.
 */
export async function limitFrqGrading(
	userId: string,
	questionId: string
): Promise<FrqGradeRateLimitDecision> {
	const userResult = limitWithSlidingWindow({
		prefix: 'rate:frq-grade:user',
		identifier: `user:${userId}`,
		limit: USER_LIMIT,
		windowMs: USER_WINDOW_MS
	});
	if (!userResult.success) {
		return { allowed: false, retryAt: userResult.reset, degraded: false };
	}

	const questionResult = limitWithSlidingWindow({
		prefix: 'rate:frq-grade:question',
		identifier: `user:${userId}:q:${questionId}`,
		limit: QUESTION_LIMIT,
		windowMs: QUESTION_WINDOW_MS
	});
	return {
		allowed: questionResult.success,
		retryAt: questionResult.success ? null : questionResult.reset,
		degraded: false
	};
}

export function frqGradeRateLimitedResponse(retryAt: number | null): Response {
	return Response.json(
		{ error: 'Too many grading requests. Please try again shortly.', retryAt },
		retryAt
			? {
					status: 429,
					headers: {
						'Retry-After': String(Math.max(1, Math.ceil((retryAt - Date.now()) / 1000)))
					}
				}
			: { status: 429 }
	);
}
