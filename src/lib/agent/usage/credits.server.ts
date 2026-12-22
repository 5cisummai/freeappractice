import { and, eq, sql } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { superUsageRollups } from '#lib/server/neon/schema.js';
import { SUPER_MONTHLY_CREDITS_MILLI, type CreditUsage } from './credits.js';

function currentUtcMonth(now = new Date()): string {
	return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Monthly Super AI usage in millicredits; resets at the start of each UTC month. */
export async function getCreditUsage(userId: string, now = new Date()): Promise<CreditUsage> {
	const month = currentUtcMonth(now);
	const [row] = await getNeonDatabase()
		.select({ creditsMilli: superUsageRollups.creditsMilli })
		.from(superUsageRollups)
		.where(and(eq(superUsageRollups.userId, userId), eq(superUsageRollups.month, month)))
		.limit(1);
	return { month, used: row?.creditsMilli ?? 0, limit: SUPER_MONTHLY_CREDITS_MILLI };
}

/** Adds millicredits after a turn; the completing turn may run past the limit. */
export async function chargeCredits(
	userId: string,
	month: string,
	millicredits: number
): Promise<void> {
	if (millicredits <= 0) return;
	await getNeonDatabase()
		.insert(superUsageRollups)
		.values({ userId, month, creditsMilli: millicredits, updatedAt: new Date() })
		.onConflictDoUpdate({
			target: [superUsageRollups.userId, superUsageRollups.month],
			set: {
				creditsMilli: sql`${superUsageRollups.creditsMilli} + ${millicredits}`,
				updatedAt: new Date()
			}
		});
}
