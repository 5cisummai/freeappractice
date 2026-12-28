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

/** Serving-pool filter: exclude the entire stimulus set while any member is marked bad. */
export function mcqServableQualityPredicate(): SQL {
	return sql`${ownQualityNotBadPredicate(mcqQuestions.questionId)}
		and not exists (
			select 1
			from content.question_quality shared_quality
			join content.mcq_questions sibling on sibling.question_id = shared_quality.question_id
			where shared_quality.final_verdict = 'bad'
			  and sibling.data->>'stimulusId' = nullif(${mcqQuestions.data}->>'stimulusId', '')
		)`;
}

/** Serving-pool filter: drop finalized-bad FRQ rows. */
export function frqServableQualityPredicate(
	questionIdColumn: typeof frqQuestions.questionId = frqQuestions.questionId
): SQL {
	return ownQualityNotBadPredicate(questionIdColumn);
}
