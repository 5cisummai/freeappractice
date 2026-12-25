import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	transaction: vi.fn(),
	delete: vi.fn(),
	where: vi.fn()
}));

vi.mock('#lib/server/neon/db.js', () => ({
	getNeonDatabase: () => ({ transaction: mocks.transaction, delete: mocks.delete })
}));

import { clearPracticeDataForUser } from '#lib/users/clear-practice-data.server.js';

describe('clearPracticeDataForUser', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.delete.mockImplementation(() => ({ where: mocks.where }));
		mocks.where
			.mockReturnValueOnce({ kind: 'progress' })
			.mockReturnValueOnce({ kind: 'mcq-attempts' })
			.mockReturnValueOnce({ kind: 'quiz-attempts' })
			.mockReturnValueOnce({ kind: 'exam-attempts' })
			.mockReturnValueOnce({ kind: 'bookmarks' })
			.mockReturnValueOnce({ kind: 'frq-attempts' })
			.mockReturnValueOnce({ kind: 'practice-sessions' })
			.mockReturnValueOnce({ kind: 'seen-questions' });
		mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) => {
			await fn({ delete: mocks.delete });
		});
	});

	it('clears personal practice tables in one database transaction', async () => {
		await clearPracticeDataForUser('student-1');

		expect(mocks.transaction).toHaveBeenCalledOnce();
		expect(mocks.delete).toHaveBeenCalledTimes(8);
		expect(mocks.where.mock.results.map((result) => result.value)).toEqual([
			{ kind: 'progress' },
			{ kind: 'mcq-attempts' },
			{ kind: 'quiz-attempts' },
			{ kind: 'exam-attempts' },
			{ kind: 'bookmarks' },
			{ kind: 'frq-attempts' },
			{ kind: 'practice-sessions' },
			{ kind: 'seen-questions' }
		]);
	});
});
