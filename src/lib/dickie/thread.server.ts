import { and, eq } from 'drizzle-orm';
import { getDatabase } from '#lib/server/db/db.js';
import { conversations } from '#lib/server/db/schema.js';

export const defaultThread = (userId: string) => 'pip:' + userId;

export function owned(userId: string, conversationId: string) {
	return and(
		eq(conversations.id, conversationId),
		eq(conversations.userId, userId),
		eq(conversations.surface, 'pip')
	);
}

// Only the original deterministic thread may be initialized lazily.
export async function requestedThread(request: Request, userId: string) {
	const id = new URL(request.url).searchParams.get('conversationId') ?? defaultThread(userId);
	if (id === defaultThread(userId)) return id;
	if (!id || id.length > 256 || id.includes('\0')) return null;
	const [row] = await getDatabase()
		.select({ id: conversations.id })
		.from(conversations)
		.where(owned(userId, id));
	return row?.id ?? null;
}
