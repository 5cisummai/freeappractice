import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
	chatSchema,
	practiceSchema,
	prunePractice,
	readPractice,
	savePractice,
	storageKey
} from '#lib/client/practice-storage.js';
import { createQuestionCore } from '#lib/components/questions/question-core.svelte.js';

beforeEach(() => {
	const data: Record<string, string> = {};
	vi.stubGlobal(
		'localStorage',
		Object.assign(data, {
			getItem: (key: string) => data[key] ?? null,
			setItem: (key: string, value: string) => {
				data[key] = value;
			},
			removeItem: (key: string) => {
				delete data[key];
			}
		})
	);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

it('restores the checked question in its original order without submitting again', () => {
	const key = storageKey('student', 'mcq', '/app/practice');
	savePractice(key, {
		course: 'AP Biology',
		unit: '',
		count: 3,
		seen: ['q'],
		struck: ['B'],
		question: {
			questionId: 'q',
			prompt: 'Question',
			hasStimulus: false,
			correctAnswer: 'B',
			options: ['B', 'A'].map((id) => ({ id, label: id, text: id }))
		},
		selection: 'A',
		checked: true,
		explanation: true
	});
	const onAnswered = vi.fn();
	let selection: string | null = null;
	const core = createQuestionCore({
		getSelectedCourse: () => 'AP Biology',
		getSelectedUnit: () => '',
		getUnitRange: () => undefined,
		getRequestVersion: () => 1,
		getPresetQuestionId: () => undefined,
		getQuestionNumber: () => '',
		getQuizMode: () => false,
		getQuizQuestion: () => null,
		getQuizAnswer: () => null,
		getAutoShowExplanation: () => true,
		getMounted: () => true,
		getSelectedOption: () => selection,
		setSelectedOption: (value) => {
			selection = value;
		},
		onAnswered
	});
	core.restore(readPractice(key, practiceSchema)!);
	expect(core.currentQuestion?.options.map((o) => o.id)).toEqual(['B', 'A']);
	expect(selection).toBe('A');
	expect(core.answerResult?.isCorrect).toBe(false);
	expect(core.showExplanation).toBe(true);
	expect(onAnswered).not.toHaveBeenCalled();
});

it('isolates drafts by account and question and expires old conversations', () => {
	const now = vi.spyOn(Date, 'now').mockReturnValue(100);
	const key = storageKey('a', 'chat', 'mcq', 'q');
	const chat = { draft: 'why?', open: true, messages: [{ role: 'assistant', text: 'Hi' }] };
	savePractice(key, chat);
	expect(readPractice(key, chatSchema)).toEqual(chat);
	expect(readPractice(storageKey('b', 'chat', 'mcq', 'q'), chatSchema)).toBeUndefined();
	expect(readPractice(storageKey('a', 'chat', 'mcq', 'other'), chatSchema)).toBeUndefined();
	now.mockReturnValue(8 * 86400000);
	prunePractice();
	expect(localStorage.getItem(key)).toBeNull();
});
