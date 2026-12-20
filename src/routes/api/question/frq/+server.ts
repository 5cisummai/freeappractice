import type { RequestHandler } from './$types';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import {
	emptySubtopicResponse,
	validateQuestionRequest
} from '#lib/question-bank/request.server.js';
import { requireFrqPracticeEnabled } from '#lib/question-bank/frq/gate.server.js';
import { getFrqCourseProfile } from '#lib/question-bank/frq/profiles.server.js';
import { resolveFrqPoolRequest, UnknownFrqTaskError } from '#lib/question-bank/frq/practice.js';
import { frqBank } from '#lib/question-bank/frq/bank.server.js';
import { capturePostHogServerEvent } from '#lib/server/posthog.js';
import {
	capturePathQuestionRequestMetric,
	createQuestionPathMetrics
} from '#lib/server/question-request-metrics.js';

export const config = { maxDuration: 15 };

export const POST: RequestHandler = withAuthedHandler(
	async (event, userId) => {
		const startedAt = Date.now();
		const path = createQuestionPathMetrics('frq');
		let course = '';
		let unit = '';
		let validationMs = 0;
		const gated = await requireFrqPracticeEnabled();
		if (gated) return gated;
		try {
			const validationStarted = Date.now();
			const validated = validateQuestionRequest(await event.request.json());
			validationMs = Date.now() - validationStarted;
			if (!validated.ok) {
				capturePathQuestionRequestMetric({
					path,
					startedAt,
					validationMs,
					course,
					unit,
					httpStatus: validated.response.status,
					segment: 'error',
					cached: false,
					errorType: 'validation'
				});
				return validated.response;
			}
			({ course: course, unit } = validated.value);
			if (!getFrqCourseProfile(course)) {
				return Response.json(
					{ error: 'Written-response practice is not available for this course' },
					{ status: 400 }
				);
			}
			let poolUnit = unit;
			try {
				const pool = resolveFrqPoolRequest(course, unit, validated.value.formatId);
				if (validated.value.subtopicIds && pool.storedUnit !== unit)
					return Response.json(
						{ error: 'Subtopics require a unit-based FRQ format.' },
						{ status: 400 }
					);
				poolUnit = pool.poolUnit;
			} catch (error) {
				if (error instanceof UnknownFrqTaskError) {
					return Response.json({ error: error.message }, { status: 400 });
				}
				throw error;
			}
			const outcome = await frqBank.get(course, poolUnit, {
				excludeQuestionIds: validated.value.excludeQuestionIds,
				subtopicIds: validated.value.subtopicIds,
				metrics: path,
				allowRefill: true
			});

			switch (outcome.status) {
				case 'found': {
					capturePathQuestionRequestMetric({
						path,
						startedAt,
						validationMs,
						course,
						unit,
						httpStatus: 200,
						segment: path.segment ?? 'pool_hit',
						cached: outcome.result.cached
					});
					capturePostHogServerEvent(event.request, {
						distinctId: userId,
						event: 'frq_question_requested',
						properties: {
							request_source: 'authenticated_app',
							question_type: path.questionType,
							cache_outcome: 'hit',
							provider: outcome.result.provider,
							course: course,
							unit,
							db_connect_ms: path.dbConnectMs,
							pool_query_ms: path.poolQueryMs
						}
					});
					return Response.json({
						question: outcome.result.publicQuestion,
						questionId: outcome.result.questionId,
						provider: outcome.result.provider,
						model: outcome.result.model,
						cached: outcome.result.cached,
						exclusionsReset: outcome.exclusionsReset
					});
				}
				case 'warming': {
					if (validated.value.subtopicIds) return emptySubtopicResponse();
					capturePathQuestionRequestMetric({
						path,
						startedAt,
						validationMs,
						course,
						unit,
						httpStatus: 503,
						segment: 'pool_warming',
						cached: false,
						errorType: 'busy'
					});
					return Response.json(
						{
							code: 'POOL_WARMING',
							error: 'Written-response pool is warming up. Please retry shortly.',
							retryAfterSeconds: outcome.retryAfterSeconds
						},
						{
							status: 503,
							headers: { 'Retry-After': String(outcome.retryAfterSeconds) }
						}
					);
				}
				case 'failed': {
					capturePathQuestionRequestMetric({
						path,
						startedAt,
						validationMs,
						course,
						unit,
						httpStatus: 503,
						segment: 'pool_error',
						cached: false,
						errorType: 'unknown'
					});
					return Response.json(
						{
							code: 'POOL_UNAVAILABLE',
							error: 'Written-response pool temporarily unavailable'
						},
						{ status: 503 }
					);
				}
				default: {
					const _exhaustive: never = outcome;
					return _exhaustive;
				}
			}
		} catch (error) {
			capturePathQuestionRequestMetric({
				path,
				startedAt,
				validationMs,
				course,
				unit,
				httpStatus: 500,
				segment: 'error',
				cached: false,
				errorType: 'unknown'
			});
			capturePostHogServerEvent(event.request, {
				distinctId: userId,
				event: 'frq_question_failed',
				properties: {
					request_source: 'authenticated_app',
					question_type: path.questionType,
					course: course,
					unit,
					latency_ms: Date.now() - startedAt,
					error_type: error instanceof Error ? error.name : 'unknown'
				}
			});
			throw error;
		}
	},
	{ logLabel: 'FRQ request error', errorMessage: 'Failed to load written-response practice' }
);
