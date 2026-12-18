import { normalizeMcqEnrichment, type McqEnrichment } from '#lib/question-bank/mcq/enrichment.js';
import { createHash, randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { getQuestionsLookupMap } from '#lib/question-bank/mcq/repository.server.js';
import { sanitizeAttemptTimeMs } from '#lib/users/attempt-time.js';
import { persistQuestionAttempt } from '#lib/users/attempt-write.server.js';
import { getSharedQuizForCompletion } from '#lib/shared-practice/shared-sets.server.js';
import { quizAttemptQuestions, quizAttempts } from '#lib/server/neon/schema.js';
import {
	finishPracticeSession,
	getPracticeSessionForUser,
	type PracticeContext
} from '#lib/users/practice-context.server.js';
import { OrganizationPermissionError } from '#lib/auth/organization-types.js';
import { publishPersonalPracticeActivity } from '#lib/auth/organization-queries.server.js';

const MAX_QUIZ_COUNT = 50;
const MAX_QUIZ_DURATION_MS = 24 * 60 * 60 * 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ANSWER_LETTERS = new Set(['A', 'B', 'C', 'D']);

export type QuizAttemptInput = {
	quizId?: unknown;
	sharedSlug?: unknown;
	practiceSessionId?: unknown;
	organizationId?: unknown;
	course?: unknown;
	unit?: unknown;
	startedAt?: unknown;
	items?: unknown;
};

type QuizQuestionInput = {
	position: number;
	questionId: string;
	selectedAnswer: 'A' | 'B' | 'C' | 'D' | null;
	timeTakenMs: number | null;
};

export type PersistQuizAttemptResult =
	| {
			ok: true;
			quizId: string;
			requestedCount: number;
			answeredCount: number;
			correctCount: number;
			scorePercent: number;
			studyGroupQuiz?: { groupId: string; sharedQuizId: string; course: string };
	  }
	| {
			ok: false;
			code: 'invalid' | 'forbidden' | 'not_found' | 'conflict' | 'invalid_metadata';
			error: string;
	  };

function asPracticeSessionStatus(value: string): 'open' | 'completed' | 'cancelled' {
	if (value === 'open' || value === 'completed' || value === 'cancelled') return value;
	throw new Error('Invalid practice session status.');
}

export type CoachQuizAttempt = {
	quizId: string;
	course: string;
	unit: string;
	requestedCount: number;
	answeredCount: number;
	correctCount: number;
	incorrectCount: number;
	scorePercent: number;
	questions: Array<
		McqEnrichment & {
			position: number;
			questionId: string;
			prompt: string | null;
			options: Record<string, string> | null;
			selectedAnswer: string | null;
			correctAnswer: string | null;
			wasCorrect: boolean | null;
			explanation: string | null;
		}
	>;
};

function asTrimmedString(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

function parseStartedAt(value: unknown, fallback: Date): Date {
	if (typeof value !== 'string') return fallback;
	const parsed = new Date(value);
	if (Number.isNaN(parsed.getTime()) || parsed.getTime() > fallback.getTime()) return fallback;
	return parsed;
}

function parseAnswer(value: unknown): QuizQuestionInput['selectedAnswer'] | undefined {
	if (value === null || value === undefined || value === '') return null;
	if (typeof value !== 'string') return undefined;
	const answer = value.trim().toUpperCase();
	return ANSWER_LETTERS.has(answer) ? (answer as QuizQuestionInput['selectedAnswer']) : undefined;
}

function parseQuizQuestions(value: unknown): QuizQuestionInput[] | null {
	if (!Array.isArray(value) || value.length < 1 || value.length > MAX_QUIZ_COUNT) return null;

	const positions = new Set<number>();
	const items: QuizQuestionInput[] = [];
	for (const rawItem of value) {
		if (!rawItem || typeof rawItem !== 'object') return null;
		const item = rawItem as Record<string, unknown>;
		const position = item.position;
		const questionId = asTrimmedString(item.questionId);
		const selectedAnswer = parseAnswer(item.selectedAnswer);
		if (
			typeof position !== 'number' ||
			!Number.isInteger(position) ||
			position < 0 ||
			position >= value.length ||
			positions.has(position) ||
			!questionId ||
			selectedAnswer === undefined
		) {
			return null;
		}
		positions.add(position);
		items.push({
			position,
			questionId,
			selectedAnswer,
			timeTakenMs:
				item.timeTakenMs === null || item.timeTakenMs === undefined
					? null
					: sanitizeAttemptTimeMs(item.timeTakenMs)
		});
	}

	return items.sort((a, b) => a.position - b.position);
}

function stableQuestionAttemptId(quizId: string, position: number): string {
	const hex = createHash('sha256')
		.update(`${quizId}:${position}`)
		.digest('hex')
		.slice(0, 32)
		.split('');
	hex[12] = '5';
	hex[16] = ['8', '9', 'a', 'b'][Number.parseInt(hex[16]!, 16) % 4]!;
	return `${hex.slice(0, 8).join('')}-${hex.slice(8, 12).join('')}-${hex.slice(12, 16).join('')}-${hex.slice(16, 20).join('')}-${hex.slice(20).join('')}`;
}

/** Persist one completed client-side quiz and verify each answer against canonical questions. */
export async function persistQuizAttempt(
	userId: string,
	input: QuizAttemptInput
): Promise<PersistQuizAttemptResult> {
	const quizId = asTrimmedString(input.quizId);
	const sharedSlug = asTrimmedString(input.sharedSlug);
	const practiceSessionId = asTrimmedString(input.practiceSessionId);
	const course = sharedSlug ? '' : asTrimmedString(input.course);
	const unit = sharedSlug ? 'All Units' : asTrimmedString(input.unit) || 'All Units';
	const items = parseQuizQuestions(input.items);

	if ((!course && !sharedSlug) || course.length > 120 || unit.length > 120) {
		return { ok: false, code: 'invalid', error: 'A valid class and unit are required.' };
	}
	if (quizId && !UUID_PATTERN.test(quizId)) {
		return { ok: false, code: 'invalid', error: 'Invalid quiz ID.' };
	}
	if (!items) {
		return { ok: false, code: 'invalid', error: 'A quiz must include between 1 and 50 questions.' };
	}

	let context: PracticeContext = { organizationId: null };
	let sessionCourse: string | null = null;
	let sessionStatus: 'open' | 'completed' | 'cancelled' | null = null;
	let existingAttempt = false;
	if (practiceSessionId) {
		try {
			const session = await getPracticeSessionForUser(userId, practiceSessionId, 'quiz');
			context = { organizationId: session.organizationId };
			sessionCourse = session.course;
			sessionStatus = asPracticeSessionStatus(session.status);
		} catch (error) {
			if (error instanceof OrganizationPermissionError) {
				return { ok: false, code: 'forbidden', error: error.message };
			}
			throw error;
		}
	} else if (input.organizationId !== undefined && input.organizationId !== null) {
		return {
			ok: false,
			code: 'invalid',
			error: 'A practice session is required for classroom practice.'
		};
	}

	const sharedQuiz = sharedSlug
		? await getSharedQuizForCompletion(sharedSlug, userId, context.organizationId)
		: null;
	if (sharedQuiz && sharedQuiz.status !== 'ready') {
		return { ok: false, code: 'not_found', error: 'This shared quiz is no longer available.' };
	}
	if (sharedQuiz?.status === 'ready') {
		if (
			items.length !== sharedQuiz.questionIds.length ||
			items.some(
				(item, index) =>
					item.position !== index || item.questionId !== sharedQuiz.questionIds[index]
			)
		) {
			return {
				ok: false,
				code: 'invalid',
				error: 'The submitted quiz does not match the shared quiz.'
			};
		}
	}

	const resolvedApClass = sharedQuiz?.status === 'ready' ? sharedQuiz.course : course;
	const resolvedUnit = sharedQuiz?.status === 'ready' ? sharedQuiz.unit : unit;
	const expectedSharedPracticeSetId = sharedQuiz?.status === 'ready' ? sharedQuiz.id : null;
	if (sessionCourse && resolvedApClass !== sessionCourse) {
		return {
			ok: false,
			code: 'invalid',
			error: 'This quiz is outside the practice session course.'
		};
	}

	const db = getNeonDatabase();
	if (quizId) {
		const [existing] = await db
			.select({
				userId: quizAttempts.userId,
				sharedPracticeSetId: quizAttempts.sharedPracticeSetId,
				organizationId: quizAttempts.organizationId,
				practiceSessionId: quizAttempts.practiceSessionId
			})
			.from(quizAttempts)
			.where(eq(quizAttempts.id, quizId))
			.limit(1);
		if (existing && existing.userId !== userId) {
			return { ok: false, code: 'invalid', error: 'Invalid quiz ID.' };
		}
		if (
			existing &&
			(existing.sharedPracticeSetId !== expectedSharedPracticeSetId ||
				existing.organizationId !== context.organizationId ||
				existing.practiceSessionId !== (practiceSessionId || null))
		) {
			return { ok: false, code: 'invalid', error: 'Invalid quiz ID.' };
		}
		existingAttempt = Boolean(existing);
	}
	if (practiceSessionId && sessionStatus !== 'open' && !existingAttempt) {
		return {
			ok: false,
			code: 'conflict',
			error: 'This practice session has already been completed.'
		};
	}

	const questionMap = await getQuestionsLookupMap(items.map((item) => item.questionId));
	const missingQuestion = items.find((item) => !questionMap.has(item.questionId));
	if (missingQuestion) {
		return {
			ok: false,
			code: 'not_found',
			error: 'One or more quiz questions are no longer available.'
		};
	}

	const completedAt = new Date();
	const startedAt = parseStartedAt(input.startedAt, completedAt);
	const answeredCount = items.filter((item) => item.selectedAnswer !== null).length;
	const correctCount = items.filter((item) => {
		const question = questionMap.get(item.questionId);
		return item.selectedAnswer !== null && item.selectedAnswer === question?.correctAnswer;
	}).length;
	const incorrectCount = answeredCount - correctCount;
	const scorePercent = Math.round((correctCount / items.length) * 100);
	const elapsedMs = Math.min(
		MAX_QUIZ_DURATION_MS,
		Math.max(0, completedAt.getTime() - startedAt.getTime())
	);
	const persistedQuizId = quizId || randomUUID();

	const quizInsert = db
		.insert(quizAttempts)
		.values({
			id: persistedQuizId,
			userId,
			organizationId: context.organizationId,
			practiceSessionId: practiceSessionId || null,
			course: resolvedApClass,
			unit: resolvedUnit,
			requestedCount: items.length,
			answeredCount,
			correctCount,
			incorrectCount,
			scorePercent,
			timeTakenMs: elapsedMs,
			startedAt,
			completedAt,
			sharedPracticeSetId: sharedQuiz?.status === 'ready' ? sharedQuiz.id : null
		})
		.onConflictDoNothing()
		.returning({ id: quizAttempts.id, userId: quizAttempts.userId });
	const [insertedQuiz] = await quizInsert;
	if (!insertedQuiz) {
		const [existing] = await db
			.select({
				userId: quizAttempts.userId,
				sharedPracticeSetId: quizAttempts.sharedPracticeSetId,
				organizationId: quizAttempts.organizationId,
				practiceSessionId: quizAttempts.practiceSessionId
			})
			.from(quizAttempts)
			.where(eq(quizAttempts.id, persistedQuizId))
			.limit(1);
		if (
			!existing ||
			existing.userId !== userId ||
			existing.sharedPracticeSetId !== expectedSharedPracticeSetId ||
			existing.organizationId !== context.organizationId ||
			existing.practiceSessionId !== (practiceSessionId || null)
		) {
			return { ok: false, code: 'invalid', error: 'Invalid quiz ID.' };
		}
	}

	const questionInsert = db
		.insert(quizAttemptQuestions)
		.values(
			items.map((item) => ({
				quizAttemptId: persistedQuizId,
				position: item.position,
				questionId: item.questionId,
				selectedAnswer: item.selectedAnswer,
				wasCorrect:
					item.selectedAnswer === null
						? null
						: item.selectedAnswer === questionMap.get(item.questionId)?.correctAnswer,
				timeTakenMs: item.timeTakenMs
			}))
		)
		.onConflictDoNothing();

	await questionInsert;
	const answeredItems = items.filter((item) => item.selectedAnswer !== null);
	for (let index = 0; index < answeredItems.length; index += 5) {
		await Promise.all(
			answeredItems.slice(index, index + 5).map((item) => {
				const question = questionMap.get(item.questionId)!;
				return persistQuestionAttempt(
					userId,
					{
						questionId: item.questionId,
						course: question.course ?? resolvedApClass,
						unit: question.unit ?? resolvedUnit,
						selectedAnswer: item.selectedAnswer!,
						wasCorrect: item.selectedAnswer === question.correctAnswer,
						timeTakenMs: item.timeTakenMs ?? undefined,
						attemptedAt: completedAt
					},
					stableQuestionAttemptId(persistedQuizId, item.position),
					{ context, practiceSessionId: practiceSessionId || undefined }
				);
			})
		);
	}
	if (!context.organizationId) {
		await publishPersonalPracticeActivity({
			userId,
			sourceType: 'quiz',
			sourceId: persistedQuizId,
			course: resolvedApClass,
			unit: resolvedUnit,
			scorePercent,
			questionsAnswered: answeredCount,
			correctQuestions: correctCount,
			completedAt
		});
	}
	if (practiceSessionId && sessionStatus === 'open') {
		await finishPracticeSession(userId, practiceSessionId);
	}
	return {
		ok: true,
		quizId: persistedQuizId,
		requestedCount: items.length,
		answeredCount,
		correctCount,
		scorePercent,
		studyGroupQuiz:
			insertedQuiz && sharedQuiz?.status === 'ready' && sharedQuiz.studyGroupId
				? { groupId: sharedQuiz.studyGroupId, sharedQuizId: sharedQuiz.id, course: resolvedApClass }
				: undefined
	};
}

/** Return one of the signed-in user's completed quizzes for Coach review. */
export async function getQuizAttemptForCoach(
	userId: string,
	quizId: string,
	questionPositions?: number[]
): Promise<CoachQuizAttempt | null> {
	const db = getNeonDatabase();
	const [summary] = await db
		.select({
			id: quizAttempts.id,
			course: quizAttempts.course,
			unit: quizAttempts.unit,
			requestedCount: quizAttempts.requestedCount,
			answeredCount: quizAttempts.answeredCount,
			correctCount: quizAttempts.correctCount,
			incorrectCount: quizAttempts.incorrectCount,
			scorePercent: quizAttempts.scorePercent
		})
		.from(quizAttempts)
		.where(and(eq(quizAttempts.id, quizId), eq(quizAttempts.userId, userId)))
		.limit(1);
	if (!summary) return null;

	const items = await db
		.select({
			position: quizAttemptQuestions.position,
			questionId: quizAttemptQuestions.questionId,
			selectedAnswer: quizAttemptQuestions.selectedAnswer,
			wasCorrect: quizAttemptQuestions.wasCorrect
		})
		.from(quizAttemptQuestions)
		.where(eq(quizAttemptQuestions.quizAttemptId, quizId))
		.orderBy(asc(quizAttemptQuestions.position))
		.limit(MAX_QUIZ_COUNT);
	const questionMap = await getQuestionsLookupMap(items.map((item) => item.questionId));
	const requestedPositions = questionPositions?.length ? new Set(questionPositions) : null;
	const reviewItems = requestedPositions
		? items.filter((item) => requestedPositions.has(item.position + 1))
		: items.filter((item) => item.wasCorrect !== true).slice(0, 20);

	return {
		quizId: summary.id,
		course: summary.course,
		unit: summary.unit,
		requestedCount: summary.requestedCount,
		answeredCount: summary.answeredCount,
		correctCount: summary.correctCount,
		incorrectCount: summary.incorrectCount,
		scorePercent: summary.scorePercent,
		questions: reviewItems.map((item) => {
			const question = questionMap.get(item.questionId);
			return {
				position: item.position + 1,
				questionId: item.questionId,
				prompt: question?.question.slice(0, 1800) ?? null,
				options: question
					? {
							A: question.optionA.slice(0, 900),
							B: question.optionB.slice(0, 900),
							C: question.optionC.slice(0, 900),
							D: question.optionD.slice(0, 900)
						}
					: null,
				selectedAnswer: item.selectedAnswer,
				correctAnswer: question?.correctAnswer ?? null,
				wasCorrect: item.wasCorrect,
				explanation: question?.explanation.slice(0, 1800) ?? null,
				...normalizeMcqEnrichment(question ?? {})
			};
		})
	};
}
