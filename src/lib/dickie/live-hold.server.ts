import { and, eq, sql } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { conversations as threads } from '#lib/server/neon/schema.js';
import { chargeCredits, refundCredits } from '#lib/dickie/usage/credits.server.js';
import { LIVE_CONVERSATION_HOLD, LIVE_RECAP_HOLD } from '#lib/dickie/live.js';

const threadId = (userId: string) => 'pip:' + userId;
const owned = (userId: string) =>
	and(eq(threads.id, threadId(userId)), eq(threads.userId, userId), eq(threads.surface, 'pip'));

export type LiveHold = {
	id: string;
	month: string;
	recapMilli: number;
	conversationMilli: number;
};

function asHold(value: unknown): LiveHold | null {
	if (!value || typeof value !== 'object') return null;
	const hold = value as Partial<LiveHold>;
	if (
		typeof hold.id !== 'string' ||
		typeof hold.month !== 'string' ||
		typeof hold.recapMilli !== 'number' ||
		typeof hold.conversationMilli !== 'number'
	)
		return null;
	return {
		id: hold.id,
		month: hold.month,
		recapMilli: Math.max(0, Math.floor(hold.recapMilli)),
		conversationMilli: Math.max(0, Math.floor(hold.conversationMilli))
	};
}

async function readHold(userId: string): Promise<LiveHold | null> {
	const [row] = await getNeonDatabase()
		.select({ context: threads.context })
		.from(threads)
		.where(owned(userId))
		.limit(1);
	return asHold(row?.context.liveHold);
}

async function writeHold(userId: string, hold: LiveHold | null): Promise<void> {
	const db = getNeonDatabase();
	await db
		.insert(threads)
		.values({ id: threadId(userId), userId, title: 'Dickie', surface: 'pip' })
		.onConflictDoNothing();
	await db
		.update(threads)
		.set({
			context: hold
				? sql`${threads.context} || ${JSON.stringify({ liveHold: hold })}::jsonb`
				: sql`${threads.context} - 'liveHold'`,
			updatedAt: new Date()
		})
		.where(owned(userId));
}

async function refundHold(userId: string, hold: LiveHold): Promise<void> {
	await refundCredits(userId, hold.month, hold.recapMilli + hold.conversationMilli);
}

/** Persist the post-call recap and fallback-chat reservation for this live session. */
export async function saveLiveHold(userId: string, id: string, month: string): Promise<void> {
	const previous = await readHold(userId);
	if (previous) await refundHold(userId, previous);
	await writeHold(userId, {
		id,
		month,
		recapMilli: LIVE_RECAP_HOLD,
		conversationMilli: LIVE_CONVERSATION_HOLD
	});
}

/** Replace the recap hold with actual usage and return unused recap/chat credits. */
export async function settleLiveHoldSuccess(
	userId: string,
	id: string,
	recapCharge: number
): Promise<void> {
	const hold = await readHold(userId);
	// A missing hold means this recap was already settled; do not charge again.
	if (!hold || hold.id !== id) return;
	await refundHold(userId, hold);
	await chargeCredits(userId, hold.month, recapCharge);
	await writeHold(userId, null);
}

/** Keep the recap hold for retry and release the fallback conversation credits. */
export async function settleLiveHoldFailure(userId: string, id: string): Promise<void> {
	const hold = await readHold(userId);
	if (!hold || hold.id !== id || hold.conversationMilli <= 0) return;
	await refundCredits(userId, hold.month, hold.conversationMilli);
	await writeHold(userId, { ...hold, conversationMilli: 0 });
}

/** Drop any remaining recap/chat hold when the call ends without a saved recap. */
export async function releaseLiveHold(userId: string, id: string): Promise<void> {
	const hold = await readHold(userId);
	if (!hold || hold.id !== id) return;
	await refundHold(userId, hold);
	await writeHold(userId, null);
}

/** Clear a hold after the caller already refunded the reserved credits. */
export async function clearLiveHold(userId: string, id: string): Promise<void> {
	const hold = await readHold(userId);
	if (!hold || hold.id !== id) return;
	await writeHold(userId, null);
}
