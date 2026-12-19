import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { questionFeedback, questionRegistry } from '#lib/server/neon/schema.js';
import { isDuplicateKeyError } from '#lib/question-bank/util.server.js';
import type { FeedbackSummary, FeedbackType } from './types.js';

function feedbackSummaryFromCounts(
	counts: Partial<Record<FeedbackType, number>>,
	uniqueReporters: number
): FeedbackSummary {
	const answerIncorrect = counts.answer_incorrect ?? 0;
	const questionUnclear = counts.question_unclear ?? 0;
	const explanationUnclear = counts.explanation_unclear ?? 0;
	const high = answerIncorrect >= 2 || questionUnclear >= 3 || explanationUnclear >= 3;
	const any = answerIncorrect + questionUnclear + explanationUnclear > 0;
	return {
		answerIncorrect,
		questionUnclear,
		explanationUnclear,
		uniqueReporters,
		priority: high ? 'high' : any ? 'normal' : 'none'
	};
}

export async function submitQuestionFeedback(opts: {
	questionId: string;
	userId: string;
	type: FeedbackType;
	course?: string;
	unit?: string;
}): Promise<{ accepted: boolean; summary: FeedbackSummary }> {
	const questionId = opts.questionId.trim();
	if (!questionId) throw new Error('Question not found');
	const [{ questionExists }] = await getNeonDatabase()
		.select({ questionExists: sql<number>`count(*)::int` })
		.from(questionRegistry)
		.where(eq(questionRegistry.questionId, questionId));
	if (!questionExists) throw new Error('Question not found');
	let accepted = false;
	try {
		const inserted = await getNeonDatabase()
			.insert(questionFeedback)
			.values({
				id: randomUUID(),
				questionId,
				userId: opts.userId,
				type: opts.type,
				course: opts.course,
				unit: opts.unit
			})
			.onConflictDoNothing({
				target: [questionFeedback.questionId, questionFeedback.userId, questionFeedback.type]
			})
			.returning({ id: questionFeedback.id });
		accepted = inserted.length > 0;
	} catch (error) {
		if (!isDuplicateKeyError(error)) {
			throw error;
		}
	}
	const db = getNeonDatabase();
	const [aggregates, [{ uniqueReporters }]] = await Promise.all([
		db
			.select({
				type: questionFeedback.type,
				users: sql<number>`count(distinct ${questionFeedback.userId})::int`
			})
			.from(questionFeedback)
			.where(eq(questionFeedback.questionId, questionId))
			.groupBy(questionFeedback.type),
		db
			.select({ uniqueReporters: sql<number>`count(distinct ${questionFeedback.userId})::int` })
			.from(questionFeedback)
			.where(eq(questionFeedback.questionId, questionId))
	]);
	const counts: Partial<Record<FeedbackType, number>> = {};
	for (const aggregate of aggregates) {
		counts[aggregate.type as FeedbackType] = Number(aggregate.users);
	}
	return {
		accepted,
		summary: feedbackSummaryFromCounts(counts, Number(uniqueReporters))
	};
}
