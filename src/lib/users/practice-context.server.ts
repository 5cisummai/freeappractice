import { and, eq } from 'drizzle-orm';
import { getDatabase } from '#lib/server/db/db.js';
import { practiceSessions } from '#lib/server/db/schema.js';

export class PracticeAccessError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'PracticeAccessError';
	}
}

export type PracticeSessionMode = 'mcq' | 'quiz' | 'frq' | 'exam';

export type AuthorizedPracticeSession = typeof practiceSessions.$inferSelect;

export async function startPracticeSession(
	userId: string,
	mode: PracticeSessionMode,
	questionRefs: AuthorizedPracticeSession['questionRefs'],
	course: string | null = null
): Promise<AuthorizedPracticeSession> {
	const [session] = await getDatabase()
		.insert(practiceSessions)
		.values({
			id: crypto.randomUUID(),
			userId,
			mode,
			course,
			questionRefs
		})
		.returning();
	if (!session) throw new Error('Practice session could not be started.');
	return session;
}

export async function requirePracticeSession(
	userId: string,
	sessionId: string,
	mode?: PracticeSessionMode
): Promise<AuthorizedPracticeSession> {
	const [session] = await getDatabase()
		.select()
		.from(practiceSessions)
		.where(and(eq(practiceSessions.id, sessionId), eq(practiceSessions.userId, userId)))
		.limit(1);
	if (!session || session.status !== 'open' || (mode && session.mode !== mode)) {
		throw new PracticeAccessError('This practice session is no longer available.');
	}
	return session;
}

export async function getPracticeSessionForUser(
	userId: string,
	sessionId: string,
	mode?: PracticeSessionMode
): Promise<AuthorizedPracticeSession> {
	const [session] = await getDatabase()
		.select()
		.from(practiceSessions)
		.where(and(eq(practiceSessions.id, sessionId), eq(practiceSessions.userId, userId)))
		.limit(1);
	if (!session || (mode && session.mode !== mode)) {
		throw new PracticeAccessError('This practice session is no longer available.');
	}
	return session;
}

export async function finishPracticeSession(
	userId: string,
	sessionId: string,
	status: 'completed' | 'cancelled' = 'completed'
): Promise<void> {
	const session = await requirePracticeSession(userId, sessionId);
	await getDatabase()
		.update(practiceSessions)
		.set({ status, completedAt: new Date(), updatedAt: new Date() })
		.where(and(eq(practiceSessions.id, session.id), eq(practiceSessions.userId, userId)));
}
