import { and, eq, isNull, lte, or } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { coachImages } from '#lib/server/neon/schema.js';
import { deleteCoachImage, type CoachImageStore } from '#lib/dickie/attachments/storage.server.js';
export async function cleanupCoachImages(now = new Date(), userId?: string) {
	const db = getNeonDatabase();
	const rows = await db
		.select()
		.from(coachImages)
		.where(
			and(
				userId ? eq(coachImages.userId, userId) : undefined,
				lte(coachImages.nextAttemptAt, now),
				or(
					isNull(coachImages.conversationId),
					and(
						isNull(coachImages.messageId),
						lte(coachImages.createdAt, new Date(now.getTime() - 60 * 60 * 1000))
					)
				)
			)
		)
		.limit(100);
	for (const row of rows) {
		try {
			await deleteCoachImage(row.store as CoachImageStore, row.pathname);
			await db.delete(coachImages).where(eq(coachImages.id, row.id));
		} catch {
			await db
				.update(coachImages)
				.set({
					attempts: row.attempts + 1,
					nextAttemptAt: new Date(now.getTime() + 60 * 60 * 1000)
				})
				.where(eq(coachImages.id, row.id));
		}
	}
}
