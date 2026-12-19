import { afterEach, expect, it, vi } from 'vitest';
import { apiFetch } from '#lib/client/api.js';
import { createExamCore } from '#lib/components/questions/v2/exam-core.svelte.js';
import type { ExamSection } from '#lib/exams/session.js';

vi.mock(import('#lib/client/api.js'), async (original) => ({
	...(await original()),
	apiFetch: vi.fn()
}));

const sections: ExamSection[] = [
	{
		id: 'multiple-choice',
		title: 'Multiple choice',
		kind: 'mcq',
		timeLimitMs: 1000,
		items: [
			{ id: 'first', questionId: 'question-1' },
			{ id: 'second', questionId: 'question-2' }
		]
	},
	{
		id: 'written',
		title: 'Written response',
		kind: 'frq',
		timeLimitMs: null,
		items: [
			{ id: 'third', questionId: 'question-3' },
			{ id: 'fourth', questionId: 'question-4' }
		]
	}
];

afterEach(() => {
	vi.useRealTimers();
	vi.resetAllMocks();
});

it('keeps responses across navigation and advances when a section expires', async () => {
	vi.useFakeTimers();
	const exam = createExamCore({ sections });
	expect(await exam.startSection()).toBe(true);
	expect(exam.setMcqResponse('first', 'B')).toBe(true);
	exam.toggleFlag('first');
	exam.next();
	exam.previous();
	expect(exam.item?.id).toBe('first');
	expect(exam.flags.has('first')).toBe(true);
	vi.advanceTimersByTime(1000);
	expect(exam.setMcqResponse('second', 'C')).toBe(false);
	await exam.tick();
	expect(exam.section?.kind).toBe('frq');
	expect(exam.active).toBe(false);
	await exam.startSection();
	exam.setFrqResponse('third', { a: 'Draft response' });
	exam.next();
	exam.previous();
	expect(exam.getFrqResponse('third')).toEqual({ a: 'Draft response' });
	expect(await exam.submitSection()).toBe(true);
	expect(exam.submitted).toBe(true);
	expect(exam.responses.first).toBe('B');
});

it('preserves edits during a persisted save and submits them using the new revision', async () => {
	const clock = new Date();
	const attempt = {
		id: 'attempt',
		sections,
		responses: {},
		sectionIndex: 1,
		sectionStartedAt: clock.toISOString(),
		status: 'in_progress' as const,
		revision: 2
	};
	const serverTime = clock.toISOString();
	const exam = createExamCore({ attempt, serverTime });
	const fetch = vi.mocked(apiFetch);
	fetch
		.mockResolvedValueOnce(
			Response.json({
				serverTime,
				attempt: { ...attempt, revision: 3, responses: { third: '{"a":"Original"}' } }
			})
		)
		.mockResolvedValueOnce(
			Response.json({
				serverTime,
				attempt: {
					...attempt,
					revision: 4,
					sectionStartedAt: null,
					status: 'submitted',
					responses: { third: '{"a":"Edited"}' }
				}
			})
		);
	exam.setFrqResponse('third', { a: 'Original' });
	const save = exam.save();
	exam.setFrqResponse('third', { a: 'Edited' });
	expect(await save).toBe(true);
	expect(exam.getFrqResponse('third')).toEqual({ a: 'Edited' });
	expect(await exam.submitSection()).toBe(true);
	expect(JSON.parse(String(fetch.mock.calls[1]?.[1]?.body))).toEqual({
		action: 'finish',
		revision: 3,
		responses: { third: '{"a":"Edited"}' }
	});
});
