import { sql, type SQL } from 'drizzle-orm';
import { frqQuestions, mcqQuestions } from '#lib/server/neon/schema.js';

type QuestionIdColumn = typeof mcqQuestions.questionId | typeof frqQuestions.questionId;

/** Drop rows whose own quality row is finalized-bad. */
export function ownQualityNotBadPredicate(questionIdColumn: QuestionIdColumn): SQL {
	return sql`not exists (
					select 1
					from content.question_quality own_quality
					where own_quality.question_id = ${questionIdColumn}
					  and own_quality.final_verdict = 'bad'
				)`;
}

/** Serving-pool filter: drop finalized-bad MCQ rows. */
export function mcqServableQualityPredicate(
	questionIdColumn: typeof mcqQuestions.questionId = mcqQuestions.questionId
): SQL {
	return ownQualityNotBadPredicate(questionIdColumn);
}

/** Serving-pool filter: drop finalized-bad FRQ rows. */
export function frqServableQualityPredicate(
	questionIdColumn: typeof frqQuestions.questionId = frqQuestions.questionId
): SQL {
	return ownQualityNotBadPredicate(questionIdColumn);
}
