import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { getDatabase } from '#lib/server/db/db.js';
import {
	conversations as threads,
	conversationMessages as messages
} from '#lib/server/db/schema.js';

// Expose only the matching passage, never attachments, tool results or thread state.
export async function searchConversations(userId: string, conversationId: string, query: string) {
	const match = sql`strpos(lower(${messages.content}), lower(${query}))`;
	return getDatabase()
		.select({
			title: threads.title,
			role: messages.role,
			content: sql<string>`substr(${messages.content}, greatest(1, ${match} - 300), 800)`,
			at: messages.createdAt
		})
		.from(threads)
		.innerJoin(messages, eq(messages.conversationId, threads.id))
		.where(
			and(
				eq(threads.userId, userId),
				ne(threads.id, conversationId),
				inArray(threads.surface, ['pip', 'coach', 'question']),
				inArray(messages.role, ['user', 'assistant']),
				eq(messages.status, 'complete'),
				sql`${match} > 0`
			)
		)
		.orderBy(desc(messages.createdAt), desc(messages.position))
		.limit(6);
}
