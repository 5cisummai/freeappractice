import { gateway } from '#lib/server/gateway.server.js';
import type { RequestEvent, RequestHandler } from '@sveltejs/kit';
import {
	convertToModelMessages,
	createUIMessageStreamResponse,
	streamText,
	toUIMessageStream,
	type UIMessage
} from 'ai';
import { getOptionalUserId, withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { requireFrqPracticeEnabled } from '#lib/question-bank/frq/gate.server.js';
import { getFrqAttemptForUser } from '#lib/grading/frq/attempts.server.js';
import { getFrqCourseProfile } from '#lib/question-bank/frq/profiles.server.js';
import { getFrqQuestionById } from '#lib/question-bank/frq/model.server.js';
import {
	buildFrqTutorSystem,
	buildMcqTutorSystem,
	resolveTutorQuestion,
	TUTOR_MODEL
} from '#lib/tutor/service.server.js';
import {
	frqTutorChatRequestSchema,
	MAX_TUTOR_CHAT_REQUEST_BYTES,
	TUTOR_CHAT_STREAM_TIMEOUT_MS,
	tutorChatRequestSchema
} from '#lib/tutor/chat-request.js';
import { capturePostHogServerEvent } from '#lib/server/posthog.js';
import { logger } from '#lib/server/logger.js';
import { limitGenericTutor } from '#lib/tutor/rate-limit.server.js';
import { readJsonBody, RequestBodyTooLargeError } from '#lib/server/request-body.server.js';
import { getAssistantFeaturesEnabledForRequest } from '#lib/users/assistant-preferences.server.js';

type TutorKind = 'mcq' | 'frq';

async function respondToTutorChat(
	event: RequestEvent,
	kind: TutorKind,
	userId: string | undefined
): Promise<Response> {
	const { request } = event;
	if (kind === 'frq') {
		const gated = await requireFrqPracticeEnabled();
		if (gated) return gated;
	}
	if (userId && !(await getAssistantFeaturesEnabledForRequest(event.locals, userId))) {
		return Response.json(
			{ error: 'Assistant features are disabled for this account.' },
			{ status: 403 }
		);
	}

	let body: unknown;
	try {
		body = await readJsonBody(request, MAX_TUTOR_CHAT_REQUEST_BYTES);
	} catch (error) {
		if (error instanceof RequestBodyTooLargeError) {
			return Response.json({ error: 'Tutor chat request is too large' }, { status: 413 });
		}
		return Response.json({ error: 'Invalid tutor chat request' }, { status: 400 });
	}

	const result = (kind === 'frq' ? frqTutorChatRequestSchema : tutorChatRequestSchema).safeParse(
		body
	);
	if (!result.success) {
		return Response.json(
			{
				error: 'Invalid tutor chat request',
				details: result.error.issues.map((issue) => issue.message)
			},
			{ status: 400 }
		);
	}

	let system: string;
	let course: string | null | undefined;
	let unit: string | null | undefined;
	let hasSubmission = false;
	if (kind === 'frq') {
		// The FRQ route requires an authenticated user and the FRQ schema.
		if (!userId || !('attemptId' in result.data) || typeof result.data.attemptId !== 'string')
			throw new Error('Invalid FRQ context');
		const question = await getFrqQuestionById(result.data.questionId);
		if (!getFrqCourseProfile(question.course)) {
			return Response.json(
				{ error: 'Written-response practice is unavailable for this course' },
				{ status: 404 }
			);
		}
		const attempt = result.data.attemptId
			? await getFrqAttemptForUser(userId, result.data.attemptId)
			: null;
		if (result.data.attemptId && (!attempt || attempt.questionId !== result.data.questionId)) {
			return Response.json({ error: 'Written-response attempt not found' }, { status: 404 });
		}
		hasSubmission = Boolean(attempt);
		course = question.course;
		unit = question.unit;
		system = buildFrqTutorSystem({ question, attempt });
	} else {
		const question = await resolveTutorQuestion(result.data.questionId);
		if (!question) return Response.json({ error: 'Question not found' }, { status: 404 });
		course = question.course;
		unit = question.unit;
		system = buildMcqTutorSystem({
			question: question.question,
			correctAnswer: question.correctAnswer,
			explanation: question.explanation,
			course: question.course ?? '',
			unit: question.unit ?? '',
			answerChoices: {
				A: question.optionA,
				B: question.optionB,
				C: question.optionC,
				D: question.optionD
			}
		});
	}

	const rate = await limitGenericTutor(request, userId);
	if (!rate.allowed) {
		const { retryAt } = rate;
		return Response.json(
			{ error: 'Too many tutor requests. Please try again shortly.', retryAt },
			{
				status: 429,
				headers: retryAt
					? { 'Retry-After': String(Math.max(1, Math.ceil((retryAt - Date.now()) / 1000))) }
					: undefined
			}
		);
	}

	const userTurns = result.data.messages.filter((message) => message.role === 'user').length;
	capturePostHogServerEvent(request, {
		distinctId: userId ?? 'anonymous',
		event: kind === 'frq' ? 'frq_tutor_chat_started' : 'tutor_chat_started',
		properties: {
			course,
			unit,
			...(kind === 'frq' ? { has_submission: hasSubmission } : {}),
			has_prior_conversation: userTurns > 1,
			personalized: false
		}
	});

	const signal = AbortSignal.any([
		request.signal,
		AbortSignal.timeout(TUTOR_CHAT_STREAM_TIMEOUT_MS)
	]);
	const operation = kind === 'frq' ? 'chatFrq' : 'chat';
	const doneAiCall = logger.aiCall(operation, TUTOR_MODEL, {
		historyLength: result.data.messages.length,
		...(kind === 'frq' ? { course } : {})
	});
	try {
		const stream = streamText({
			model: gateway(TUTOR_MODEL),
			instructions: system,
			messages: await convertToModelMessages(result.data.messages as UIMessage[]),
			maxOutputTokens: 500,
			abortSignal: signal,
			onFinish: ({ usage }) => doneAiCall({ completionTokens: usage.outputTokens })
		});
		return createUIMessageStreamResponse({
			stream: toUIMessageStream({ stream: stream.stream }),
			headers: { 'Cache-Control': 'no-cache', Connection: 'keep-alive' }
		});
	} catch (error) {
		if (!signal.aborted && !(error instanceof Error && error.name === 'AbortError')) {
			logger.error(`[ai] ${operation} failed`, { model: TUTOR_MODEL, error });
		}
		throw error;
	}
}

export function handleTutorChat({ kind }: { kind: TutorKind }): RequestHandler {
	if (kind === 'frq') {
		return withAuthedHandler((event, userId) => respondToTutorChat(event, kind, userId), {
			logLabel: 'FRQ tutor chat error',
			errorMessage: 'Failed to start FRQ tutor chat'
		});
	}
	return async (event) => {
		try {
			return await respondToTutorChat(event, kind, await getOptionalUserId(event));
		} catch (error) {
			logger.error('Tutor chat error', { error });
			return Response.json({ error: 'Failed to start tutor chat' }, { status: 500 });
		}
	};
}
