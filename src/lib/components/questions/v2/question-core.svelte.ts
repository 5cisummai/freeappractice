import { resolveEffectiveUnit } from '#lib/catalog/courses.js';
import type { AnswerResult, GeneratedQuestion } from '#lib/question-bank/mcq/types.js';
import {
	PoolWarmingError,
	requestMcqQuestion,
	requestMcqQuestionById
} from '#lib/question-bank/request.client.js';

type QuestionSource = { course: string; unit: string; questionId?: string };

export function evaluateMcqAnswer(
	question: GeneratedQuestion,
	selectedAnswer: string,
	questionNumber: number,
	timeTakenMs: number
): AnswerResult | null {
	if (!question.correctAnswer || !question.options.some(({ id }) => id === selectedAnswer)) {
		return null;
	}
	return {
		questionId: question.questionId?.trim() || undefined,
		questionNumber: String(questionNumber),
		selectedAnswer,
		correctAnswer: question.correctAnswer,
		isCorrect: selectedAnswer === question.correctAnswer,
		timeTakenMs: Math.max(0, Math.round(timeTakenMs))
	};
}

export function createQuestionCore() {
	let question = $state.raw<GeneratedQuestion | null>(null);
	let selectedOption = $state<string | null>(null);
	let answer = $state.raw<AnswerResult | null>(null);
	let loading = $state(false);
	let error = $state.raw<Error | null>(null);
	let questionNumber = $state(0);
	let source: QuestionSource | undefined;
	let generation = 0;
	let startedAt = 0;
	let seenIds: string[] = [];

	async function load(nextSource: QuestionSource): Promise<void> {
		const request = ++generation;
		if (source?.course !== nextSource.course || source.unit !== nextSource.unit) {
			seenIds = [];
			questionNumber = 0;
		}
		source = { ...nextSource };
		loading = true;
		error = null;
		question = null;
		selectedOption = null;
		answer = null;

		try {
			const { course, unit, questionId } = nextSource;
			const result = questionId
				? await requestMcqQuestionById(questionId)
				: await requestMcqQuestion(course, resolveEffectiveUnit(course, unit), seenIds);
			if (request !== generation) return;
			question = result.question;
			questionNumber++;
			startedAt = Date.now();
			if (result.exclusionsReset) seenIds = [];
			const id = question.questionId;
			if (id) seenIds = [...seenIds.filter((seen) => seen !== id), id].slice(-100);
		} catch (cause) {
			if (request === generation) {
				error = cause instanceof Error ? cause : new Error('Could not load the question.');
			}
		} finally {
			if (request === generation) loading = false;
		}
	}

	function select(optionId: string | null): void {
		if (!question || answer) return;
		if (optionId === null || question.options.some((option) => option.id === optionId)) {
			selectedOption = optionId;
		}
	}

	function check(): AnswerResult | null {
		if (answer || !question || selectedOption === null) return null;
		answer = evaluateMcqAnswer(question, selectedOption, questionNumber, Date.now() - startedAt);
		return answer;
	}

	return {
		get question() {
			return question;
		},
		get questionNumber() {
			return questionNumber;
		},
		get selectedOption() {
			return selectedOption;
		},
		get answer() {
			return answer;
		},
		get loading() {
			return loading;
		},
		get error() {
			return error;
		},
		get retryAfterSeconds() {
			return error instanceof PoolWarmingError ? error.retryAfterSeconds : null;
		},
		load,
		select,
		check,
		retryLoad: () => source && load(source),
		next: () => source && load({ course: source.course, unit: source.unit })
	};
}
