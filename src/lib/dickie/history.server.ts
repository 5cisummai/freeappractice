import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray, lt, notInArray, sql } from 'drizzle-orm';
import { getDatabase } from '#lib/server/db/db.js';
import {
	conversations as threads,
	conversationMessages as messages
} from '#lib/server/db/schema.js';
import { fitSection } from './compaction.js';
import { defaultThread, owned } from './thread.server.js';

const newest = [desc(threads.updatedAt), desc(threads.id)];

export async function latestDickieId(userId: string): Promise<string> {
	const [latest] = await getDatabase()
		.select({ id: threads.id })
		.from(threads)
		.where(and(eq(threads.userId, userId), eq(threads.surface, 'pip')))
		.orderBy(...newest)
		.limit(1);
	return latest?.id ?? defaultThread(userId);
}

export async function listConversations(userId: string, cursor: string | null) {
	const rows = await getDatabase()
		.select({
			id: threads.id,
			title: threads.title,
			surface: threads.surface,
			lastMessageAt: threads.lastMessageAt
		})
		.from(threads)
		.where(
			and(
				eq(threads.userId, userId),
				inArray(threads.surface, ['pip', 'coach', 'question']),
				cursor
					? sql`(${threads.updatedAt}, ${threads.id}) < (
						select c.updated_at, c.id from ${threads} c where c.id=${cursor} and c.user_id=${userId}
					)`
					: undefined
			)
		)
		.orderBy(...newest)
		.limit(41);
	return { conversations: rows.slice(0, 40), nextCursor: rows.length > 40 ? rows[39].id : null };
}

export async function readLegacy(userId: string, id: string, before?: number) {
	const db = getDatabase();
	const [thread] = await db
		.select({ surface: threads.surface, title: threads.title })
		.from(threads)
		.where(
			and(
				eq(threads.userId, userId),
				eq(threads.id, id),
				inArray(threads.surface, ['coach', 'question'])
			)
		);
	if (!thread) return null;

	// Coach stored the visible transcript in content. Never replay old tool calls,
	// approvals, uploaded files or generated HTML in Dickie's widget renderer.
	const rows = await db
		.select({
			id: messages.id,
			position: messages.position,
			role: messages.role,
			content: sql<string>`coalesce(nullif(${messages.content}, ''), (
				select string_agg(part->>'text', E'\\n')
				from jsonb_array_elements(${messages.parts}) part where part->>'type'='text'
			), '[Legacy attachment or interactive content]')`,
			createdAt: messages.createdAt
		})
		.from(messages)
		.where(
			and(
				eq(messages.conversationId, id),
				inArray(messages.role, ['user', 'assistant']),
				notInArray(messages.status, ['error', 'streaming']),
				before === undefined ? undefined : lt(messages.position, before)
			)
		)
		.orderBy(desc(messages.position))
		.limit(41);
	const page = rows.slice(0, 40).reverse();
	return {
		...thread,
		messages: page.map((row) => ({ ...row, parts: [], pending: null, clientMessageId: null })),
		nextBefore: rows.length > 40 ? page[0].position : null,
		active: null
	};
}

export async function createConversation(userId: string, legacyId?: string) {
	const id = randomUUID();
	const db = getDatabase();
	if (!legacyId) {
		await db.insert(threads).values({
			id,
			userId,
			title: 'New conversation',
			surface: 'pip',
			context: { automaticTitlePending: true }
		});
		return id;
	}
	const legacy = await readLegacy(userId, legacyId);
	if (!legacy) return null;
	await db.transaction(async (tx) => {
		await tx.insert(threads).values({
			id,
			userId,
			title: legacy.title,
			surface: 'pip',
			lastMessageAt: legacy.messages.at(-1)?.createdAt
		});
		// Number from 1 for Dickie's checkpoint logic. Keep the source transcript untouched.
		if (legacy.messages.length) {
			await tx.insert(messages).values(
				legacy.messages.map(({ role, content, createdAt }, i) => ({
					id: randomUUID(),
					conversationId: id,
					position: i + 1,
					role,
					content: fitSection(content, 1200),
					clientMessageId: role === 'user' ? randomUUID() : null,
					createdAt
				}))
			);
		}
	});
	return id;
}

export async function renameConversation(userId: string, id: string, title: string) {
	const [row] = await getDatabase()
		.update(threads)
		.set({ title, context: sql`${threads.context} - 'automaticTitlePending'` })
		.where(owned(userId, id))
		.returning({ id: threads.id });
	return row?.id;
}

export async function deleteConversation(userId: string, id: string) {
	const [row] = await getDatabase()
		.delete(threads)
		.where(
			and(
				owned(userId, id),
				sql`coalesce((${threads.context}->>'expires')::timestamptz, '-infinity') < now()`,
				sql`${threads.context}->'liveHold' is null`
			)
		)
		.returning({ id: threads.id });
	return row?.id;
}
