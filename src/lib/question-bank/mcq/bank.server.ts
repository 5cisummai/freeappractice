import { normalizeMcqEnrichment } from './enrichment.js';
import { isStimulusQuestionsEnabled } from '#lib/flags.js';
import {
	countActiveMcqQuestions,
	findCachedQuestionByPool,
	findCachedQuestionsByPool,
	type McqPoolQuestion
} from '#lib/question-bank/mcq/repository.server.js';
import { copyStimulusFields, type McqAnswerBody } from '#lib/question-bank/mcq/types.js';
import { QuestionBank } from '#lib/question-bank/runtime.server.js';
import { scheduleBackgroundTask } from '#lib/server/background-task.server.js';

type CachedResult = {
	answer: McqAnswerBody;
	provider: string;
	model: string;
	cached: boolean;
	questionId: string;
	course: string;
	unit: string;
};

/** Read full MCQ body directly from an active-library PostgreSQL row. */
function hotPoolBodyFromDoc(
	doc: Pick<
		McqPoolQuestion,
		| 'question'
		| 'optionA'
		| 'optionB'
		| 'optionC'
		| 'optionD'
		| 'correctAnswer'
		| 'explanation'
		| 'difficulty'
		| 'subtopicId'
		| 'choiceExplanations'
		| 'mainTopic'
		| 'topicsCovered'
		| 'diagramSpec'
		| 'hasDiagram'
		| 'stimulus'
		| 'stimulusId'
		| 'stimulusPosition'
		| 'stimulusQuestionCount'
	>
): McqAnswerBody {
	return {
		question: doc.question,
		optionA: doc.optionA,
		optionB: doc.optionB,
		optionC: doc.optionC,
		optionD: doc.optionD,
		correctAnswer: doc.correctAnswer,
		explanation: doc.explanation,
		...normalizeMcqEnrichment(doc),
		mainTopic: doc.mainTopic,
		topicsCovered: doc.topicsCovered ?? '',
		diagramSpec: doc.diagramSpec ?? null,
		hasDiagram: doc.hasDiagram,
		...copyStimulusFields(doc)
	};
}

export const mcqBank = new QuestionBank<McqPoolQuestion, CachedResult>({
	logScope: 'pool',
	countActive: countActiveMcqQuestions,
	findRandom: findCachedQuestionByPool,
	findRandomBatch: findCachedQuestionsByPool,
	resolveAllowStimulusQuestions: isStimulusQuestionsEnabled,
	scheduleBackgroundTask,
	// Flag resolution happens once per request before the indexed pool lookup.
	// Serving a cached row still uses the projection-only pool-hit path.
	serveCached: (doc) => ({
		answer: hotPoolBodyFromDoc(doc),
		provider: 'cache',
		model: 'cached',
		cached: true,
		questionId: doc.questionId,
		course: doc.course,
		unit: doc.unit
	}),
	requestRefill: async (course, unit) => {
		const { requestPoolRefill } = await import('#lib/question-bank/pool-refill-queue.server.js');
		return requestPoolRefill({ questionType: 'mcq', course: course, unit });
	}
});
