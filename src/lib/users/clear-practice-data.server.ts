import { eq } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import {
	bookmarks,
	frqAttempts,
	mcqAttempts,
	quizAttempts,
	examAttempts,
	userProgress,
	practiceSessions,
	seenQuestions
} from '#lib/server/neon/schema.js';

/**
 * Clears practice progress for a user while keeping the account.
 * Removes MCQ history, mastery progress, bookmarks, and FRQ attempts.
 */
export async function clearPracticeDataForUser(userId: string): Promise<void> {
	const db = getNeonDatabase();
	await db.batch([
		db.delete(userProgress).where(eq(userProgress.userId, userId)),
		db.delete(mcqAttempts).where(eq(mcqAttempts.userId, userId)),
		db.delete(quizAttempts).where(eq(quizAttempts.userId, userId)),
		db.delete(examAttempts).where(eq(examAttempts.userId, userId)),
		db.delete(bookmarks).where(eq(bookmarks.userId, userId)),
		db.delete(frqAttempts).where(eq(frqAttempts.userId, userId)),
		db.delete(practiceSessions).where(eq(practiceSessions.userId, userId)),
		db.delete(seenQuestions).where(eq(seenQuestions.userId, userId))
	]);
}
