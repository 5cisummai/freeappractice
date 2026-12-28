import { createHash, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { getQuestionsLookupMap } from '#lib/question-bank/mcq/repository.server.js';
import { sanitizeAttemptTimeMs } from '#lib/users/attempt-time.js';
import { persistQuestionAttempt } from '#lib/users/attempt-write.server.js';
import { getSharedQuizForCompletion } from '#lib/shared-practice/shared-sets.server.js';
import { quizAttemptQuestions, quizAttempts } from '#lib/server/neon/schema.js';
import {
	PracticeAccessError,
	finishPracticeSession,
	getPracticeSessionForUser
} from '#lib/users/practice-context.server.js';

const MAX_QUIZ_COUNT = 50;
const MAX_QUIZ_DURATION_MS = 24 * 60 * 60 * 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ANSWER_LETTERS = new Set(['A', 'B', 'C', 'D']);

export type QuizAttemptInput = {
	quizId?: unknown;
	sharedSlug?: unknown;
	practiceSessionId?: unknown;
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
	return saveQuizAttempt(userId, input);
}

/** Live metadata comes from the room on the server, never from a client request. */
export async function saveLiveAttempt(
	userId: string,
	quizId: string,
	course: string,
	unit: string,
	startedAt: number,
	completedAt: number,
	items: {
		position: number;
		questionId: string;
		selectedAnswer: string | null;
		timeTakenMs: number;
	}[]
): Promise<void> {
	const result = await saveQuizAttempt(
		userId,
		{ quizId, course, unit, startedAt: new Date(startedAt).toISOString(), items },
		new Date(completedAt)
	);
	if (!result.ok) throw new Error(result.error);
}

async function saveQuizAttempt(
	userId: string,
	input: QuizAttemptInput,
	liveCompletedAt?: Date
): Promise<PersistQuizAttemptResult> {
	const isLive = liveCompletedAt !== undefined;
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

	let sessionCourse: string | null = null;
	let sessionStatus: 'open' | 'completed' | 'cancelled' | null = null;
	let existingAttempt = false;
	if (practiceSessionId) {
		try {
			const session = await getPracticeSessionForUser(userId, practiceSessionId, 'quiz');
			sessionCourse = session.course;
			sessionStatus = asPracticeSessionStatus(session.status);
		} catch (error) {
			if (error instanceof PracticeAccessError) {
				return { ok: false, code: 'forbidden', error: error.message };
			}
			throw error;
		}
	}

	const sharedQuiz = sharedSlug ? await getSharedQuizForCompletion(sharedSlug) : null;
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
				isLive: quizAttempts.isLive,
				sharedPracticeSetId: quizAttempts.sharedPracticeSetId,
				practiceSessionId: quizAttempts.practiceSessionId
			})
			.from(quizAttempts)
			.where(eq(quizAttempts.id, quizId))
			.limit(1);
		if (existing && (existing.userId !== userId || existing.isLive !== isLive)) {
			return { ok: false, code: 'invalid', error: 'Invalid quiz ID.' };
		}
		if (
			existing &&
			(existing.sharedPracticeSetId !== expectedSharedPracticeSetId ||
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

	const completedAt = liveCompletedAt ?? new Date();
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
			isLive,
			userId,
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
				isLive: quizAttempts.isLive,
				sharedPracticeSetId: quizAttempts.sharedPracticeSetId,
				practiceSessionId: quizAttempts.practiceSessionId
			})
			.from(quizAttempts)
			.where(eq(quizAttempts.id, persistedQuizId))
			.limit(1);
		if (
			!existing ||
			existing.userId !== userId ||
			existing.isLive !== isLive ||
			existing.sharedPracticeSetId !== expectedSharedPracticeSetId ||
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
					{ practiceSessionId: practiceSessionId || undefined }
				);
			})
		);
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
		scorePercent
	};
}
