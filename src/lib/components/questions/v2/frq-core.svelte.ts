import { apiFetch, getResponseMessage, readJsonOrNull } from '#lib/client/api.js';
import { resolveEffectiveUnit } from '#lib/catalog/courses.js';
import {
	parseFrqQuestionDraft,
	serializeFrqQuestionDraft
} from '#lib/question-bank/frq/draft.client.js';
import { FRQ_ALL_UNITS, frqPracticeFor } from '#lib/question-bank/frq/practice.js';
import {
	FrqGradeRequestSchema,
	frqResponseIds,
	type FrqAttemptView,
	type FrqGradeRequest,
	type PublicFrqQuestion
} from '#lib/question-bank/frq/types.js';
import {
	PoolWarmingError,
	requestFrqQuestion,
	requestFrqQuestionById
} from '#lib/question-bank/request.client.js';

type FrqSource = { course: string; unit: string; formatId?: string; questionId?: string };

export function createFrqCore() {
	let question = $state.raw<PublicFrqQuestion | null>(null);
	let responses = $state.raw<Readonly<Record<string, string>>>({});
	let attempt = $state.raw<FrqAttemptView | null>(null);
	let loading = $state(false);
	let grading = $state(false);
	let error = $state.raw<Error | null>(null);
	const hasResponse = $derived(Object.values(responses).some((response) => response.trim()));
	let source: FrqSource | undefined;
	let generation = 0;
	let startedAt = 0;
	let seenIds: string[] = [];
	let submission: FrqGradeRequest | undefined;

	async function load(nextSource: FrqSource): Promise<void> {
		if (grading) return;
		const request = ++generation;
		const { course, unit, formatId, questionId } = nextSource;
		if (source?.course !== course || source.unit !== unit || source.formatId !== formatId) {
			seenIds = [];
		}
		source = { ...nextSource };
		loading = true;
		error = null;
		question = null;
		attempt = null;
		responses = {};
		submission = undefined;

		try {
			const practiceUnit =
				frqPracticeFor(course)?.control === 'task'
					? FRQ_ALL_UNITS
					: resolveEffectiveUnit(course, unit);
			const result = questionId
				? await requestFrqQuestionById(questionId)
				: await requestFrqQuestion(course, practiceUnit, seenIds, formatId);
			if (request !== generation) return;
			question = result.question;
			startedAt = Date.now();
			if (result.exclusionsReset) seenIds = [];
			const id = question.questionId;
			seenIds = [...seenIds.filter((seen) => seen !== id), id].slice(-100);
			try {
				responses =
					parseFrqQuestionDraft(sessionStorage.getItem('frq-draft:' + id), question) ?? {};
			} catch {
				// Practice still works when session storage is unavailable.
			}
		} catch (cause) {
			if (request === generation) {
				error = cause instanceof Error ? cause : new Error('Could not load the written response.');
			}
		} finally {
			if (request === generation) loading = false;
		}
	}

	function setResponse(partId: string, text: string): void {
		if (!question || grading || attempt || !frqResponseIds(question).includes(partId)) return;
		if ((responses[partId] ?? '') === text) return;
		responses = { ...responses, [partId]: text };
		submission = undefined;
		error = null;
		try {
			sessionStorage.setItem(
				'frq-draft:' + question.questionId,
				serializeFrqQuestionDraft(question, responses)
			);
		} catch {
			// The draft remains available in memory.
		}
	}

	async function submit(): Promise<FrqAttemptView | null> {
		if (!question || !hasResponse || grading || attempt) return null;
		error = null;
		const input = FrqGradeRequestSchema.safeParse(
			submission ?? {
				questionId: question.questionId,
				submissionId: crypto.randomUUID(),
				responses,
				timeTakenMs: Math.max(0, Date.now() - startedAt)
			}
		);
		if (!input.success) {
			error = new Error(input.error.issues[0]?.message ?? 'Invalid response.');
			return null;
		}
		submission = input.data;
		grading = true;
		try {
			const response = await apiFetch('/api/question/frq/grade', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(submission)
			});
			const payload = await readJsonOrNull<{ attempt?: FrqAttemptView; error?: string }>(response);
			if (!response.ok || !payload?.attempt) {
				throw new Error(getResponseMessage(payload, 'Could not grade your response.'));
			}
			attempt = payload.attempt;
			try {
				sessionStorage.removeItem('frq-draft:' + question.questionId);
			} catch {
				// Grading succeeded even if storage is unavailable.
			}
			return attempt;
		} catch (cause) {
			error = cause instanceof Error ? cause : new Error('Could not grade your response.');
			return null;
		} finally {
			grading = false;
		}
	}

	return {
		get question() {
			return question;
		},
		get responses() {
			return responses;
		},
		get attempt() {
			return attempt;
		},
		get hasResponse() {
			return hasResponse;
		},
		get loading() {
			return loading;
		},
		get grading() {
			return grading;
		},
		get error() {
			return error;
		},
		get retryAfterSeconds() {
			return error instanceof PoolWarmingError ? error.retryAfterSeconds : null;
		},
		load,
		setResponse,
		submit,
		retryLoad: () => source && load(source),
		next: () =>
			source && load({ course: source.course, unit: source.unit, formatId: source.formatId })
	};
}
