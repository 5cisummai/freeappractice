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
	await db.transaction(async (tx) => {
		await tx.delete(userProgress).where(eq(userProgress.userId, userId));
		await tx.delete(mcqAttempts).where(eq(mcqAttempts.userId, userId));
		await tx.delete(quizAttempts).where(eq(quizAttempts.userId, userId));
		await tx.delete(examAttempts).where(eq(examAttempts.userId, userId));
		await tx.delete(bookmarks).where(eq(bookmarks.userId, userId));
		await tx.delete(frqAttempts).where(eq(frqAttempts.userId, userId));
		await tx.delete(practiceSessions).where(eq(practiceSessions.userId, userId));
		await tx.delete(seenQuestions).where(eq(seenQuestions.userId, userId));
	});
}
