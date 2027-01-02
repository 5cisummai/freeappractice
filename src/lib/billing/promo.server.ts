import { createHash, randomBytes } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { getDatabase } from '#lib/server/db/db.js';
import { authUsers, superPromoCodes } from '#lib/server/db/schema.js';
import { createPlanGrant } from './admin.server.js';
import { readPlanAccess } from './subscriptions.server.js';

function hashCode(code: string) {
	return createHash('sha256').update(code).digest('hex');
}

export async function generatePromoCode(createdBy: string) {
	const code = randomBytes(12).toString('hex').toUpperCase();
	await getDatabase()
		.insert(superPromoCodes)
		.values({ codeHash: hashCode(code), createdBy });
	return code;
}

export async function hasBetaOffer(userId: string) {
	const [offer] = await getDatabase()
		.select({ redeemedAt: superPromoCodes.redeemedAt })
		.from(superPromoCodes)
		.where(eq(superPromoCodes.betaUserId, userId));
	return offer?.redeemedAt === null && (await readPlanAccess(userId)).plan === 'free';
}

export async function redeemPromoCode(userId: string, code: string | null) {
	// A null code claims the signed-in user's beta offer. It has no transferable token.
	const match =
		code === null
			? eq(superPromoCodes.betaUserId, userId)
			: and(
					isNull(superPromoCodes.betaUserId),
					eq(superPromoCodes.codeHash, hashCode(code.trim().toUpperCase()))
				);
	return getDatabase().transaction(async (tx) => {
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
			.where(and(match, isNull(superPromoCodes.redeemedAt)))
			.returning({ codeHash: superPromoCodes.codeHash, createdBy: superPromoCodes.createdBy });
		if (!promo) return { status: 'invalid' } as const;

		// Clamp six months of access to the last day of the target month.
		const expiresAt = new Date(startsAt);
		expiresAt.setUTCMonth(startsAt.getUTCMonth() + 6 + 1, 0);
		expiresAt.setUTCDate(Math.min(startsAt.getUTCDate(), expiresAt.getUTCDate()));
		const grant = await createPlanGrant(
			{
				userId,
				plan: 'super',
				startsAt,
				expiresAt,
				createdBy: promo.createdBy,
				reason: code === null ? 'Super beta thank-you offer' : 'Supporter promo code'
			},
			tx
		);
		await tx
			.update(superPromoCodes)
			.set({ grantId: grant.id })
			.where(eq(superPromoCodes.codeHash, promo.codeHash));
		return { status: 'redeemed', plan: grant.plan, expiresAt: grant.expiresAt } as const;
	});
}
