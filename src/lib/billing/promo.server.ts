import { createHash, randomBytes } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { authUsers, superPromoCodes } from '#lib/server/neon/schema.js';
import { createPlanGrant } from './admin.server.js';
import { readPlanAccess } from './subscriptions.server.js';

function hashCode(code: string) {
	return createHash('sha256').update(code).digest('hex');
}

export async function generatePromoCode(createdBy: string) {
	const code = randomBytes(12).toString('hex').toUpperCase();
	await getNeonDatabase()
		.insert(superPromoCodes)
		.values({ codeHash: hashCode(code), createdBy });
	return code;
}

export async function redeemPromoCode(userId: string, code: string) {
	const codeHash = hashCode(code.trim().toUpperCase());
	return getNeonDatabase().transaction(async (tx) => {
		// Serialize different codes for the same account before checking access.
		await tx
			.select({ id: authUsers.id })
			.from(authUsers)
			.where(eq(authUsers.id, userId))
			.for('update');
		const startsAt = new Date();
		if ((await readPlanAccess(userId, startsAt, tx)).plan !== 'free') {
			return { status: 'already_active' } as const;
		}

		const [promo] = await tx
			.update(superPromoCodes)
			.set({ redeemedAt: startsAt })
			.where(and(eq(superPromoCodes.codeHash, codeHash), isNull(superPromoCodes.redeemedAt)))
			.returning({ createdBy: superPromoCodes.createdBy });
		if (!promo) return { status: 'invalid' } as const;

		// Clamp to the last day of the following month for dates like January 31.
		const expiresAt = new Date(startsAt);
		expiresAt.setUTCMonth(startsAt.getUTCMonth() + 2, 0);
		expiresAt.setUTCDate(Math.min(startsAt.getUTCDate(), expiresAt.getUTCDate()));
		const grant = await createPlanGrant(
			{
				userId,
				plan: 'super',
				startsAt,
				expiresAt,
				createdBy: promo.createdBy,
				reason: 'Supporter promo code'
			},
			tx
		);
		await tx
			.update(superPromoCodes)
			.set({ grantId: grant.id })
			.where(eq(superPromoCodes.codeHash, codeHash));
		return { status: 'redeemed', plan: grant.plan, expiresAt: grant.expiresAt } as const;
	});
}
