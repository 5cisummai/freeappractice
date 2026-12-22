import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, gt, lt, sql } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import {
	conversations as threads,
	conversationMessages as messages
} from '#lib/server/neon/schema.js';
import type { Proposal } from './tools.server.js';
import type { Checkpoint } from './compaction.js';

// Stored thread ids and surface keep the legacy 'pip' value.
const threadId = (userId: string) => 'pip:' + userId;
const owned = (userId: string) =>
	and(eq(threads.id, threadId(userId)), eq(threads.userId, userId), eq(threads.surface, 'pip'));

export async function readHistory(userId: string, before?: number) {
	const rows = await getNeonDatabase()
		.select({
			id: messages.id,
			position: messages.position,
			role: messages.role,
			content: messages.content,
			createdAt: messages.createdAt,
			clientMessageId: messages.clientMessageId,
			pending: sql<unknown>`case when ${threads.lastMessageAt}>now()-interval '30 minutes' and ${threads.context}->'pending'->>'id'=${messages.id} then ${threads.context}->'pending' end`
		})
		.from(messages)
		.innerJoin(threads, eq(threads.id, messages.conversationId))
		.where(and(owned(userId), before === undefined ? undefined : lt(messages.position, before)))
		.orderBy(desc(messages.position))
		.limit(41);
	const page = rows.slice(0, 40).reverse();
	return { messages: page, nextBefore: rows.length > 40 ? page[0].position : null };
}

// An expiring database lease serializes turns across serverless instances.
export async function beginTurn(userId: string, clientId: string) {
	const db = getNeonDatabase();
	const id = threadId(userId);
	await db
		.insert(threads)
		.values({ id, userId, title: 'Dickie', surface: 'pip' })
		.onConflictDoNothing();
	const token = randomUUID();
	const [row] = await db
		.update(threads)
		.set({
			context: sql`${threads.context} || jsonb_build_object('lease',${token}::text,'expires',now()+interval '2 minutes')`
		})
		.where(
			and(
				owned(userId),
				sql`coalesce((${threads.context}->>'expires')::timestamptz, '-infinity') < now()`,
				sql`not exists (select 1 from ${messages} where ${messages.conversationId}=${id} and ${messages.clientMessageId}=${clientId})`
			)
		)
		.returning({ context: threads.context });
	if (!row) return null;
	const checkpoint = row.context.checkpoint as Checkpoint | undefined;
	const lease = and(owned(userId), sql`${threads.context}->>'lease' = ${token}`);
	return {
		checkpoint,
		practice: row.context.practice,
		async load() {
			return db
				.select({
					id: messages.id,
					role: messages.role,
					content: messages.content,
					position: messages.position
				})
				.from(messages)
				.where(
					and(eq(messages.conversationId, id), gt(messages.position, checkpoint?.through ?? 0))
				)
				.orderBy(asc(messages.position));
		},
		async release() {
			await db
				.update(threads)
				.set({ context: sql`${threads.context} - 'lease' - 'expires'` })
				.where(lease);
		},
		async commit(
			position: number,
			input: string,
			answer: string,
			assistantId: string,
			next?: Checkpoint,
			proposal?: Proposal,
			practice?: { questionId: string; correctAnswer: string; explanation: string }
		) {
			// Commit both messages and the checkpoint atomically, only for the lease owner.
			const result = await db.execute(sql`
 with saved as (
 update ${threads} set context=(context - 'lease' - 'expires' - 'pending' - 'practice') || ${JSON.stringify({ checkpoint: next, practice, pending: proposal ? { id: assistantId, proposal } : undefined })}::jsonb,
 last_message_at=now(),updated_at=now() where ${lease} returning id
 )
 insert into ${messages} (id,conversation_id,position,role,content,client_message_id,created_at,updated_at)
 select m.id,saved.id,m.pos,m.role,m.content,m.client_id,now(),now()
 from saved cross join (values
 (${randomUUID()},${position + 1}::int,'user',${input},${clientId}),
 (${assistantId},${position + 2}::int,'assistant',${answer},null)
 ) as m(id,pos,role,content,client_id) returning id`);
			if (result.rows.length !== 2) throw new Error('Dickie turn lease lost');
		}
	};
}

// Messages cascade with the thread. Refuse while a turn holds the lease.
export async function clearConversation(userId: string) {
	const rows = await getNeonDatabase()
		.delete(threads)
		.where(
			and(
				owned(userId),
				sql`coalesce((${threads.context}->>'expires')::timestamptz, '-infinity') < now()`
			)
		)
		.returning({ id: threads.id });
	return rows.length > 0;
}

export async function searchHistory(userId: string, query: string) {
	return getNeonDatabase()
		.select({
			role: messages.role,
			content: sql<string>`left(${messages.content},800)`,
			at: messages.createdAt
		})
		.from(messages)
		.innerJoin(threads, eq(threads.id, messages.conversationId))
		.where(and(owned(userId), sql`strpos(lower(${messages.content}),lower(${query}))>0`))
		.orderBy(desc(messages.position))
		.limit(6);
}

// An approval references only the server-stored proposal. Consume it once.
export async function takeProposal(userId: string, id: string) {
	const result = await getNeonDatabase().execute(sql`
 with candidate as (
 select id,context->'pending'->'proposal' as proposal from ${threads}
 where ${owned(userId)} and context->'pending'->>'id'=${id}
 and coalesce((context->>'expires')::timestamptz,'-infinity')<now()
 and last_message_at>now()-interval '30 minutes' for update
 )
 update ${threads} t set context=t.context-'pending' from candidate
 where t.id=candidate.id returning candidate.proposal`);
	return result.rows[0]?.proposal;
}
