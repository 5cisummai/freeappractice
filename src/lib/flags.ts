import {
	FLAG_PREVIEW_BETA,
	FLAG_SUPPORTER_CODE_ONLY,
	FLAG_FRQ_PRACTICE,
	FLAG_FULL_LENGTH_EXAMS,
	FLAG_LIVE_QUIZZES,
	FLAG_STIMULUS_QUESTIONS
} from '$app/env/private';

/** Parse optional env flag strings (`true`/`1`/`false`/`0`); default when unset. */
function parseEnvFlag(value: string | undefined, defaultValue: boolean): boolean {
	if (value === undefined || value.trim() === '') return defaultValue;
	const normalized = value.trim().toLowerCase();
	if (normalized === 'true' || normalized === '1') return true;
	if (normalized === 'false' || normalized === '0') return false;
	return defaultValue;
}

export function isSupporterCodeOnly(): boolean {
	return parseEnvFlag(FLAG_SUPPORTER_CODE_ONLY, false);
}

export function isPreviewBeta() {
	return parseEnvFlag(FLAG_PREVIEW_BETA, false);
}

export function isLiveQuizzesEnabled(): boolean {
	return parseEnvFlag(FLAG_LIVE_QUIZZES, false);
}

/**
 * Authenticated FRQ practice pilot.
 * Set `FLAG_FRQ_PRACTICE=true` to enable. Default off.
 */
export async function isFrqPracticeEnabled(): Promise<boolean> {
	return parseEnvFlag(FLAG_FRQ_PRACTICE, false);
}

/** Allow starting new full-length practice exams. Set `FLAG_FULL_LENGTH_EXAMS=true`. */
export async function isFullLengthExamsEnabled(): Promise<boolean> {
	return parseEnvFlag(FLAG_FULL_LENGTH_EXAMS, false);
}

/**
 * Unified stimulus-question pilot, including semantic Examfig diagrams.
 * Set `FLAG_STIMULUS_QUESTIONS=true`. Cached history remains readable;
 * the flag controls generation and random serving.
 */
export async function isStimulusQuestionsEnabled(): Promise<boolean> {
	return parseEnvFlag(FLAG_STIMULUS_QUESTIONS, false);
}
