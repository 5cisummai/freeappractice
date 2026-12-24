import { beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
	create: vi.fn(),
	find: vi.fn(),
	reclaim: vi.fn(),
	update: vi.fn(),
	generateText: vi.fn(),
	getQuestion: vi.fn()
}));

vi.mock('#lib/grading/frq/storage.server.js', () => ({
	createFrqAttempt: m.create,
	findFrqAttemptBySubmission: m.find,
	deleteStaleFrqGradingClaim: m.reclaim,
	deleteFrqAttemptIfGrading: vi.fn(),
	findGradedFrqAttempt: vi.fn(),
	updateFrqAttemptGrade: m.update
}));
vi.mock('ai', async (load) => ({
	...(await load<typeof import('ai')>()),
	generateText: m.generateText
}));
vi.mock('#lib/question-bank/frq/model.server.js', () => ({
	getFrqQuestionById: m.getQuestion
}));
vi.mock('#lib/question-bank/frq/profiles.server.js', () => ({
	getFrqFormat: () => null
}));
vi.mock('#lib/server/logger.js', () => ({ logger: { error: vi.fn() } }));
vi.mock('#lib/server/neon/db.js', () => ({ getNeonDatabase: vi.fn() }));
vi.mock('#lib/users/practice-context.server.js', () => ({
	PracticeAccessError: class extends Error {},
	finishPracticeSession: vi.fn(),
	getPracticeSessionForUser: vi.fn()
}));

import {
	FrqAttemptInProgressError,
	gradeFrqAttempt
} from '#lib/grading/frq/attempts.server.js';

const duplicate = Object.assign(new Error('duplicate'), { code: '23505' });
const request = {
	questionId: 'q1',
	submissionId: '3c0f9bb7-f208-4a1c-985f-bf312d0d4300',
	responses: { a: 'Answer' },
	timeTakenMs: 1_000
};
const question = {
	schemaVersion: 2 as const,
	formatId: 'short',
	responseMode: 'parts' as const,
	prompt: 'Prompt',
	materials: [],
	parts: [
		{
			id: 'a',
			label: 'A',
			prompt: 'Part',
			points: 1,
			earns: 'point',
			answer: 'key'
		}
	],
	mainTopic: 'Topic',
	topicsCovered: 'Covered',
	course: 'AP Biology',
	unit: 'Unit 1'
};
const gradedExisting = {
	id: 'claim-1',
	userId: 'user',
	practiceSessionId: null,
	submissionId: request.submissionId,
	questionId: request.questionId,
	course: question.course,
	unit: question.unit,
	formatId: question.formatId,
	responses: request.responses,
	status: 'graded' as const,
	grade: {
		parts: [{ id: 'a', label: 'A', points: 1, pointsAvailable: 1, feedback: 'ok' }],
		pointsEarned: 1,
		pointsAvailable: 1,
		percentage: 100,
		overallFeedback: 'ok'
	},
	timeTakenMs: 1_000,
	pointsEarned: 1,
	pointsAvailable: 1,
	percentage: 100,
	gradingModel: 'openai/gpt-6-luna',
	createdAt: new Date('2026-01-01T00:00:00.000Z'),
	updatedAt: new Date('2026-01-01T00:00:00.000Z')
};

beforeEach(() => {
	vi.clearAllMocks();
	m.getQuestion.mockResolvedValue(question);
	m.generateText.mockResolvedValue({
		output: { parts: [{ id: 'a', points: 1, feedback: 'ok' }], overallFeedback: 'ok' }
	});
	m.update.mockResolvedValue(undefined);
});

it('keeps a live grading claim and does not reclaim ownership', async () => {
	m.create.mockRejectedValue(duplicate);
	m.find.mockResolvedValue({ ...gradedExisting, status: 'grading', grade: undefined });
	m.reclaim.mockResolvedValue(false);

	await expect(gradeFrqAttempt('user', request)).rejects.toBeInstanceOf(FrqAttemptInProgressError);
	expect(m.reclaim).toHaveBeenCalledWith('user', 'claim-1');
	expect(m.create).toHaveBeenCalledTimes(1);
	expect(m.generateText).not.toHaveBeenCalled();
});

it('reclaims an abandoned claim and retries with the same submission identity', async () => {
	const claimed = { ...gradedExisting, status: 'grading' as const, grade: undefined };
	m.create.mockRejectedValueOnce(duplicate).mockResolvedValueOnce(claimed);
	m.find.mockResolvedValue(claimed);
	m.reclaim.mockResolvedValue(true);

	const view = await gradeFrqAttempt('user', request);

	expect(m.reclaim).toHaveBeenCalledWith('user', 'claim-1');
	expect(m.create).toHaveBeenCalledTimes(2);
	expect(m.create.mock.calls[1][0].submissionId).toBe(request.submissionId);
	expect(m.generateText).toHaveBeenCalledOnce();
	expect(view.grade.pointsEarned).toBe(1);
});

it('returns a completed grading without reclaiming or grading again', async () => {
	m.create.mockRejectedValue(duplicate);
	m.find.mockResolvedValue(gradedExisting);

	const view = await gradeFrqAttempt('user', request);

	expect(view.id).toBe('claim-1');
	expect(m.reclaim).not.toHaveBeenCalled();
	expect(m.generateText).not.toHaveBeenCalled();
});
