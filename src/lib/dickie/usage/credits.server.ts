import { and, eq, sql } from 'drizzle-orm';
import { millicreditsFromCredits, type CreditUsage } from './credits.js';
import { planLimit, type Plan } from '#lib/billing/plans.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { usageRollups } from '#lib/server/neon/schema.js';

function currentUtcMonth(now = new Date()): string {
	return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Monthly AI usage in millicredits; resets at the start of each UTC month. */
export async function getCreditUsage(
	userId: string,
	plan: Plan,
	now = new Date()
): Promise<CreditUsage> {
	const month = currentUtcMonth(now);
	const [row] = await getNeonDatabase()
		.select({ creditsMilli: usageRollups.creditsMilli })
		.from(usageRollups)
		.where(and(eq(usageRollups.userId, userId), eq(usageRollups.month, month)))
		.limit(1);
	return {
		month,
		used: row?.creditsMilli ?? 0,
		limit: millicreditsFromCredits(planLimit(plan, 'monthlyCredits'))
	};
}

/** Adds millicredits after a turn; the completing turn may run past the limit. */
export async function chargeCredits(
	userId: string,
	month: string,
	millicredits: number
): Promise<void> {
	if (millicredits <= 0) return;
	await getNeonDatabase()
		.insert(usageRollups)
		.values({ userId, month, creditsMilli: millicredits, updatedAt: new Date() })
		.onConflictDoUpdate({
			target: [usageRollups.userId, usageRollups.month],
			set: {
				creditsMilli: sql`${usageRollups.creditsMilli} + ${millicredits}`,
				updatedAt: new Date()
			}
		});
}
