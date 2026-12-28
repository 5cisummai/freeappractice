import { expect, it, vi } from 'vitest';
import { persistQuizAttempt, saveLiveAttempt } from '#lib/users/quiz-history.server.js';

const { db, record } = vi.hoisted(() => ({
	db: {
		select: vi.fn().mockReturnThis(),
		from: vi.fn().mockReturnThis(),
		where: vi.fn().mockReturnThis(),
		limit: vi.fn(),
		insert: vi.fn().mockReturnThis(),
		values: vi.fn().mockReturnThis(),
		onConflictDoNothing: vi.fn().mockReturnThis(),
		returning: vi.fn()
	},
	record: vi.fn()
}));

vi.mock('#lib/server/neon/db.js', () => ({ getNeonDatabase: () => db }));
vi.mock('#lib/users/attempt-write.server.js', () => ({ persistQuestionAttempt: record }));
vi.mock('#lib/question-bank/mcq/repository.server.js', () => ({
	getQuestionsLookupMap: async () => new Map([['q1', { correctAnswer: 'A' }]])
}));

it('retries live progress with the same attempt ID and time, rejecting solo writes to the live attempt', async () => {
	const quizId = '473219c7-e14b-4f11-b237-275f72cda538';
	const items = [{ position: 0, questionId: 'q1', selectedAnswer: 'A', timeTakenMs: 1000 }];
	const save = () => saveLiveAttempt('student', quizId, 'Biology', 'Unit 1', 1000, 2000, items);
	db.limit.mockResolvedValueOnce([]).mockResolvedValue([
		{
			userId: 'student',
			isLive: true,
			sharedPracticeSetId: null,
			practiceSessionId: null
		}
	]);
	db.returning.mockResolvedValueOnce([{ id: quizId }]).mockResolvedValue([]);
	record.mockRejectedValueOnce(new Error('interrupted'));
	await expect(save()).rejects.toThrow('interrupted');
	await save();
	expect(db.values).toHaveBeenCalledWith(
		expect.objectContaining({
			isLive: true,
			completedAt: new Date(2000),
			correctCount: 1
		})
	);
	expect(record).toHaveBeenCalledTimes(2);
	expect(record.mock.calls[1]).toEqual(record.mock.calls[0]);
	expect(record.mock.calls[1]?.[1].attemptedAt).toEqual(new Date(2000));
	await expect(
		persistQuizAttempt('student', { quizId, course: 'Biology', items })
	).resolves.toMatchObject({ ok: false, code: 'invalid' });
});
