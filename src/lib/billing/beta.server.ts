import { randomBytes } from 'node:crypto';
import { and, eq, gte, inArray, isNotNull, isNull, lte, ne, notExists } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { getDatabase } from '#lib/server/db/db.js';
import {
	authUsers,
	planGrants,
	planSubscriptions,
	superPromoCodes,
	tutorProfiles
} from '#lib/server/db/schema.js';
import { INDEFINITE_GRANT_EXPIRES_AT } from './types.js';

const betaReason = 'Converted free Super beta claim to an indefinite grant';

function candidates(db = getDatabase(), ids?: string[]) {
	const other = alias(planGrants, 'other_grant');
	const now = new Date();
	return db
		.select({ id: planGrants.id, userId: planGrants.userId, email: authUsers.email })
		.from(planGrants)
		.innerJoin(authUsers, eq(authUsers.id, planGrants.userId))
		.innerJoin(tutorProfiles, eq(tutorProfiles.userId, planGrants.userId))
		.where(
			and(
				ids ? inArray(planGrants.id, ids) : undefined,
				isNotNull(tutorProfiles.superFreeBetaClaimedAt),
				eq(planGrants.reason, betaReason),
				eq(planGrants.plan, 'super'),
				isNull(planGrants.revokedAt),
				lte(planGrants.startsAt, now),
				gte(planGrants.expiresAt, new Date(INDEFINITE_GRANT_EXPIRES_AT)),
				notExists(
					db.select().from(superPromoCodes).where(eq(superPromoCodes.betaUserId, planGrants.userId))
				),
				notExists(
					db
						.select()
						.from(planSubscriptions)
						.where(
							and(
								eq(planSubscriptions.userId, planGrants.userId),
								isNull(planSubscriptions.endedAt),
								inArray(planSubscriptions.status, ['active', 'past_due', 'trialing'])
							)
						)
				),
				notExists(
					db
						.select()
						.from(other)
						.where(
							and(
								eq(other.userId, planGrants.userId),
								ne(other.id, planGrants.id),
								isNull(other.revokedAt),
								gte(other.expiresAt, now)
							)
						)
				)
			)
		)
		.orderBy(planGrants.id);
}

export async function previewBetaMigration() {
	const rows = await candidates().limit(500);
	return rows.map(({ id, email }) => ({ id, email }));
}

export async function migrateBetaGrants(createdBy: string, ids: string[]) {
	return getDatabase().transaction(async (tx) => {
		// Recheck the reviewed grants under lock. A concurrent run cannot revoke them twice.
		const rows = await candidates(tx, ids).for('update');
		if (!rows.length) return 0;
		await tx.insert(superPromoCodes).values(
			rows.map(({ userId }) => ({
				codeHash: randomBytes(32).toString('hex'),
				betaUserId: userId,
				createdBy
			}))
		);
		const now = new Date();
		await tx
			.update(planGrants)
			.set({ revokedAt: now, updatedAt: now })
			.where(
				inArray(
					planGrants.id,
					rows.map((row) => row.id)
				)
			);
		return rows.length;
	});
}
